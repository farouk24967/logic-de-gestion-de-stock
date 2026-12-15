"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData, Warehouse, Shipment } from "@/lib/store"
import { Plus, Edit3, Trash2, Warehouse as WarehouseIcon, Truck, MapPin, Package, X } from "lucide-react"

const STATUS_LABELS: Record<Shipment["status"], string> = {
  pending: "En attente",
  picking: "Préparation",
  packed: "Emballée",
  shipped: "Expédiée",
  delivered: "Livrée",
}

export default function WarehousesPage() {
  const { user } = useAuth()
  const { warehouses, addWarehouse, updateWarehouse, deleteWarehouse, shipments, addShipment, updateShipment, deleteShipment, products } = useData()
  const [tab, setTab] = useState<"warehouses" | "shipments">("warehouses")
  const [editingW, setEditingW] = useState<Warehouse | null>(null)
  const [editingS, setEditingS] = useState<Shipment | null>(null)
  const [showW, setShowW] = useState(false)
  const [showS, setShowS] = useState(false)

  if (!user) return null

  const closeW = () => { setShowW(false); setEditingW(null) }
  const closeS = () => { setShowS(false); setEditingS(null) }

  const saveWarehouse = () => {
    if (!editingW || !editingW.name.trim()) return
    const zones = editingW.zones
      .filter((z) => z.name.trim())
      .map((z) => ({ ...z, capacity: Math.max(0, z.capacity), used: Math.min(Math.max(0, z.used), Math.max(0, z.capacity)) }))
    const payload = { ...editingW, zones }
    if (warehouses.find((w) => w.id === payload.id)) updateWarehouse(payload)
    else addWarehouse(payload)
    closeW()
  }

  const saveShipment = () => {
    if (!editingS || !editingS.reference.trim()) return
    const items = editingS.items.filter((i) => i.productId && i.quantity > 0)
    const payload = { ...editingS, items }
    if (shipments.find((s) => s.id === payload.id)) updateShipment(payload)
    else addShipment(payload)
    closeS()
  }

  const statusColors: Record<string, string> = {
    pending: "bg-gray-100 text-gray-700",
    picking: "bg-blue-100 text-blue-700",
    packed: "bg-amber-100 text-amber-700",
    shipped: "bg-purple-100 text-purple-700",
    delivered: "bg-green-100 text-green-700",
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Truck className="text-cyan-500" size={28} />Logistique</h2>
          <p className="text-muted-foreground mt-1">Entrepôts, zones et expéditions.</p>
        </div>
      </div>

      <div className="flex gap-2 mb-2">
        <Button variant={tab === "warehouses" ? "default" : "outline"} size="sm" onClick={() => setTab("warehouses")}>Entrepôts</Button>
        <Button variant={tab === "shipments" ? "default" : "outline"} size="sm" onClick={() => setTab("shipments")}>Expéditions</Button>
      </div>

      {tab === "warehouses" && (
        <>
          <div className="flex justify-end"><Button onClick={() => { setEditingW({ id: Date.now(), name: "", location: "", manager: "", zones: [] }); setShowW(true) }} className="gap-2"><Plus size={16} />Nouvel entrepôt</Button></div>
          {warehouses.length === 0 && (
            <Card className="bg-muted/30"><CardContent className="text-center py-12 text-muted-foreground">
              <WarehouseIcon size={48} className="mx-auto mb-3 opacity-30" />
              <p>Aucun entrepôt. Ajoutez votre premier entrepôt !</p>
            </CardContent></Card>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {warehouses.map((w) => (
              <Card key={w.id} className="bg-card/50">
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div><CardTitle className="text-base flex items-center gap-2"><WarehouseIcon size={14} />{w.name}</CardTitle>
                    <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin size={12} />{w.location}</p></div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditingW({ ...w, zones: w.zones.map((z) => ({ ...z })) }); setShowW(true) }}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => { if (confirm(`Supprimer l'entrepôt « ${w.name} » ?`)) deleteWarehouse(w.id) }}><Trash2 size={14} /></Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">Responsable: {w.manager || "—"}</p>
                  <p className="text-sm text-muted-foreground">{w.zones.length} zone(s)</p>
                  {w.zones.length > 0 && (
                    <div className="mt-2 space-y-2">
                      {w.zones.map((z) => {
                        const pct = z.capacity > 0 ? Math.min(100, Math.round((z.used / z.capacity) * 100)) : 0
                        return (
                          <div key={z.id}>
                            <div className="flex justify-between text-xs"><span>{z.name}</span><span className="text-muted-foreground">{z.used}/{z.capacity} ({pct}%)</span></div>
                            <div className="h-1.5 rounded-full bg-muted overflow-hidden"><div className={`h-full ${pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${pct}%` }} /></div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {tab === "shipments" && (
        <>
          <div className="flex justify-end"><Button onClick={() => { setEditingS({ id: Date.now(), reference: `EXP-${Date.now().toString().slice(-6)}`, status: "pending", items: [], origin: warehouses[0]?.name || "", destination: "", carrier: "", tracking: "", date: new Date().toISOString().split("T")[0], estimatedDelivery: "" }); setShowS(true) }} className="gap-2"><Plus size={16} />Nouvelle expédition</Button></div>
          {shipments.length === 0 && (
            <Card className="bg-muted/30"><CardContent className="text-center py-12 text-muted-foreground">
              <Package size={48} className="mx-auto mb-3 opacity-30" />
              <p>Aucune expédition pour le moment.</p>
            </CardContent></Card>
          )}
          <div className="grid gap-4">
            {shipments.map((s) => (
              <Card key={s.id} className="bg-card/50">
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div><CardTitle className="text-base flex items-center gap-2"><Package size={14} />{s.reference}</CardTitle>
                    <p className="text-xs text-muted-foreground">{s.origin} → {s.destination}</p></div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[s.status] || ""}`}>{STATUS_LABELS[s.status] ?? s.status}</span>
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditingS({ ...s, items: s.items.map((i) => ({ ...i })) }); setShowS(true) }}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => { if (confirm(`Supprimer l'expédition ${s.reference} ?`)) deleteShipment(s.id) }}><Trash2 size={14} /></Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><span className="text-muted-foreground">Transporteur:</span> {s.carrier || "—"}</div>
                    <div><span className="text-muted-foreground">Tracking:</span> {s.tracking || "—"}</div>
                    <div><span className="text-muted-foreground">Date:</span> {s.date}</div>
                    <div><span className="text-muted-foreground">Livraison estimée:</span> {s.estimatedDelivery || "—"}</div>
                  </div>
                  {s.items.length > 0 && (
                    <div className="mt-2 pt-2 border-t text-xs text-muted-foreground space-y-1">
                      {s.items.map((i, idx) => <div key={idx} className="flex justify-between"><span>{i.name}</span><span>× {i.quantity}</span></div>)}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {showW && editingW && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={closeW}>
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>{warehouses.find((w) => w.id === editingW.id) ? "Modifier" : "Nouvel"} entrepôt</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2"><label className="text-sm font-medium">Nom *</label><Input value={editingW.name} onChange={(e) => setEditingW({ ...editingW, name: e.target.value })} placeholder="Entrepôt principal" /></div>
              <div className="space-y-2"><label className="text-sm font-medium">Localisation</label><Input value={editingW.location} onChange={(e) => setEditingW({ ...editingW, location: e.target.value })} placeholder="Ville, adresse" /></div>
              <div className="space-y-2"><label className="text-sm font-medium">Responsable</label><Input value={editingW.manager} onChange={(e) => setEditingW({ ...editingW, manager: e.target.value })} /></div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Zones</label>
                  <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setEditingW({ ...editingW, zones: [...editingW.zones, { id: Date.now(), name: "", capacity: 100, used: 0 }] })}><Plus size={14} />Zone</Button>
                </div>
                {editingW.zones.length === 0 && <p className="text-xs text-muted-foreground">Aucune zone. Ajoutez des rayons ou emplacements.</p>}
                {editingW.zones.map((z, idx) => (
                  <div key={z.id} className="grid grid-cols-[1fr_80px_80px_auto] gap-2 items-center">
                    <Input value={z.name} placeholder="Nom de la zone" onChange={(e) => setEditingW({ ...editingW, zones: editingW.zones.map((x, i) => i === idx ? { ...x, name: e.target.value } : x) })} />
                    <Input type="number" min={0} value={z.capacity} title="Capacité" onChange={(e) => setEditingW({ ...editingW, zones: editingW.zones.map((x, i) => i === idx ? { ...x, capacity: Number(e.target.value) || 0 } : x) })} />
                    <Input type="number" min={0} value={z.used} title="Occupé" onChange={(e) => setEditingW({ ...editingW, zones: editingW.zones.map((x, i) => i === idx ? { ...x, used: Number(e.target.value) || 0 } : x) })} />
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditingW({ ...editingW, zones: editingW.zones.filter((_, i) => i !== idx) })}><X size={14} /></Button>
                  </div>
                ))}
                {editingW.zones.length > 0 && <p className="text-xs text-muted-foreground">Colonnes : nom · capacité · occupé</p>}
              </div>

              <div className="flex gap-3"><Button onClick={saveWarehouse} disabled={!editingW.name.trim()}>Enregistrer</Button><Button variant="outline" onClick={closeW}>Annuler</Button></div>
            </CardContent>
          </Card>
        </div>
      )}

      {showS && editingS && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={closeS}>
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>{shipments.find((s) => s.id === editingS.id) ? "Modifier" : "Nouvelle"} expédition</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><label className="text-sm font-medium">Référence *</label><Input value={editingS.reference} onChange={(e) => setEditingS({ ...editingS, reference: e.target.value })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Statut</label>
                  <select value={editingS.status} onChange={(e) => setEditingS({ ...editingS, status: e.target.value as Shipment["status"] })} className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                    {(Object.keys(STATUS_LABELS) as Shipment["status"][]).map((k) => <option key={k} value={k}>{STATUS_LABELS[k]}</option>)}
                  </select>
                </div>
                <div className="space-y-2"><label className="text-sm font-medium">Origine</label>
                  <Input list="wh-names" value={editingS.origin} onChange={(e) => setEditingS({ ...editingS, origin: e.target.value })} />
                  <datalist id="wh-names">{warehouses.map((w) => <option key={w.id} value={w.name} />)}</datalist>
                </div>
                <div className="space-y-2"><label className="text-sm font-medium">Destination</label><Input value={editingS.destination} onChange={(e) => setEditingS({ ...editingS, destination: e.target.value })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Transporteur</label><Input value={editingS.carrier} onChange={(e) => setEditingS({ ...editingS, carrier: e.target.value })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">N° de suivi</label><Input value={editingS.tracking} onChange={(e) => setEditingS({ ...editingS, tracking: e.target.value })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Date d&apos;expédition</label><Input type="date" value={editingS.date} onChange={(e) => setEditingS({ ...editingS, date: e.target.value })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Livraison estimée</label><Input type="date" value={editingS.estimatedDelivery} onChange={(e) => setEditingS({ ...editingS, estimatedDelivery: e.target.value })} /></div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Articles</label>
                  <Button type="button" variant="outline" size="sm" className="gap-1" disabled={products.length === 0} onClick={() => setEditingS({ ...editingS, items: [...editingS.items, { productId: 0, name: "", quantity: 1 }] })}><Plus size={14} />Article</Button>
                </div>
                {editingS.items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_80px_auto] gap-2 items-center">
                    <select value={it.productId} className="h-9 px-3 text-sm rounded-md border bg-background/50"
                      onChange={(e) => {
                        const p = products.find((x) => x.id === Number(e.target.value))
                        setEditingS({ ...editingS, items: editingS.items.map((x, i) => i === idx ? { ...x, productId: p?.id ?? 0, name: p?.name ?? "" } : x) })
                      }}>
                      <option value={0}>— Produit —</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <Input type="number" min={1} value={it.quantity} onChange={(e) => setEditingS({ ...editingS, items: editingS.items.map((x, i) => i === idx ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x) })} />
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditingS({ ...editingS, items: editingS.items.filter((_, i) => i !== idx) })}><X size={14} /></Button>
                  </div>
                ))}
              </div>

              <div className="flex gap-3"><Button onClick={saveShipment} disabled={!editingS.reference.trim()}>Enregistrer</Button><Button variant="outline" onClick={closeS}>Annuler</Button></div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
