"use client"

import { useMemo, useState } from "react"
import { Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useData } from "@/lib/store"

export default function InventairePage() {
  const { products, updateProductStock, addInventoryMovement } = useData()
  const [counted, setCounted] = useState<Record<number, string>>({})
  const [q, setQ] = useState("")
  const [onlyGaps, setOnlyGaps] = useState(false)
  const [done, setDone] = useState("")

  const active = products.filter((p) => p.status !== "archived")
  const gap = (id: number, stock: number) => (counted[id] === undefined || counted[id] === "" ? null : Math.floor(+counted[id]) - stock)
  const gaps = active.map((p) => ({ p, g: gap(p.id, p.stock) })).filter((x) => x.g !== null && x.g !== 0)
  const shown = useMemo(
    () => active.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) && (!onlyGaps || (gap(p.id, p.stock) ?? 0) !== 0)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, q, onlyGaps, counted]
  )
  const countedN = Object.values(counted).filter((v) => v !== "").length

  const apply = () => {
    if (gaps.length === 0 || !confirm(`Corriger le stock de ${gaps.length} produit(s) selon votre comptage ?`)) return
    const date = new Date()
    gaps.forEach(({ p, g }, i) => {
      updateProductStock(p.id, g!)
      addInventoryMovement({ id: date.getTime() + i, productId: p.id, productName: p.name, type: g! > 0 ? "in" : "out", quantity: Math.abs(g!), date: date.toISOString(), reason: `Inventaire du ${date.toLocaleDateString("fr-FR")}` })
    })
    setDone(`✅ ${gaps.length} écart(s) corrigé(s).`)
    setCounted({})
  }

  return (
    <div className="space-y-6">
      <style>{`@media print { .no-print { display: none !important } }`}</style>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Inventaire de stock</h1>
          <p className="text-sm text-muted-foreground">Comptez vos produits, saisissez les quantités : les écarts sont calculés, puis corrigés en un clic.</p>
        </div>
        <div className="flex gap-2 no-print">
          <Button variant="outline" onClick={() => window.print()} className="gap-2"><Printer size={16} />Imprimer la feuille</Button>
          <Button onClick={apply} disabled={gaps.length === 0}>Appliquer {gaps.length} écart(s)</Button>
        </div>
      </div>
      {done && <p className="text-sm text-emerald-600">{done}</p>}

      <Card className="bg-card/50">
        <CardHeader className="flex-row items-center justify-between gap-3 flex-wrap no-print">
          <CardTitle>{countedN} / {active.length} compté(s)</CardTitle>
          <div className="flex items-center gap-3">
            <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} />Écarts seulement</label>
            <Input className="w-56" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-xs text-muted-foreground"><th className="text-left py-2">Produit</th><th className="text-right">Théorique</th><th className="text-right w-32">Compté</th><th className="text-right w-20">Écart</th></tr></thead>
            <tbody>
              {shown.map((p) => {
                const g = gap(p.id, p.stock)
                return (
                  <tr key={p.id} className="border-b border-border/50">
                    <td className="py-1.5">{p.name}</td>
                    <td className="text-right tabular-nums">{p.stock}</td>
                    <td className="text-right"><Input type="number" min={0} className="h-8 text-right" value={counted[p.id] ?? ""} onChange={(e) => setCounted({ ...counted, [p.id]: e.target.value })} /></td>
                    <td className={`text-right tabular-nums font-medium ${g === null ? "" : g < 0 ? "text-red-600" : g > 0 ? "text-emerald-600" : "text-muted-foreground"}`}>{g === null ? "—" : g > 0 ? `+${g}` : g}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
