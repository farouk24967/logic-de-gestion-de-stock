"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData, EcomChannel, ReorderRule } from "@/lib/store"
import { Plus, Edit3, Trash2, Globe, RefreshCw, ShoppingBag, AlertTriangle } from "lucide-react"

const CHANNEL_LABELS: Record<EcomChannel["type"], string> = {
  shopify: "Shopify",
  woocommerce: "WooCommerce",
  etsy: "Etsy",
  amazon: "Amazon",
  manual: "Manuel",
}

export default function ChannelsPage() {
  const { user } = useAuth()
  const { ecomChannels, addEcomChannel, updateEcomChannel, deleteEcomChannel, reorderRules, addReorderRule, updateReorderRule, deleteReorderRule, products, suppliers } = useData()
  const [tab, setTab] = useState<"channels" | "reorder">("channels")
  const [editingC, setEditingC] = useState<EcomChannel | null>(null)
  const [editingR, setEditingR] = useState<ReorderRule | null>(null)
  const [showC, setShowC] = useState(false)
  const [showR, setShowR] = useState(false)

  if (!user) return null

  const closeC = () => { setShowC(false); setEditingC(null) }
  const closeR = () => { setShowR(false); setEditingR(null) }

  const saveChannel = () => {
    if (!editingC || !editingC.name.trim()) return
    if (ecomChannels.find((c) => c.id === editingC.id)) updateEcomChannel(editingC)
    else addEcomChannel(editingC)
    closeC()
  }

  const saveRule = () => {
    if (!editingR || !editingR.productId) return
    const minStock = Math.max(0, editingR.minStock)
    const maxStock = Math.max(minStock, editingR.maxStock)
    const payload = { ...editingR, minStock, maxStock, quantity: Math.max(1, editingR.quantity) }
    if (reorderRules.find((r) => r.id === payload.id)) updateReorderRule(payload)
    else addReorderRule(payload)
    closeR()
  }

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
          {ecomChannels.length === 0 && (
            <Card className="bg-muted/30"><CardContent className="text-center py-12 text-muted-foreground">
              <ShoppingBag size={48} className="mx-auto mb-3 opacity-30" />
              <p>Aucun canal de vente. Ajoutez votre première boutique !</p>
            </CardContent></Card>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {ecomChannels.map((c) => (
              <Card key={c.id} className="bg-card/50">
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div><CardTitle className="text-base flex items-center gap-2"><ShoppingBag size={14} />{c.name}</CardTitle>
                    <p className="text-xs text-muted-foreground">{CHANNEL_LABELS[c.type] ?? c.type} {c.url && `· ${c.url}`}</p></div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditingC({ ...c }); setShowC(true) }}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => { if (confirm(`Supprimer le canal « ${c.name} » ?`)) deleteEcomChannel(c.id) }}><Trash2 size={14} /></Button>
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
          <div className="flex justify-end"><Button onClick={() => { setEditingR({ id: Date.now(), productId: 0, productName: "", minStock: 10, maxStock: 100, quantity: 50, autoOrder: false, active: true }); setShowR(true) }} className="gap-2" disabled={products.length === 0}><Plus size={16} />Nouvelle règle</Button></div>
          {reorderRules.length === 0 && (
            <Card className="bg-muted/30"><CardContent className="text-center py-12 text-muted-foreground">
              <RefreshCw size={48} className="mx-auto mb-3 opacity-30" />
              <p>{products.length === 0 ? "Ajoutez d'abord des produits pour créer des règles." : "Aucune règle de réapprovisionnement."}</p>
            </CardContent></Card>
          )}
          <div className="grid gap-4">
            {reorderRules.map((r) => {
              const product = products.find((p) => p.id === r.productId)
              const belowMin = !!product && r.active && product.stock <= r.minStock
              const supplier = suppliers.find((s) => s.id === r.supplierId)
              return (
                <Card key={r.id} className={`bg-card/50 ${!r.active ? "opacity-60" : ""}`}>
                  <CardHeader className="pb-2 flex flex-row items-start justify-between">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        {r.productName}
                        {belowMin && <span className="text-xs flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700"><AlertTriangle size={12} />Sous le seuil</span>}
                        {!r.active && <span className="text-xs bg-muted px-2 py-0.5 rounded">Inactive</span>}
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {product ? `Stock actuel: ${product.stock}` : "Produit introuvable"}
                        {supplier && ` · Fournisseur: ${supplier.name}`}
                        {r.autoOrder && " · Commande auto"}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => { setEditingR({ ...r }); setShowR(true) }}><Edit3 size={14} /></Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => { if (confirm(`Supprimer la règle pour « ${r.productName} » ?`)) deleteReorderRule(r.id) }}><Trash2 size={14} /></Button>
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
              )
            })}
          </div>
        </>
      )}

      {showC && editingC && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={closeC}>
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>{ecomChannels.find((c) => c.id === editingC.id) ? "Modifier" : "Nouveau"} canal</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2"><label className="text-sm font-medium">Nom *</label><Input value={editingC.name} onChange={(e) => setEditingC({ ...editingC, name: e.target.value })} /></div>
              <div className="space-y-2"><label className="text-sm font-medium">Type</label>
                <select value={editingC.type} onChange={(e) => setEditingC({ ...editingC, type: e.target.value as EcomChannel["type"] })}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  {(Object.keys(CHANNEL_LABELS) as EcomChannel["type"][]).map((k) => <option key={k} value={k}>{CHANNEL_LABELS[k]}</option>)}
                </select>
              </div>
              <div className="space-y-2"><label className="text-sm font-medium">URL</label><Input value={editingC.url} onChange={(e) => setEditingC({ ...editingC, url: e.target.value })} placeholder="https://" /></div>
              <div className="flex items-center gap-2"><input type="checkbox" id="sync" checked={editingC.syncStock} onChange={(e) => setEditingC({ ...editingC, syncStock: e.target.checked })} /><label htmlFor="sync" className="text-sm">Synchroniser le stock</label></div>
              <div className="flex gap-3"><Button onClick={saveChannel} disabled={!editingC.name.trim()}>Enregistrer</Button><Button variant="outline" onClick={closeC}>Annuler</Button></div>
            </CardContent>
          </Card>
        </div>
      )}

      {showR && editingR && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={closeR}>
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>{reorderRules.find((r) => r.id === editingR.id) ? "Modifier" : "Nouvelle"} règle de réappro</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2"><label className="text-sm font-medium">Produit *</label>
                <select value={editingR.productId}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === Number(e.target.value))
                    setEditingR({ ...editingR, productId: p?.id ?? 0, productName: p?.name ?? "", minStock: p ? p.min_stock || editingR.minStock : editingR.minStock })
                  }}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  <option value={0}>— Choisir un produit —</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} (stock: {p.stock})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-2"><label className="text-sm font-medium">Min</label><Input type="number" min={0} value={editingR.minStock} onChange={(e) => setEditingR({ ...editingR, minStock: Number(e.target.value) || 0 })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Max</label><Input type="number" min={0} value={editingR.maxStock} onChange={(e) => setEditingR({ ...editingR, maxStock: Number(e.target.value) || 0 })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Qté à commander</label><Input type="number" min={1} value={editingR.quantity} onChange={(e) => setEditingR({ ...editingR, quantity: Number(e.target.value) || 1 })} /></div>
              </div>
              <div className="space-y-2"><label className="text-sm font-medium">Fournisseur</label>
                <select value={editingR.supplierId ?? 0} onChange={(e) => setEditingR({ ...editingR, supplierId: Number(e.target.value) || undefined })}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  <option value={0}>— Aucun —</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-2"><input type="checkbox" id="auto" checked={editingR.autoOrder} onChange={(e) => setEditingR({ ...editingR, autoOrder: e.target.checked })} /><label htmlFor="auto" className="text-sm">Commande automatique</label></div>
              <div className="flex items-center gap-2"><input type="checkbox" id="active" checked={editingR.active} onChange={(e) => setEditingR({ ...editingR, active: e.target.checked })} /><label htmlFor="active" className="text-sm">Règle active</label></div>
              <div className="flex gap-3"><Button onClick={saveRule} disabled={!editingR.productId}>Enregistrer</Button><Button variant="outline" onClick={closeR}>Annuler</Button></div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
