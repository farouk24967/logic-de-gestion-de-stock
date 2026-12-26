"use client"

import { useMemo, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useData } from "@/lib/store"

const DAY = 86400000
type Level = "expired" | "soon" | "month3" | "ok" | "none"

function levelOf(expiry: string | undefined, now: number): { level: Level; days: number } {
  if (!expiry) return { level: "none", days: 0 }
  const days = Math.floor((new Date(expiry + "T23:59:59").getTime() - now) / DAY)
  return { level: days < 0 ? "expired" : days <= 30 ? "soon" : days <= 90 ? "month3" : "ok", days }
}

const BADGE: Record<Level, { label: string; cls: string }> = {
  expired: { label: "Périmé", cls: "bg-red-100 text-red-700" },
  soon: { label: "< 30 jours", cls: "bg-orange-100 text-orange-700" },
  month3: { label: "< 90 jours", cls: "bg-yellow-100 text-yellow-700" },
  ok: { label: "OK", cls: "bg-emerald-100 text-emerald-700" },
  none: { label: "Sans date", cls: "bg-muted text-muted-foreground" },
}

export default function PeremptionPage() {
  const { products, updateProduct } = useData()
  const [q, setQ] = useState("")
  const [filter, setFilter] = useState<Level | "all">("all")
  // eslint-disable-next-line react-hooks/purity -- heure de référence au moment de l'affichage
  const now = Date.now()

  const rows = useMemo(
    () =>
      products
        .filter((p) => p.status !== "archived")
        .map((p) => ({ p, ...levelOf(p.expiry, now) }))
        .sort((a, b) => (a.level === "none" ? 1 : 0) - (b.level === "none" ? 1 : 0) || a.days - b.days),
    [products, now]
  )
  const count = (l: Level) => rows.filter((r) => r.level === l).length
  const shown = rows.filter((r) => (filter === "all" || r.level === filter) && r.p.name.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dates de péremption</h1>
        <p className="text-sm text-muted-foreground">Renseignez la date (et le lot) de chaque produit : les plus urgents apparaissent en premier.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(["expired", "soon", "month3", "none"] as Level[]).map((l) => (
          <button key={l} onClick={() => setFilter(filter === l ? "all" : l)} className={`text-left rounded-xl border p-4 ${filter === l ? "ring-2 ring-primary" : ""}`}>
            <p className="text-xs text-muted-foreground">{BADGE[l].label}</p>
            <p className="text-2xl font-bold">{count(l)}</p>
          </button>
        ))}
      </div>

      {count("expired") > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 text-red-700 p-3 text-sm">
          <AlertTriangle size={16} />{count("expired")} produit(s) périmé(s) : retirez-les de la vente.
        </div>
      )}

      <Card className="bg-card/50">
        <CardHeader className="flex-row items-center justify-between gap-3 flex-wrap">
          <CardTitle>Produits</CardTitle>
          <Input className="w-56" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
        </CardHeader>
        <CardContent className="divide-y">
          {shown.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">Aucun produit.</p>}
          {shown.map(({ p, level, days }) => (
            <div key={p.id} className="flex items-center gap-3 py-2 flex-wrap">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{p.name}</p>
                <p className="text-xs text-muted-foreground">Stock : {p.stock}{level !== "none" && ` · ${days < 0 ? `périmé depuis ${-days} j` : `dans ${days} j`}`}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full ${BADGE[level].cls}`}>{BADGE[level].label}</span>
              <Input type="date" className="w-40" value={p.expiry || ""} onChange={(e) => updateProduct({ ...p, expiry: e.target.value || undefined })} />
              <Input className="w-28" placeholder="Lot" value={p.lot || ""} onChange={(e) => updateProduct({ ...p, lot: e.target.value || undefined })} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
