"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { HardDrive, Bell, BellOff, RefreshCw, Lightbulb } from "lucide-react"
import { useData } from "@/lib/store"
import { fetchQuota, fmtSize, quotaLevel, sizeOf, Quota } from "@/lib/quota"
import { getPushState, enablePush, disablePush, PushState } from "@/lib/push"
import { useT } from "@/lib/i18n"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { recompressDataUrl } from "@/lib/image"

const LABELS: Record<string, [string, string]> = {
  products: ["Produits", "/products"], customers: ["Clients", "/customers"], suppliers: ["Fournisseurs", "/suppliers"],
  employees: ["Employés", "/employees"], sales: ["Ventes", "/sales"], inventory: ["Inventaire", "/inventory"],
  categories: ["Catégories", "/categories"], expenses: ["Dépenses", "/expenses"], coupons: ["Coupons", "/coupons"],
  notifications: ["Notifications", ""], menuItems: ["Menu / Carte", ""], tables: ["Tables", ""],
  ecomChannels: ["Canaux de vente", ""], reorderRules: ["Règles de réapprovisionnement", ""],
  warehouses: ["Entrepôts", "/warehouses"], shipments: ["Expéditions", ""], serialBatches: ["Lots / séries", ""],
  boms: ["Nomenclatures", ""], pharmaStock: ["Stock médicaments", "/pharma/stock"], pharmaVentes: ["Ventes pharmacie", "/pharma/ventes"],
}

const BAR = { ok: "bg-green-500", warn: "bg-orange-500", danger: "bg-destructive" }

