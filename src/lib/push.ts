import { supabase } from "./supabase"

export type PushState = "unsupported" | "denied" | "off" | "on"

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
}

/** Enregistre le service worker (sans effet hors navigateur ou sans HTTPS). */
export async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null
  if (location.protocol !== "https:" && location.hostname !== "localhost") return null
  try { return await navigator.serviceWorker.register("/sw.js") } catch { return null }
}

export async function getPushState(): Promise<PushState> {
  if (!pushSupported()) return "unsupported"
  if (Notification.permission === "denied") return "denied"
  try {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js")
    const sub = await reg?.pushManager.getSubscription()
    return sub && Notification.permission === "granted" ? "on" : "off"
  } catch { return "off" }
}

/** Demande l'autorisation, s'abonne aux notifications et enregistre l'appareil côté serveur. */
export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  if (!pushSupported() || !supabase) return { ok: false, error: "Ce navigateur ne gère pas les notifications. Sur iPhone, ajoutez d'abord l'application à l'écran d'accueil." }
  const perm = await Notification.requestPermission()
  if (perm !== "granted") return { ok: false, error: "Notifications refusées. Autorisez-les dans les réglages du navigateur." }
  const reg = (await registerSW()) ?? undefined
  if (!reg) return { ok: false, error: "Impossible d'activer le service de notifications (HTTPS requis)." }
  await navigator.serviceWorker.ready
  const { data: key, error: kErr } = await supabase.rpc("push_cle_publique")
  if (kErr || !key) return { ok: false, error: "Clé de notification indisponible." }
  try {
    const existing = await reg.pushManager.getSubscription()
    const sub = existing ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key as string) })
    const j = sub.toJSON()
    const { error } = await supabase.rpc("push_enregistrer", { p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Échec de l'abonnement" }
  }
}

export async function disablePush(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js")
    const sub = await reg?.pushManager.getSubscription()
    if (sub) {
      await supabase?.rpc("push_supprimer", { p_endpoint: sub.endpoint })
      await sub.unsubscribe()
    }
  } catch {}
}
