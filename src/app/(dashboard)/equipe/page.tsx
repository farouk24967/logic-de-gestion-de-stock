"use client"

import { useCallback, useEffect, useState } from "react"
import { UserPlus, Trash2, KeyRound, Copy, Users } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/lib/store"
import { useT } from "@/lib/i18n"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Membre = { user_id: string; username: string; role: "vendeur" | "gerant"; created_at: string }

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"
function genPassword(n = 10) {
  const a = new Uint32Array(n)
  crypto.getRandomValues(a)
  return Array.from(a, (x) => ALPHABET[x % ALPHABET.length]).join("")
}

export default function EquipePage() {
  const t = useT()
  const user = useAuth((s) => s.user)
  const [membres, setMembres] = useState<Membre[]>([])
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState(genPassword())
  const [role, setRole] = useState<"vendeur" | "gerant">("vendeur")
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<{ u: string; p: string } | null>(null)

  const load = useCallback(async () => {
    if (!supabase) return
    const { data } = await supabase.rpc("equipe_lister")
    setMembres((data as Membre[]) || [])
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement au montage, pas de boucle de rendu
  useEffect(() => { load() }, [load])

  const prefix = (user?.username || "").toLowerCase()

  const creer = async () => {
    if (!supabase) return
    setMsg(null); setBusy(true)
    const u = username.trim().toLowerCase()
    const { error } = await supabase.rpc("equipe_creer", { p_username: u, p_mdp: password, p_role: role })
    setBusy(false)
    if (error) { setMsg({ ok: false, text: error.message }); return }
    setCreated({ u, p: password })
    setUsername(""); setPassword(genPassword())
    load()
  }

  const supprimer = async (m: Membre) => {
    if (!supabase || !confirm(`${t("Supprimer")} ${m.username} ?`)) return
    const { error } = await supabase.rpc("equipe_supprimer", { p_user: m.user_id })
    if (error) setMsg({ ok: false, text: error.message }); else load()
  }

  const reset = async (m: Membre) => {
    if (!supabase) return
    const p = genPassword()
    const { error } = await supabase.rpc("equipe_reset_mdp", { p_user: m.user_id, p_mdp: p })
    if (error) setMsg({ ok: false, text: error.message }); else setCreated({ u: m.username, p })
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Users /> {t("Mon équipe")}</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Vendeur : ventes et stock. Gérant : tout sauf les paramètres. Maximum 5 utilisateurs. Tous partagent les données de {prefix}.
        </p>
      </div>

      {created && (
        <Card className="border-green-500/40 bg-green-500/5">
          <CardContent className="p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="text-sm">
              <div className="font-semibold">{created.u}</div>
              <div className="font-mono">{created.p}</div>
              <div className="text-xs text-muted-foreground mt-1">Notez ce mot de passe : il ne sera plus affiché.</div>
            </div>
            <Button variant="outline" size="sm" className="gap-1" onClick={() => navigator.clipboard?.writeText(`${created.u} / ${created.p}`)}>
              <Copy size={14} /> Copier
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><UserPlus size={18} />{t("Ajouter un utilisateur")}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder={t("Nom d'utilisateur")} autoCapitalize="none" />
            <Input value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("Mot de passe")} />
            <select value={role} onChange={(e) => setRole(e.target.value as "vendeur" | "gerant")}
              className="h-10 rounded-md border bg-background px-3 text-sm">
              <option value="vendeur">{t("Vendeur")}</option>
              <option value="gerant">{t("Gérant")}</option>
            </select>
          </div>
          {msg && <p className={`text-sm ${msg.ok ? "text-green-600" : "text-destructive"}`}>{msg.text}</p>}
          <Button onClick={creer} disabled={busy || !username.trim() || password.length < 8}>{t("Créer")}</Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {membres.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">Aucun utilisateur dans votre équipe.</p>
          ) : membres.map((m) => (
            <div key={m.user_id} className="flex items-center justify-between gap-3 p-4 border-b last:border-0">
              <div>
                <div className="font-medium">{m.username}</div>
                <div className="text-xs text-muted-foreground">{m.role === "gerant" ? t("Gérant") : t("Vendeur")}</div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="gap-1" onClick={() => reset(m)}><KeyRound size={14} /> {t("Nouveau mot de passe")}</Button>
                <Button variant="ghost" size="icon" className="text-destructive" onClick={() => supprimer(m)}><Trash2 size={16} /></Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
