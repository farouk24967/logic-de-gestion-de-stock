"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import JsBarcode from "jsbarcode"
import { Printer, Wand2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useData } from "@/lib/store"
import { ean13 } from "@/lib/ai"
import { formatMoney } from "@/lib/money"

function BarcodeSvg({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (!ref.current || !value) return
    const opts = { height: 38, width: 1.6, fontSize: 12, margin: 0, displayValue: true }
    try {
      JsBarcode(ref.current, value, { ...opts, format: /^\d{13}$/.test(value) ? "EAN13" : "CODE128" })
    } catch {
      try { JsBarcode(ref.current, value, { ...opts, format: "CODE128" }) } catch { /* valeur non imprimable */ }
    }
  }, [value])
  return <svg ref={ref} className="max-w-full" />
}

export default function EtiquettesPage() {
  const { products, updateProduct } = useData()
  const [q, setQ] = useState("")
  const [copies, setCopies] = useState<Record<number, number>>({})
  const [showPrice, setShowPrice] = useState(true)

  const list = useMemo(() => products.filter((p) => p.status !== "archived" && `${p.name} ${p.sku} ${p.barcode}`.toLowerCase().includes(q.toLowerCase())), [products, q])
  const chosen = products.filter((p) => (copies[p.id] || 0) > 0)
  const missing = chosen.filter((p) => !p.barcode)
  const labels = chosen.flatMap((p) => Array.from({ length: copies[p.id] }, () => p)).filter((p) => p.barcode)

  const generateMissing = () => {
    const used = new Set(products.map((p) => p.barcode).filter(Boolean))
    for (const p of missing) {
      const code = ean13(used)
      used.add(code)
      updateProduct({ ...p, barcode: code })
    }
  }

  return (
    <div className="space-y-6">
      <style>{`@media print { body * { visibility: hidden } #planche, #planche * { visibility: visible } #planche { position: absolute; left: 0; top: 0; width: 100% } }`}</style>
      <div className="flex items-center justify-between gap-3 flex-wrap print:hidden">
        <div>
          <h1 className="text-2xl font-bold">Codes-barres et étiquettes</h1>
          <p className="text-sm text-muted-foreground">Choisissez les produits et le nombre d&apos;étiquettes, puis imprimez.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {missing.length > 0 && <Button variant="outline" onClick={generateMissing} className="gap-2"><Wand2 size={16} />Générer {missing.length} code(s) manquant(s)</Button>}
          <Button onClick={() => window.print()} disabled={labels.length === 0} className="gap-2"><Printer size={16} />Imprimer {labels.length} étiquette(s)</Button>
        </div>
      </div>

      <Card className="bg-card/50 print:hidden">
        <CardHeader className="flex-row items-center justify-between gap-3 flex-wrap">
          <CardTitle>Produits</CardTitle>
          <div className="flex items-center gap-3">
            <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} />Afficher le prix</label>
            <Input className="w-56" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="max-h-96 overflow-y-auto divide-y">
          {list.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">Aucun produit.</p>}
          {list.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{p.name}</p>
                <p className="text-xs text-muted-foreground">{p.barcode || "Pas de code-barres"} · {formatMoney(p.selling_price, 0)}</p>
              </div>
              <Input type="number" min={0} max={200} className="w-20" value={copies[p.id] || ""} placeholder="0"
                onChange={(e) => setCopies({ ...copies, [p.id]: Math.max(0, Math.min(200, +e.target.value || 0)) })} />
            </div>
          ))}
        </CardContent>
      </Card>

      <div id="planche" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {labels.map((p, i) => (
          <div key={i} className="border rounded p-2 text-center break-inside-avoid bg-white text-black">
            <p className="text-[11px] font-semibold truncate">{p.name}</p>
            <div className="flex justify-center"><BarcodeSvg value={p.barcode} /></div>
            {showPrice && <p className="text-sm font-bold">{formatMoney(p.selling_price, 0)}</p>}
          </div>
        ))}
      </div>
    </div>
  )
}
