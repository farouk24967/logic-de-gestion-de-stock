"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Users, Star, Search, Mail, Phone, Plus, Edit3, Trash2 } from "lucide-react"
import { useData, Customer } from "@/lib/store"

function fmtDZD(n: number) {
  return n.toLocaleString("fr-DZ", { style: "currency", currency: "DZD", minimumFractionDigits: 2 })
}

const emptyCustomer = () => ({
  id: 0,
  name: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
  points: 0,
  orders: 0,
  lastPurchase: "",
  spent: 0,
})

export default function CustomersPage() {
  const { customers, addCustomer, updateCustomer, deleteCustomer } = useData()
  const [search, setSearch] = useState("")
  const [editing, setEditing] = useState<Customer | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase())
  )

  const totalPoints = customers.reduce((s, c) => s + c.points, 0)
  const activeThisMonth = customers.filter((c) => {
    if (!c.lastPurchase) return false
    const d = new Date(c.lastPurchase)
    const now = new Date()
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }).length
  const avgOrderValue = customers.length > 0
    ? customers.reduce((s, c) => s + (c.orders > 0 ? c.spent / c.orders : 0), 0) / customers.length
    : 0

  const openAdd = () => {
    setEditing({ ...emptyCustomer(), id: Date.now() })
    setDialogOpen(true)
  }

  const openEdit = (c: Customer) => {
    setEditing({ ...c })
    setDialogOpen(true)
  }

  const save = () => {
    if (!editing) return
    const exists = customers.find((c) => c.id === editing.id)
    if (exists) {
      updateCustomer(editing)
    } else {
      addCustomer(editing)
    }
    setDialogOpen(false)
    setEditing(null)
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Clients</h2>
          <p className="text-muted-foreground mt-1">Gérez vos relations clients et la fidélité.</p>
        </div>
        <Button onClick={openAdd} className="gap-2 bg-primary hover:bg-primary/90">
          <Plus size={16} /> Ajouter un Client
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Total Clients" value={customers.length.toString()} icon={<Users className="h-4 w-4 text-muted-foreground" />} sub={`${activeThisMonth} actifs ce mois`} />
        <MetricCard title="Actifs ce Mois" value={activeThisMonth.toString()} icon={<Users className="h-4 w-4 text-muted-foreground" />} sub={customers.length > 0 ? `${Math.round((activeThisMonth / customers.length) * 100)}% de la base` : "N/A"} />
        <MetricCard title="Points de Fidélité" value={totalPoints.toLocaleString()} icon={<Star className="h-4 w-4 text-muted-foreground" />} sub="Total cumulé" />
        <MetricCard title="Panier Moyen" value={avgOrderValue > 0 ? fmtDZD(avgOrderValue) : "0 DA"} icon={<Users className="h-4 w-4 text-muted-foreground" />} sub="Par commande" />
      </div>

      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardHeader className="border-b border-border/50 pb-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Rechercher un client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-6 py-3 font-medium">Client</th>
                  <th className="px-6 py-3 font-medium">Contact</th>
                  <th className="px-6 py-3 font-medium text-right">Points</th>
                  <th className="px-6 py-3 font-medium text-right">Commandes</th>
                  <th className="px-6 py-3 font-medium text-right">Total Dépensé</th>
                  <th className="px-6 py-3 font-medium">Dernier Achat</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-muted-foreground">
                      {customers.length === 0 ? "Aucun client. Ajoutez votre premier client." : "Aucun résultat trouvé."}
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">
                            {c.name.split(" ").map((n) => n[0]).join("")}
                          </div>
                          <span className="font-medium">{c.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">
                        <div className="flex flex-col gap-0.5">
                          <span className="flex items-center gap-1.5"><Mail className="h-3 w-3" />{c.email}</span>
                          <span className="flex items-center gap-1.5 text-xs"><Phone className="h-3 w-3" />{c.phone}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="flex items-center justify-end gap-1 font-medium text-amber-500">
                          <Star className="h-3.5 w-3.5 fill-amber-500" />{c.points.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-medium">{c.orders}</td>
                      <td className="px-6 py-4 text-right font-bold">{fmtDZD(c.spent)}</td>
                      <td className="px-6 py-4 text-muted-foreground text-sm">{c.lastPurchase || "N/A"}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(c)}>
                            <Edit3 size={14} />
                          </Button>
                          <Button variant="ghost" size="icon-sm" onClick={() => deleteCustomer(c.id)}>
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing && customers.find((c) => c.id === editing.id) ? "Modifier le Client" : "Ajouter un Client"}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2 col-span-2">
                <label className="text-sm font-medium">Nom complet</label>
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nom" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Email</label>
                <Input value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} placeholder="email@exemple.com" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Téléphone</label>
                <Input value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} placeholder="+213 5X XX XX XX" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Points de fidélité</label>
                <Input type="number" min={0} value={editing.points} onChange={(e) => setEditing({ ...editing, points: +e.target.value })} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Total dépensé (DA)</label>
                <Input type="number" min={0} value={editing.spent || ""} onChange={(e) => setEditing({ ...editing, spent: +e.target.value })} />
              </div>
            </div>
          )}
          <DialogFooter showCloseButton>
            <Button onClick={save}>
              {customers.find((c) => c.id === editing?.id) ? "Modifier" : "Ajouter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function MetricCard({ title, value, icon, sub }: { title: string; value: string; icon: React.ReactNode; sub: string }) {
  return (
    <Card className="bg-card/50 backdrop-blur border-border/50 hover:bg-card/80 transition-colors">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{sub}</p>
      </CardContent>
    </Card>
  )
}
