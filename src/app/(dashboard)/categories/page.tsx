"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useData, Category } from "@/lib/store"
import { Plus, Edit3, Trash2, Tag, Palette } from "lucide-react"

const COLORS = ["#6366f1", "#ec4899", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#8b5cf6", "#14b8a6", "#f97316", "#6b7280"]

export default function CategoriesPage() {
  const { categories, addCategory, updateCategory, deleteCategory, products } = useData()
  const [editing, setEditing] = useState<Category | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const openAdd = () => {
    setEditing({ id: Date.now(), name: "", description: "", color: COLORS[0] })
    setDialogOpen(true)
  }

  const openEdit = (c: Category) => {
    setEditing({ ...c })
    setDialogOpen(true)
  }

  const save = () => {
    if (!editing?.name.trim()) return
    const exists = categories.find((c) => c.id === editing.id)
    if (exists) updateCategory(editing)
    else addCategory(editing)
    setDialogOpen(false)
    setEditing(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Catégories</h2>
          <p className="text-muted-foreground mt-1">Gérez vos catégories de produits.</p>
        </div>
        <Button onClick={openAdd} className="gap-2"><Plus size={16} />Nouvelle Catégorie</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
        {categories.map((cat) => {
          const count = products.filter((p) => p.category === cat.name).length
          return (
            <Card key={cat.id} className="bg-card/50 border-l-4" style={{ borderLeftColor: cat.color }}>
              <CardHeader className="pb-2 flex flex-row items-start justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Tag size={14} style={{ color: cat.color }} />
                    {cat.name}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">{cat.description}</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon-sm" onClick={() => openEdit(cat)}><Edit3 size={14} /></Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => deleteCategory(cat.id)}><Trash2 size={14} /></Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{count}</div>
                <p className="text-xs text-muted-foreground">produits</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing && categories.find((c) => c.id === editing.id) ? "Modifier" : "Nouvelle"} Catégorie</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Nom</label>
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nom de la catégorie" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Description</label>
                <Input value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="Description" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Couleur</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORS.map((color) => (
                    <button key={color} onClick={() => setEditing({ ...editing, color })}
                      className={`h-8 w-8 rounded-lg transition-all ${editing.color === color ? "ring-2 ring-offset-2 ring-foreground scale-110" : ""}`}
                      style={{ backgroundColor: color }} />
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter showCloseButton><Button onClick={save}>Enregistrer</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
