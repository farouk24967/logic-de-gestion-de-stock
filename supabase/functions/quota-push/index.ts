// Envoie une notification push aux appareils d'un client (et de son équipe) quand son stockage approche de la limite.
// Appelée uniquement par la base (trigger quota_controle) avec un secret partagé stocké dans public.push_config.
// Déploiement : verify_jwt = false (authentification par le secret ci-dessous).
import { createClient } from "npm:@supabase/supabase-js@2"
import webpush from "npm:web-push@3.6.7"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Méthode non autorisée", { status: 405 })
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } })
  const { data: cfg } = await sb.from("push_config").select("cle, valeur")
  const c: Record<string, string> = Object.fromEntries((cfg ?? []).map((r: { cle: string; valeur: string }) => [r.cle, r.valeur]))
  if (!c.secret || req.headers.get("x-quota-secret") !== c.secret) return new Response("Refusé", { status: 401 })

  let body: { owner_id?: string; palier?: number; pourcent?: number; utilise?: number; limite?: number }
  try { body = await req.json() } catch { return new Response("JSON invalide", { status: 400 }) }
  const { owner_id, palier = 80, pourcent = 0, utilise = 0, limite = 0 } = body
  if (!owner_id || !UUID.test(owner_id)) return new Response("owner_id invalide", { status: 400 })

  const { data: membres } = await sb.from("equipe").select("user_id").eq("owner_id", owner_id)
  const ids = [owner_id, ...(membres ?? []).map((m: { user_id: string }) => m.user_id)]
  const { data: abos } = await sb.from("push_abonnements").select("id, endpoint, p256dh, auth").in("user_id", ids)
  webpush.setVapidDetails(c.vapid_subject, c.vapid_public, c.vapid_private)

  const mo = (n: number) => (n / 1048576).toFixed(1)
  const plein = palier >= 100
  const payload = JSON.stringify({
    title: plein ? "Stockage plein" : "Stockage presque plein",
    body: plein
      ? `Limite atteinte (${mo(utilise)} / ${mo(limite)} Mo). Supprimez des données pour pouvoir continuer à enregistrer.`
      : `Vous avez utilisé ${pourcent} % de votre stockage (${mo(utilise)} / ${mo(limite)} Mo). Réduisez ou supprimez des données.`,
    url: "/stockage", tag: "quota",
  })

  let envoyes = 0, supprimes = 0, erreurs = 0
  await Promise.all((abos ?? []).map(async (a: { id: string; endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, payload, { TTL: 86400, urgency: "high" })
      envoyes++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) { await sb.from("push_abonnements").delete().eq("id", a.id); supprimes++ } else erreurs++
    }
  }))
  return new Response(JSON.stringify({ appareils: abos?.length ?? 0, envoyes, supprimes, erreurs }), { headers: { "Content-Type": "application/json" } })
})
