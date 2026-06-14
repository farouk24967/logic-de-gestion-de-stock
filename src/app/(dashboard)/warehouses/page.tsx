"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData, Warehouse, Shipment } from "@/lib/store"
import { Plus, Edit3, Trash2, Warehouse as WarehouseIcon, Truck, MapPin, Package } from "lucide-react"

export default function WarehousesPage() {
  const { user } = useAuth()
  const { warehouses, addWarehouse, updateWarehouse, deleteWarehouse, shipments, addShipment, updateShipment, deleteShipment } = useData()
  const [tab, setTab] = useState<"warehouses" | "shipments">("warehouses")
  const [editingW, setEditingW] = useState<Warehouse | null>(null)
  const [editingS, setEditingS] = useState<Shipment | null>(null)
  const [showW, setShowW] = useState(false)
  const [showS, setShowS] = useState(false)

  if (!user) return null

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
          <div className="grid gap-4 md:grid-cols-2">
            {warehouses.map((w) => (
              <Card key={w.id} className="bg-card/50">
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div><CardTitle className="text-base flex items-center gap-2"><WarehouseIcon size={14} />{w.name}</CardTitle>
                    <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin size={12} />{w.location}</p></div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditingW({ ...w }); setShowW(true) }}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => deleteWarehouse(w.id)}><Trash2 size={14} /></Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">Responsable: {w.manager}</p>
                  <p className="text-sm text-muted-foreground">{w.zones.length} zone(s)</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {tab === "shipments" && (
        <>
          <div className="flex justify-end"><Button onClick={() => { setEditingS({ id: Date.now(), reference: `EXP-${Date.now().toString().slice(-6)}`, status: "pending", items: [], origin: "", destination: "", carrier: "", tracking: "", date: new Date().toISOString().split("T")[0], estimatedDelivery: "" }); setShowS(true) }} className="gap-2"><Plus size={16} />Nouvelle expédition</Button></div>
          <div className="grid gap-4">
            {shipments.map((s) => {
              const statusColors: Record<string, string> = { pending: "bg-gray-100 text-gray-700", picking: "bg-blue-100 text-blue-700", packed: "bg-amber-100 text-amber-700", shipped: "bg-purple-100 text-purple-700", delivered: "bg-green-100 text-green-700" }
              return (
                <Card key={s.id} className="bg-card/50">
                  <CardHeader className="pb-2 flex flex-row items-start justify-between">
                    <div><CardTitle className="text-base flex items-center gap-2"><Package size={14} />{s.reference}</CardTitle>
                      <p className="text-xs text-muted-foreground">{s.origin} → {s.destination}</p></div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[s.status] || ""}`}>{s.status}</span>
                      <Button variant="ghost" size="icon-sm" onClick={() => { setEditingS({ ...s }); setShowS(true) }}><Edit3 size={14} /></Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => deleteShipment(s.id)}><Trash2 size={14} /></Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div><span className="text-muted-foreground">Transporteur:</span> {s.carrier || "—"}</div>
                      <div><span className="text-muted-foreground">Tracking:</span> {s.tracking || "—"}</div>
                      <div><span className="text-muted-foreground">Date:</span> {s.date}</div>
                      <div><span className="text-muted-foreground">Livraison estimée:</span> {s.estimatedDelivery || "—"}</div>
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
