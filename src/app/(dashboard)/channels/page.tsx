"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData, EcomChannel, ReorderRule } from "@/lib/store"
import { Plus, Edit3, Trash2, Globe, RefreshCw, ShoppingBag } from "lucide-react"

export default function ChannelsPage() {
  const { user } = useAuth()
  const { ecomChannels, addEcomChannel, updateEcomChannel, deleteEcomChannel, reorderRules, addReorderRule, updateReorderRule, deleteReorderRule, products } = useData()
  const [tab, setTab] = useState<"channels" | "reorder">("channels")
  const [editingC, setEditingC] = useState<EcomChannel | null>(null)
  const [editingR, setEditingR] = useState<ReorderRule | null>(null)
  const [showC, setShowC] = useState(false)
  const [showR, setShowR] = useState(false)

  if (!user) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Globe className="text-blue-500" size={28} />E-commerce</h2>
          <p className="text-muted-foreground mt-1">Canaux de vente et réapprovisionnement automatique.</p>
        </div>
      </div>

      <div className="flex gap-2 mb-2">
        <Button variant={tab === "channels" ? "default" : "outline"} size="sm" onClick={() => setTab("channels")}>Canaux de vente</Button>
        <Button variant={tab === "reorder" ? "default" : "outline"} size="sm" onClick={() => setTab("reorder")}>Réappro automatique</Button>
      </div>

      {tab === "channels" && (
        <>
          <div className="flex justify-end"><Button onClick={() => { setEditingC({ id: Date.now(), name: "", type: "manual", url: "", syncStock: true, lastSync: "" }); setShowC(true) }} className="gap-2"><Plus size={16} />Nouveau canal</Button></div>
          <div className="grid gap-4 md:grid-cols-2">
            {ecomChannels.map((c) => (
              <Card key={c.id} className="bg-card/50">
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div><CardTitle className="text-base flex items-center gap-2"><ShoppingBag size={14} />{c.name}</CardTitle>
                    <p className="text-xs text-muted-foreground">{c.type} {c.url && `· ${c.url}`}</p></div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditingC({ ...c }); setShowC(true) }}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => deleteEcomChannel(c.id)}><Trash2 size={14} /></Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 text-sm">
                    <RefreshCw size={14} className="text-muted-foreground" />
                    <span className={c.syncStock ? "text-green-600" : "text-muted-foreground"}>
                      Sync stock {c.syncStock ? "activée" : "désactivée"}
                    </span>
                    {c.lastSync && <span className="text-xs text-muted-foreground">· Dernière sync: {new Date(c.lastSync).toLocaleDateString("fr-FR")}</span>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {tab === "reorder" && (
        <>
          <div className="flex justify-end"><Button onClick={() => { setEditingR({ id: Date.now(), productId: 0, productName: "", minStock: 10, maxStock: 100, quantity: 50, autoOrder: false, active: true }); setShowR(true) }} className="gap-2"><Plus size={16} />Nouvelle règle</Button></div>
          <div className="grid gap-4">
            {reorderRules.map((r) => (
              <Card key={r.id} className="bg-card/50">
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div><CardTitle className="text-base">{r.productName}</CardTitle></div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditingR({ ...r }); setShowR(true) }}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => deleteReorderRule(r.id)}><Trash2 size={14} /></Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div><span className="text-muted-foreground">Min:</span> {r.minStock}</div>
                    <div><span className="text-muted-foreground">Max:</span> {r.maxStock}</div>
                    <div><span className="text-muted-foreground">Qté:</span> {r.quantity}</div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {showC && editingC && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={() => setShowC(false)}>
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>{ecomChannels.find((c) => c.id === editingC.id) ? "Modifier" : "Nouveau"} canal</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2"><label className="text-sm font-medium">Nom</label><Input value={editingC.name} onChange={(e) => setEditingC({ ...editingC, name: e.target.value })} /></div>
              <div className="space-y-2"><label className="text-sm font-medium">Type</label>
                <select value={editingC.type} onChange={(e) => setEditingC({ ...editingC, type: e.target.value as any })}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  <option value="shopify">Shopify</option><option value="woocommerce">WooCommerce</option>
                  <option value="etsy">Etsy</option><option value="amazon">Amazon</option><option value="manual">Manuel</option>
                </select>
              </div>
              <div className="space-y-2"><label className="text-sm font-medium">URL</label><Input value={editingC.url} onChange={(e) => setEditingC({ ...editingC, url: e.target.value })} /></div>
              <div className="flex items-center gap-2"><input type="checkbox" id="sync" checked={editingC.syncStock} onChange={(e) => setEditingC({ ...editingC, syncStock: e.target.checked })} /><label htmlFor="sync" className="text-sm">Synchroniser le stock</label></div>
              <div className="flex gap-3"><Button onClick={() => { const exists = ecomChannels.find((c) => c.id === editingC.id); if (exists) updateEcomChannel(editingC); else addEcomChannel(editingC); setShowC(false); setEditingC(null) }}>Enregistrer</Button><Button variant="outline" onClick={() => setShowC(false)}>Annuler</Button></div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
