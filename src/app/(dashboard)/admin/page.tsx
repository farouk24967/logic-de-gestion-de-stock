"use client"

import { useCallback, useEffect, useState } from "react"
import { ShieldCheck, UserPlus, KeyRound, Copy } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useT } from "@/lib/i18n"
import { fmtSize } from "@/lib/quota"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Compte = {
  user_id: string; username: string; role: string; patron: string | null
  expire_le: string | null; actif: boolean; created_at: string
  utilise: number; limite_octets: number
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"
function genPassword(n = 12) {
  const a = new Uint32Array(n)
  crypto.getRandomValues(a)
  return Array.from(a, (x) => ALPHABET[x % ALPHABET.length]).join("")
}
function plusDays(n: number) {
  const d = new Date(); d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export default function AdminPage() {
  const t = useT()
  const [comptes, setComptes] = useState<Compte[]>([])
  const [err, setErr] = useState("")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState(genPassword())
  const [expire, setExpire] = useState(plusDays(30))
  const [created, setCreated] = useState<{ u: string; p: string } | null>(null)
  const [edits, setEdits] = useState<Record<string, { expire: string; actif: boolean; mo?: string }>>({})

  const load = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase.rpc("admin_lister")
    if (error) { setErr(error.message); return }
    setErr("")
    setComptes((data as Compte[]) || [])
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement au montage, pas de boucle de rendu
  useEffect(() => { load() }, [load])

  const creer = async () => {
    if (!supabase) return
    const u = username.trim().toLowerCase()
    const { error } = await supabase.rpc("admin_creer_client", { p_username: u, p_mdp: password, p_expire: expire || null })
    if (error) { setErr(error.message); return }
    setCreated({ u, p: password }); setUsername(""); setPassword(genPassword()); load()
  }

  const sauver = async (c: Compte) => {
    if (!supabase) return
    const e = edits[c.user_id] ?? { expire: c.expire_le ?? "", actif: c.actif }
    let { error } = await supabase.rpc("admin_set_licence", { p_user: c.user_id, p_expire: e.expire || null, p_actif: e.actif })
    if (!error && e.mo !== undefined && e.mo !== "") {
      ;({ error } = await supabase.rpc("admin_set_quota", { p_user: c.user_id, p_limite_mo: Math.round(Number(e.mo)) }))
    }
    if (error) setErr(error.message); else { setEdits((x) => { const n = { ...x }; delete n[c.user_id]; return n }); load() }
  }

  const reset = async (c: Compte) => {
    if (!supabase) return
    const p = genPassword()
    const { error } = await supabase.rpc("admin_reset_mdp", { p_user: c.user_id, p_mdp: p })
    if (error) setErr(error.message); else setCreated({ u: c.username, p })
  }

  const today = new Date().toISOString().slice(0, 10)
  const statut = (c: Compte) => !c.actif ? "Suspendu" : c.expire_le && c.expire_le < today ? "Expiré" : "Actif"

  return (
    <div className="space-y-6 max-w-5xl">
      <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2"><ShieldCheck /> {t("Administration")}</h2>

      {err && <p className="text-sm text-destructive">{err}</p>}
      {created && (
        <Card className="border-green-500/40 bg-green-500/5">
          <CardContent className="p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="text-sm"><div className="font-semibold">{created.u}</div><div className="font-mono">{created.p}</div>
              <div className="text-xs text-muted-foreground mt-1">Notez ce mot de passe : il ne sera plus affiché.</div></div>
            <Button variant="outline" size="sm" className="gap-1" onClick={() => navigator.clipboard?.writeText(`${created.u} / ${created.p}`)}><Copy size={14} /> Copier</Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><UserPlus size={18} /> Nouveau client</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder={t("Nom d'utilisateur")} autoCapitalize="none" />
            <Input value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("Mot de passe")} />
            <Input type="date" value={expire} onChange={(e) => setExpire(e.target.value)} title={t("Expire le")} />
          </div>
          <Button onClick={creer} disabled={!username.trim() || password.length < 8}>{t("Créer")}</Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
              <tr>
                <th className="px-4 py-3">Compte</th><th className="px-4 py-3">{t("Rôle")}</th>
                <th className="px-4 py-3">{t("Licence")}</th><th className="px-4 py-3">{t("Expire le")}</th>
                <th className="px-4 py-3">{t("Actif")}</th><th className="px-4 py-3">{t("Stockage")}</th><th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {comptes.map((c) => {
                const e = edits[c.user_id] ?? { expire: c.expire_le ?? "", actif: c.actif }
                const mo = e.mo ?? String(Math.round(c.limite_octets / 1048576))
                const pct = c.limite_octets ? Math.min(100, (c.utilise / c.limite_octets) * 100) : 0
                const membre = c.role !== "proprietaire"
                const st = statut(c)
                return (
                  <tr key={c.user_id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{c.username}{membre && <span className="block text-xs text-muted-foreground">équipe de {c.patron}</span>}</td>
                    <td className="px-4 py-3">{c.role === "proprietaire" ? t("Propriétaire") : c.role === "gerant" ? t("Gérant") : t("Vendeur")}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${st === "Actif" ? "bg-green-500/10 text-green-600" : "bg-destructive/10 text-destructive"}`}>
                        {st === "Actif" ? t("Actif") : st === "Suspendu" ? t("Suspendu") : t("Expiré")}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {membre ? "—" : <Input type="date" className="h-8 w-40" value={e.expire}
                        onChange={(ev) => setEdits({ ...edits, [c.user_id]: { ...e, expire: ev.target.value } })} />}
                    </td>
                    <td className="px-4 py-3">
                      {membre ? "—" : <input type="checkbox" checked={e.actif}
                        onChange={(ev) => setEdits({ ...edits, [c.user_id]: { ...e, actif: ev.target.checked } })} />}
                    </td>
                    <td className="px-4 py-3">
                      {membre ? "—" : (
                        <div className="space-y-1 w-40">
                          <div className="flex items-center gap-1 text-xs">
                            <span className="whitespace-nowrap">{fmtSize(c.utilise)} /</span>
                            <Input type="number" min={1} max={500} className="h-7 w-16 px-2" value={mo}
                              onChange={(ev) => setEdits({ ...edits, [c.user_id]: { ...e, mo: ev.target.value } })} />
                            <span>Mo</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-muted overflow-hidden"><div className={`h-full ${pct >= 95 ? "bg-destructive" : pct >= 80 ? "bg-orange-500" : "bg-green-500"}`} style={{ width: `${pct}%` }} /></div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 justify-end">
                        {!membre && edits[c.user_id] && <Button size="sm" onClick={() => sauver(c)}>{t("Enregistrer")}</Button>}
                        <Button variant="outline" size="sm" className="gap-1" onClick={() => reset(c)}><KeyRound size={14} /></Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">Une licence expirée ou suspendue coupe l&apos;accès aux données du client et de son équipe.</p>
    </div>
  )
}