export default function StockagePage() {
  const t = useT()
  const data = useData()
  const [q, setQ] = useState<Quota | null>(null)
  const [loading, setLoading] = useState(true)
  const [push, setPush] = useState<PushState>("off")
  const [msg, setMsg] = useState("")

  const load = useCallback(async () => { setLoading(true); setQ(await fetchQuota()); setLoading(false) }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement au montage, pas de boucle de rendu
  useEffect(() => { load(); getPushState().then(setPush) }, [load])

  // Détail par type de données (mesuré sur les données de l'appareil, proche de ce qui est stocké en ligne)
  const rows = useMemo(() => {
    const out = Object.keys(LABELS).map((k) => {
      const v = (data as unknown as Record<string, unknown>)[k]
      return { key: k, label: LABELS[k][0], href: LABELS[k][1], size: sizeOf(v), count: Array.isArray(v) ? v.length : 0 }
    })
    const imgs = data.products.reduce((n, p) => n + (p.image?.startsWith("data:") ? p.image.length : 0) + (p.images || []).reduce((m, i) => m + (i?.startsWith?.("data:") ? i.length : 0), 0), 0)
    return { list: out.filter((r) => r.size > 4).sort((a, b) => b.size - a.size), imgs, total: out.reduce((n, r) => n + r.size, 0) }
  }, [data])

  const pct = q?.pourcent ?? 0
  const level = quotaLevel(pct)
  const reste = q ? Math.max(0, q.limite - q.utilise) : 0

  const [optim, setOptim] = useState("")
  const optimiser = async () => {
    setOptim("Optimisation en cours…")
    const { products, updateProduct } = useData.getState()
    let before = 0
    let after = 0
    for (const p of products) {
      const all = [p.image, ...(p.images || [])].filter((x): x is string => !!x && x.startsWith("data:"))
      if (all.length === 0) continue
      const cache = new Map<string, string>()
      for (const u of new Set(all)) cache.set(u, await recompressDataUrl(u))
      const map = (u: string) => cache.get(u) ?? u
      before += all.reduce((n, u) => n + u.length, 0)
      after += all.reduce((n, u) => n + map(u).length, 0)
      if (cache.size > 0) updateProduct({ ...p, image: p.image ? map(p.image) : p.image, images: (p.images || []).map(map) })
    }
    setOptim(before > after ? `✅ ${fmtSize(before - after)} libérés.` : "Vos images sont déjà optimisées.")
  }

  const toggle = async () => {
    setMsg("")
    if (push === "on") { await disablePush() } else { const r = await enablePush(); if (!r.ok) setMsg(r.error || "") }
    setPush(await getPushState())
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2"><HardDrive /> {t("Stockage")}</h2>
        <Button variant="outline" size="sm" className="gap-1" onClick={load} disabled={loading}><RefreshCw size={14} className={loading ? "animate-spin" : ""} /> {t("Actualiser")}</Button>
      </div>

      <Card>
        <CardContent className="p-6 space-y-4">
          {!q ? (
            <p className="text-sm text-muted-foreground">{loading ? "Chargement..." : "Impossible de lire le stockage (hors ligne ?)."}</p>
          ) : (
            <>
              <div className="flex items-end justify-between gap-3 flex-wrap">
                <div>
                  <div className="text-4xl font-bold">{Math.floor(pct)} %</div>
                  <div className="text-sm text-muted-foreground">{fmtSize(q.utilise)} {t("sur")} {fmtSize(q.limite)}</div>
                </div>
                <div className="text-right text-sm">
                  <div className="text-muted-foreground">{t("Restant")}</div>
                  <div className="font-semibold">{fmtSize(reste)}</div>
                </div>
              </div>
              <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
                <div className={`h-full rounded-full transition-all ${BAR[level]}`} style={{ width: `${Math.min(100, pct)}%` }} />
              </div>
              {level === "ok" && <p className="text-sm text-green-600">Tout va bien. Vous serez prévenu à 80 %, 95 % et à la limite.</p>}
              {level === "warn" && <p className="text-sm text-orange-600">Vous approchez de la limite. Réduisez votre stockage ou supprimez des données.</p>}
              {level === "danger" && <p className="text-sm text-destructive">{pct >= 100 ? "Limite atteinte : les nouvelles données ne sont plus enregistrées en ligne tant que vous n'avez pas supprimé des données." : "Presque plein : supprimez des données rapidement."}</p>}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2">{push === "on" ? <Bell size={18} className="text-green-600" /> : <BellOff size={18} />} Alertes sur ce téléphone</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {push === "unsupported" ? (
            <p className="text-sm text-muted-foreground">Ce navigateur ne gère pas les notifications. Sur iPhone : ouvrez le site dans Safari, appuyez sur Partager puis « Sur l&apos;écran d&apos;accueil », et ouvrez l&apos;application depuis l&apos;icône.</p>
          ) : push === "denied" ? (
            <p className="text-sm text-muted-foreground">Les notifications sont bloquées. Autorisez-les dans les réglages du navigateur pour ce site, puis revenez ici.</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{push === "on" ? "Activées : vous recevez une notification à 80 %, 95 % et quand la limite est atteinte." : "Désactivées sur cet appareil."}</p>
              <Button variant={push === "on" ? "outline" : "default"} onClick={toggle}>{push === "on" ? t("Désactiver") : t("Activer")}</Button>
            </>
          )}
          {msg && <p className="text-sm text-destructive">{msg}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Ce qui occupe votre espace</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {rows.list.length === 0 && <p className="text-sm text-muted-foreground">Aucune donnée pour l&apos;instant.</p>}
          {rows.list.map((r) => {
            const share = rows.total ? (r.size / rows.total) * 100 : 0
            return (
              <div key={r.key} className="space-y-1">
                <div className="flex justify-between text-sm gap-3">
                  {r.href ? <Link href={r.href} className="hover:underline">{t(r.label)}</Link> : <span>{t(r.label)}</span>}
                  <span className="text-muted-foreground whitespace-nowrap">{r.count > 0 && `${r.count} · `}{fmtSize(r.size)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary/70" style={{ width: `${share}%` }} /></div>
              </div>
            )
          })}
          {rows.imgs > 0 && (
            <div className="flex items-center justify-between gap-3 flex-wrap pt-2">
              <p className="text-xs text-muted-foreground">Dont images de produits : {fmtSize(rows.imgs)}. {optim}</p>
              <Button size="sm" variant="outline" onClick={optimiser} disabled={optim.startsWith("Optimisation")}>Optimiser les images</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Lightbulb size={18} className="text-yellow-500" /> Comment réduire</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-2 text-muted-foreground">
          {rows.imgs > rows.total * 0.25 && <p>• Les images de produits pèsent lourd : retirez-les ou remplacez-les par des images plus petites dans <Link href="/products" className="text-primary hover:underline">Produits</Link>.</p>}
          <p>• Supprimez les produits archivés ou inutiles et les anciennes ventes que vous avez déjà exportées.</p>
          <p>• Exportez vos données en Excel avant de supprimer, pour les garder.</p>
          <p>• Besoin de plus d&apos;espace ? Contactez l&apos;administrateur pour augmenter votre limite.</p>
        </CardContent>
      </Card>
    </div>
  )
}
