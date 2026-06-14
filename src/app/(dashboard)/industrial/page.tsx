"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData, BOM, SerialBatch } from "@/lib/store"
import { Plus, Edit3, Trash2, Factory, ClipboardList, Hash, Calendar } from "lucide-react"

export default function IndustrialPage() {
  const { user } = useAuth()
  const { boms, addBOM, updateBOM, deleteBOM, serialBatches, addSerialBatch, updateSerialBatch, deleteSerialBatch, products } = useData()
  const [tab, setTab] = useState<"bom" | "serials">("bom")

  if (!user) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Factory className="text-purple-500" size={28} />Industriel</h2>
          <p className="text-muted-foreground mt-1">Nomenclatures (BOM), lots et numéros de série.</p>
        </div>
      </div>

      <div className="flex gap-2 mb-2">
        <Button variant={tab === "bom" ? "default" : "outline"} size="sm" onClick={() => setTab("bom")}>Nomenclatures</Button>
        <Button variant={tab === "serials" ? "default" : "outline"} size="sm" onClick={() => setTab("serials")}>Lots & Série</Button>
      </div>

      {tab === "bom" && (
        <>
          <div className="flex justify-end">
            <Button onClick={() => {
              addBOM({ id: Date.now(), productId: 0, productName: "", components: [], totalCost: 0, outputQuantity: 1, notes: "" })
            }} className="gap-2"><Plus size={16} />Nouvelle nomenclature</Button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {boms.map((b) => (
              <Card key={b.id} className="bg-card/50">
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div><CardTitle className="text-base flex items-center gap-2"><ClipboardList size={14} />{b.productName || "Sans nom"}</CardTitle>
                    <p className="text-xs text-muted-foreground">{b.components.length} composant(s)</p></div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => deleteBOM(b.id)}><Trash2 size={14} /></Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm">Coût total: {b.totalCost.toLocaleString()} DA · Sortie: {b.outputQuantity} unité(s)</p>
                  <div className="mt-2 text-xs text-muted-foreground space-y-1">
                    {b.components.slice(0, 5).map((c, i) => (
                      <div key={i} className="flex justify-between"><span>{c.name}</span><span>{c.quantity} {c.unit} · {c.cost} DA</span></div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {tab === "serials" && (
        <>
          <div className="flex justify-end">
            <Button onClick={() => {
              addSerialBatch({ id: Date.now(), productId: 0, productName: "", type: "batch", value: `LOT-${Date.now().toString().slice(-6)}`, stock: 1, expiryDate: "", manufacturingDate: new Date().toISOString().split("T")[0], location: "", status: "active" })
            }} className="gap-2"><Plus size={16} />Nouveau lot / série</Button>
          </div>
          <div className="grid gap-4">
            {serialBatches.map((s) => {
              const statusColors: Record<string, string> = { active: "bg-green-100 text-green-700", reserved: "bg-blue-100 text-blue-700", expired: "bg-red-100 text-red-700", shipped: "bg-gray-100 text-gray-700" }
              return (
                <Card key={s.id} className="bg-card/50">
                  <CardHeader className="pb-2 flex flex-row items-start justify-between">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Hash size={14} />{s.value}
                        <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[s.status] || ""}`}>{s.status}</span>
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">{s.productName} · {s.type === "serial" ? "N° série" : "Lot"}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => {
                        updateSerialBatch({ ...s, status: s.status === "active" ? "reserved" : s.status === "reserved" ? "shipped" : "active" })
                      }}><Edit3 size={14} /></Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => deleteSerialBatch(s.id)}><Trash2 size={14} /></Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <div><span className="text-muted-foreground">Stock:</span> {s.stock}</div>
                      <div><span className="text-muted-foreground">Emplacement:</span> {s.location || "—"}</div>
                      <div><span className="text-muted-foreground">Expire le:</span> {s.expiryDate || "—"}</div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
