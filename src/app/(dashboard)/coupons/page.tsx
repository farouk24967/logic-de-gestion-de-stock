"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useData, Coupon } from "@/lib/store"
import { Plus, Edit3, Trash2, Tag, Percent, Search } from "lucide-react"

function fmtDZD(n: number) {
  return n.toLocaleString("fr-DZ", { style: "currency", currency: "DZD", minimumFractionDigits: 2 })
}

export default function CouponsPage() {
  const { coupons, addCoupon, updateCoupon, deleteCoupon } = useData()
  const [search, setSearch] = useState("")
  const [editing, setEditing] = useState<Coupon | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const filtered = coupons.filter((c) =>
    c.code.toLowerCase().includes(search.toLowerCase())
  )

  const openAdd = () => {
    setEditing({ id: Date.now(), code: "", discount: 10, type: "percentage", minAmount: 0, usageLimit: 100, usedCount: 0, active: true })
    setDialogOpen(true)
  }

  const openEdit = (c: Coupon) => {
    setEditing({ ...c })
    setDialogOpen(true)
  }

  const save = () => {
    if (!editing?.code.trim() || editing.discount <= 0) return
    const exists = coupons.find((c) => c.id === editing.id)
    if (exists) updateCoupon(editing)
    else addCoupon(editing)
    setDialogOpen(false)
    setEditing(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Coupons & Promotions</h2>
          <p className="text-muted-foreground mt-1">Créez des codes promo et réductions.</p>
        </div>
        <Button onClick={openAdd} className="gap-2"><Plus size={16} />Nouveau Coupon</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/50"><CardContent className="p-4"><div className="text-sm text-muted-foreground">Total coupons</div><div className="text-2xl font-bold">{coupons.length}</div></CardContent></Card>
        <Card className="bg-card/50"><CardContent className="p-4"><div className="text-sm text-muted-foreground">Actifs</div><div className="text-2xl font-bold text-green-500">{coupons.filter((c) => c.active).length}</div></CardContent></Card>
        <Card className="bg-card/50"><CardContent className="p-4"><div className="text-sm text-muted-foreground">Utilisés</div><div className="text-2xl font-bold">{coupons.reduce((s, c) => s + c.usedCount, 0)}</div></CardContent></Card>
      </div>

      <Card className="bg-card/50">
        <CardHeader className="border-b pb-4">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input type="text" placeholder="Rechercher par code..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <Tag className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Aucun coupon</p>
              </div>
            ) : (
              filtered.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-4 hover:bg-muted/30">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                      <Percent className="h-5 w-5 text-green-500" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm">{c.code}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs ${c.active ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500"}`}>
                          {c.active ? "Actif" : "Inactif"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {c.type === "percentage" ? `${c.discount}% de réduction` : `${fmtDZD(c.discount)} de réduction`}
                        {c.minAmount > 0 && ` · Min: ${fmtDZD(c.minAmount)}`}
                        {c.usageLimit > 0 && ` · ${c.usedCount}/${c.usageLimit} utilisations`}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => openEdit(c)}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => deleteCoupon(c.id)}><Trash2 size={14} /></Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing && coupons.find((c) => c.id === editing.id) ? "Modifier" : "Nouveau"} Coupon</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Code</label>
                <Input value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })} placeholder="PROMO10" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Type</label>
                  <select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value as typeof editing.type })}
                    className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                    <option value="percentage">Pourcentage (%)</option>
                    <option value="fixed">Montant fixe (DA)</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{editing.type === "percentage" ? "Réduction (%)" : "Réduction (DA)"}</label>
                  <Input type="number" min={0} value={editing.discount || ""} onChange={(e) => setEditing({ ...editing, discount: +e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Montant minimum (DA)</label>
                  <Input type="number" min={0} value={editing.minAmount || ""} onChange={(e) => setEditing({ ...editing, minAmount: +e.target.value })} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Limite d&apos;utilisation</label>
                  <Input type="number" min={0} value={editing.usageLimit || ""} onChange={(e) => setEditing({ ...editing, usageLimit: +e.target.value })} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} />
                <label className="text-sm">Actif</label>
              </div>
            </div>
          )}
          <DialogFooter showCloseButton><Button onClick={save}>Enregistrer</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
