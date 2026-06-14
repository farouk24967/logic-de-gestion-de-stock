"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useData, Expense } from "@/lib/store"
import { Plus, Trash2, Search, Receipt, TrendingDown } from "lucide-react"

const EXPENSE_CATEGORIES = ["Loyer", "Électricité", "Eau", "Internet", "Salaires", "Transport", "Marketing", "Fournitures", "Entretien", "Autre"]

function fmtDZD(n: number) {
  return n.toLocaleString("fr-DZ", { style: "currency", currency: "DZD", minimumFractionDigits: 2 })
}

export default function ExpensesPage() {
  const { expenses, addExpense, deleteExpense } = useData()
  const [search, setSearch] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [amount, setAmount] = useState(0)
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0])
  const [notes, setNotes] = useState("")

  const filtered = expenses.filter((e) =>
    e.title.toLowerCase().includes(search.toLowerCase()) ||
    e.category.toLowerCase().includes(search.toLowerCase())
  )

  const totalByCategory = EXPENSE_CATEGORIES.map((cat) => ({
    category: cat,
    total: expenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0),
    count: expenses.filter((e) => e.category === cat).length,
  })).filter((c) => c.count > 0)

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0)
  const thisMonth = expenses.filter((e) => {
    const d = new Date(e.date)
    const now = new Date()
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  })
  const monthTotal = thisMonth.reduce((s, e) => s + e.amount, 0)

  const save = () => {
    if (!title.trim() || amount <= 0) return
    addExpense({ id: Date.now(), title, amount, category, date: new Date().toISOString(), notes })
    setDialogOpen(false)
    setTitle("")
    setAmount(0)
    setNotes("")
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Dépenses</h2>
          <p className="text-muted-foreground mt-1">Suivez toutes vos dépenses.</p>
        </div>
        <Button onClick={() => setDialogOpen(true)} className="gap-2"><Plus size={16} />Nouvelle Dépense</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/50"><CardContent className="p-4"><div className="text-sm text-muted-foreground">Total dépenses</div><div className="text-2xl font-bold">{fmtDZD(totalExpenses)}</div></CardContent></Card>
        <Card className="bg-card/50"><CardContent className="p-4"><div className="text-sm text-muted-foreground">Ce mois</div><div className="text-2xl font-bold">{fmtDZD(monthTotal)}</div></CardContent></Card>
        <Card className="bg-card/50"><CardContent className="p-4"><div className="text-sm text-muted-foreground">Nombre de dépenses</div><div className="text-2xl font-bold">{expenses.length}</div></CardContent></Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2 bg-card/50">
          <CardHeader><CardTitle>Liste des dépenses</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="p-3 border-b">
              <div className="relative w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input type="text" placeholder="Rechercher..." value={search} onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
            </div>
            <div className="divide-y max-h-[400px] overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground text-sm">Aucune dépense</div>
              ) : (
                [...filtered].reverse().map((e) => (
                  <div key={e.id} className="flex items-center justify-between p-3 hover:bg-muted/30">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-red-500/10 flex items-center justify-center">
                        <Receipt className="h-4 w-4 text-red-500" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{e.title}</p>
                        <p className="text-xs text-muted-foreground">{e.category} · {new Date(e.date).toLocaleDateString("fr-FR")}</p>
                        {e.notes && <p className="text-xs text-muted-foreground mt-0.5">{e.notes}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-red-500">{fmtDZD(e.amount)}</span>
                      <Button variant="ghost" size="icon-sm" onClick={() => deleteExpense(e.id)}><Trash2 size={14} /></Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader><CardTitle>Par catégorie</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {totalByCategory.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune dépense</p>
            ) : (
              totalByCategory.map((c) => (
                <div key={c.category}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{c.category}</span>
                    <span className="font-medium">{fmtDZD(c.total)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-primary/60" style={{ width: `${(c.total / totalExpenses) * 100}%` }} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nouvelle Dépense</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Titre</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Libellé de la dépense" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Montant (DA)</label>
                <Input type="number" min={0} value={amount || ""} onChange={(e) => setAmount(+e.target.value)} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Catégorie</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Notes</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
                className="w-full h-20 px-3 py-2 text-sm rounded-md border bg-background/50 resize-none" placeholder="Notes..." />
            </div>
          </div>
          <DialogFooter showCloseButton><Button onClick={save}>Ajouter</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
