"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData, BOM, SerialBatch } from "@/lib/store"
import { Plus, Edit3, Trash2, Factory, ClipboardList, Hash, X } from "lucide-react"

type BomComponent = BOM["components"][number]

const SERIAL_STATUS_LABELS: Record<SerialBatch["status"], string> = {
  active: "Actif",
  reserved: "Réservé",
  expired: "Expiré",
  shipped: "Expédié",
}

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  reserved: "bg-blue-100 text-blue-700",
  expired: "bg-red-100 text-red-700",
  shipped: "bg-gray-100 text-gray-700",
}

const sumCost = (components: BomComponent[]) => components.reduce((s, c) => s + (c.cost || 0), 0)

export default function IndustrialPage() {
  const { user } = useAuth()
  const { boms, addBOM, updateBOM, deleteBOM, serialBatches, addSerialBatch, updateSerialBatch, deleteSerialBatch, products } = useData()
  const [tab, setTab] = useState<"bom" | "serials">("bom")
  const [editingB, setEditingB] = useState<BOM | null>(null)
  const [editingS, setEditingS] = useState<SerialBatch | null>(null)

  if (!user) return null

  const closeB = () => setEditingB(null)
  const closeS = () => setEditingS(null)

  const setComponents = (components: BomComponent[]) => {
    if (!editingB) return
    setEditingB({ ...editingB, components, totalCost: sumCost(components) })
  }

  const saveBOM = () => {
    if (!editingB || !editingB.productId) return
    const components = editingB.components.filter((c) => c.productId && c.quantity > 0)
    const payload = { ...editingB, components, totalCost: sumCost(components), outputQuantity: Math.max(1, editingB.outputQuantity) }
    if (boms.find((b) => b.id === payload.id)) updateBOM(payload)
    else addBOM(payload)
    closeB()
  }

  const saveSerial = () => {
    if (!editingS || !editingS.productId || !editingS.value.trim()) return
    const payload = { ...editingS, stock: editingS.type === "serial" ? 1 : Math.max(0, editingS.stock) }
    if (serialBatches.find((s) => s.id === payload.id)) updateSerialBatch(payload)
    else addSerialBatch(payload)
    closeS()
  }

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
            <Button disabled={products.length === 0} onClick={() => setEditingB({ id: Date.now(), productId: 0, productName: "", components: [], totalCost: 0, outputQuantity: 1, notes: "" })} className="gap-2"><Plus size={16} />Nouvelle nomenclature</Button>
          </div>
          {boms.length === 0 && (
            <Card className="bg-muted/30"><CardContent className="text-center py-12 text-muted-foreground">
              <ClipboardList size={48} className="mx-auto mb-3 opacity-30" />
              <p>{products.length === 0 ? "Ajoutez d'abord des produits pour créer une nomenclature." : "Aucune nomenclature."}</p>
            </CardContent></Card>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {boms.map((b) => (
              <Card key={b.id} className="bg-card/50">
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div><CardTitle className="text-base flex items-center gap-2"><ClipboardList size={14} />{b.productName || "Sans nom"}</CardTitle>
                    <p className="text-xs text-muted-foreground">{b.components.length} composant(s)</p></div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => setEditingB({ ...b, components: b.components.map((c) => ({ ...c })) })}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => { if (confirm(`Supprimer la nomenclature « ${b.productName || "Sans nom"} » ?`)) deleteBOM(b.id) }}><Trash2 size={14} /></Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm">Coût total: {b.totalCost.toLocaleString()} DA · Sortie: {b.outputQuantity} unité(s)
                    {b.outputQuantity > 0 && <span className="text-muted-foreground"> · {Math.round(b.totalCost / b.outputQuantity).toLocaleString()} DA/unité</span>}
                  </p>
                  <div className="mt-2 text-xs text-muted-foreground space-y-1">
                    {b.components.slice(0, 5).map((c, i) => (
                      <div key={i} className="flex justify-between"><span>{c.name}</span><span>{c.quantity} {c.unit} · {c.cost} DA</span></div>
                    ))}
                    {b.components.length > 5 && <div>+ {b.components.length - 5} autre(s)</div>}
                  </div>
                  {b.notes && <p className="mt-2 text-xs italic text-muted-foreground">{b.notes}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {tab === "serials" && (
        <>
          <div className="flex justify-end">
            <Button disabled={products.length === 0} onClick={() => setEditingS({ id: Date.now(), productId: 0, productName: "", type: "batch", value: `LOT-${Date.now().toString().slice(-6)}`, stock: 1, expiryDate: "", manufacturingDate: new Date().toISOString().split("T")[0], location: "", status: "active" })} className="gap-2"><Plus size={16} />Nouveau lot / série</Button>
          </div>
          {serialBatches.length === 0 && (
            <Card className="bg-muted/30"><CardContent className="text-center py-12 text-muted-foreground">
              <Hash size={48} className="mx-auto mb-3 opacity-30" />
              <p>{products.length === 0 ? "Ajoutez d'abord des produits pour suivre des lots." : "Aucun lot ni numéro de série."}</p>
            </CardContent></Card>
          )}
          <div className="grid gap-4">
            {serialBatches.map((s) => (
              <Card key={s.id} className="bg-card/50">
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Hash size={14} />{s.value}
                      <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[s.status] || ""}`}>{SERIAL_STATUS_LABELS[s.status] ?? s.status}</span>
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">{s.productName} · {s.type === "serial" ? "N° série" : "Lot"}</p>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => setEditingS({ ...s })}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => { if (confirm(`Supprimer ${s.value} ?`)) deleteSerialBatch(s.id) }}><Trash2 size={14} /></Button>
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
            ))}
          </div>
        </>
      )}

      {editingB && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={closeB}>
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>{boms.find((b) => b.id === editingB.id) ? "Modifier" : "Nouvelle"} nomenclature</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2 col-span-2"><label className="text-sm font-medium">Produit fini *</label>
                  <select value={editingB.productId}
                    onChange={(e) => { const p = products.find((x) => x.id === Number(e.target.value)); setEditingB({ ...editingB, productId: p?.id ?? 0, productName: p?.name ?? "" }) }}
                    className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                    <option value={0}>— Choisir un produit —</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2"><label className="text-sm font-medium">Quantité produite</label><Input type="number" min={1} value={editingB.outputQuantity} onChange={(e) => setEditingB({ ...editingB, outputQuantity: Number(e.target.value) || 1 })} /></div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Composants</label>
                  <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setComponents([...editingB.components, { productId: 0, name: "", quantity: 1, unit: "pcs", cost: 0 }])}><Plus size={14} />Composant</Button>
                </div>
                {editingB.components.length === 0 && <p className="text-xs text-muted-foreground">Ajoutez les matières ou pièces nécessaires.</p>}
                {editingB.components.map((c, idx) => {
                  const update = (patch: Partial<BomComponent>) => setComponents(editingB.components.map((x, i) => i === idx ? { ...x, ...patch } : x))
                  return (
                    <div key={idx} className="grid grid-cols-[1fr_70px_70px_90px_auto] gap-2 items-center">
                      <select value={c.productId} className="h-9 px-3 text-sm rounded-md border bg-background/50"
                        onChange={(e) => { const p = products.find((x) => x.id === Number(e.target.value)); update({ productId: p?.id ?? 0, name: p?.name ?? "", cost: p ? p.cost_price * c.quantity : 0 }) }}>
                        <option value={0}>— Composant —</option>
                        {products.filter((p) => p.id !== editingB.productId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                      <Input type="number" min={0} step="any" value={c.quantity} title="Quantité"
                        onChange={(e) => { const q = Number(e.target.value) || 0; const p = products.find((x) => x.id === c.productId); update({ quantity: q, cost: p ? p.cost_price * q : c.cost }) }} />
                      <Input value={c.unit} title="Unité" onChange={(e) => update({ unit: e.target.value })} />
                      <Input type="number" min={0} value={c.cost} title="Coût (DA)" onChange={(e) => update({ cost: Number(e.target.value) || 0 })} />
                      <Button type="button" variant="ghost" size="icon-sm" onClick={() => setComponents(editingB.components.filter((_, i) => i !== idx))}><X size={14} /></Button>
                    </div>
                  )
                })}
                {editingB.components.length > 0 && <p className="text-xs text-muted-foreground">Colonnes : composant · quantité · unité · coût (DA)</p>}
              </div>

              <div className="text-sm font-medium">Coût total : {editingB.totalCost.toLocaleString()} DA</div>
              <div className="space-y-2"><label className="text-sm font-medium">Notes</label><Input value={editingB.notes} onChange={(e) => setEditingB({ ...editingB, notes: e.target.value })} /></div>
              <div className="flex gap-3"><Button onClick={saveBOM} disabled={!editingB.productId}>Enregistrer</Button><Button variant="outline" onClick={closeB}>Annuler</Button></div>
            </CardContent>
          </Card>
        </div>
      )}

      {editingS && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={closeS}>
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>{serialBatches.find((s) => s.id === editingS.id) ? "Modifier" : "Nouveau"} lot / série</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2"><label className="text-sm font-medium">Produit *</label>
                <select value={editingS.productId}
                  onChange={(e) => { const p = products.find((x) => x.id === Number(e.target.value)); setEditingS({ ...editingS, productId: p?.id ?? 0, productName: p?.name ?? "" }) }}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  <option value={0}>— Choisir un produit —</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><label className="text-sm font-medium">Type</label>
                  <select value={editingS.type} onChange={(e) => { const type = e.target.value as SerialBatch["type"]; setEditingS({ ...editingS, type, stock: type === "serial" ? 1 : editingS.stock }) }} className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                    <option value="batch">Lot</option><option value="serial">N° de série</option>
                  </select>
                </div>
                <div className="space-y-2"><label className="text-sm font-medium">{editingS.type === "serial" ? "N° de série" : "N° de lot"} *</label><Input value={editingS.value} onChange={(e) => setEditingS({ ...editingS, value: e.target.value })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Quantité</label><Input type="number" min={0} disabled={editingS.type === "serial"} value={editingS.stock} onChange={(e) => setEditingS({ ...editingS, stock: Number(e.target.value) || 0 })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Statut</label>
                  <select value={editingS.status} onChange={(e) => setEditingS({ ...editingS, status: e.target.value as SerialBatch["status"] })} className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                    {(Object.keys(SERIAL_STATUS_LABELS) as SerialBatch["status"][]).map((k) => <option key={k} value={k}>{SERIAL_STATUS_LABELS[k]}</option>)}
                  </select>
                </div>
                <div className="space-y-2"><label className="text-sm font-medium">Fabrication</label><Input type="date" value={editingS.manufacturingDate} onChange={(e) => setEditingS({ ...editingS, manufacturingDate: e.target.value })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Expiration</label><Input type="date" value={editingS.expiryDate} onChange={(e) => setEditingS({ ...editingS, expiryDate: e.target.value })} /></div>
              </div>
              <div className="space-y-2"><label className="text-sm font-medium">Emplacement</label><Input value={editingS.location} onChange={(e) => setEditingS({ ...editingS, location: e.target.value })} placeholder="Rayon A, Étagère 3" /></div>
              <div className="flex gap-3"><Button onClick={saveSerial} disabled={!editingS.productId || !editingS.value.trim()}>Enregistrer</Button><Button variant="outline" onClick={closeS}>Annuler</Button></div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
