"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData, MenuItem } from "@/lib/store"
import { Plus, Edit3, Trash2, UtensilsCrossed, X } from "lucide-react"

type Ingredient = MenuItem["ingredients"][number]
const UNITS = ["g", "kg", "ml", "l", "pcs"]

export default function MenuPage() {
  const { user } = useAuth()
  const { menuItems, addMenuItem, updateMenuItem, deleteMenuItem, products } = useData()
  const [editing, setEditing] = useState<MenuItem | null>(null)
  const [showForm, setShowForm] = useState(false)

  if (!user) return null

  const openAdd = () => {
    setEditing({ id: Date.now(), name: "", description: "", price: 0, cost: 0, category: "Plat principal", image: "", available: true, ingredients: [], prepTime: 15, sellCount: 0 })
    setShowForm(true)
  }

  const openEdit = (m: MenuItem) => {
    setEditing({ ...m, ingredients: m.ingredients.map((i) => ({ ...i })) })
    setShowForm(true)
  }

  const save = () => {
    if (!editing?.name.trim() || editing.price <= 0) return
    // On ne garde que les ingrédients complets (produit choisi, quantité positive).
    const cleaned: MenuItem = { ...editing, ingredients: editing.ingredients.filter((i) => i.productId && i.quantity > 0) }
    const exists = menuItems.find((m) => m.id === cleaned.id)
    if (exists) updateMenuItem(cleaned)
    else addMenuItem(cleaned)
    setShowForm(false)
    setEditing(null)
  }

  // Coût de revient = somme (prix d'achat du produit × quantité) des ingrédients liés au stock.
  const costOf = (ings: Ingredient[]) =>
    Math.round(ings.reduce((sum, i) => sum + (products.find((p) => p.id === i.productId)?.cost_price ?? 0) * i.quantity, 0))

  const setIngredients = (ingredients: Ingredient[]) => {
    if (!editing) return
    const linked = ingredients.some((i) => i.productId)
    setEditing({ ...editing, ingredients, cost: linked ? costOf(ingredients) : editing.cost })
  }

  const updateIngredient = (idx: number, patch: Partial<Ingredient>) => {
    if (!editing) return
    setIngredients(editing.ingredients.map((x, i) => (i === idx ? { ...x, ...patch } : x)))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2"><UtensilsCrossed className="text-orange-500" size={28} />Menu / Carte</h2>
          <p className="text-muted-foreground mt-1">Gérez votre menu, recettes et ingrédients.</p>
        </div>
        <Button onClick={openAdd} className="gap-2"><Plus size={16} />Nouveau Plat</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {menuItems.length === 0 && (
          <Card className="col-span-full bg-muted/30">
            <CardContent className="text-center py-12 text-muted-foreground">
              <UtensilsCrossed size={48} className="mx-auto mb-3 opacity-30" />
              <p>Aucun plat dans le menu. Ajoutez votre premier plat !</p>
            </CardContent>
          </Card>
        )}
        {menuItems.map((item) => {
          const margin = item.price > 0 ? ((item.price - item.cost) / item.price * 100).toFixed(0) : "0"
          return (
            <Card key={item.id} className={`bg-card/50 ${!item.available ? "opacity-60" : ""}`}>
              <CardHeader className="pb-2 flex flex-row items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-base flex items-center gap-2">
                    {item.name}
                    {!item.available && <span className="text-xs bg-muted px-2 py-0.5 rounded">Indisponible</span>}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">{item.category} · {item.prepTime}min</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon-sm" onClick={() => openEdit(item)}><Edit3 size={14} /></Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => { if (confirm(`Supprimer le plat « ${item.name} » ?`)) deleteMenuItem(item.id) }}><Trash2 size={14} /></Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{item.description}</p>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold">{item.price.toLocaleString()} DA</span>
                  <span className="text-xs text-muted-foreground">Marge {margin}% · Vendu {item.sellCount}x</span>
                </div>
                {item.ingredients.length > 0 && (
                  <div className="mt-2 pt-2 border-t text-xs text-muted-foreground">
                    {item.ingredients.length} ingrédient{item.ingredients.length > 1 ? "s" : ""} ·
                    Coût {item.cost.toLocaleString()} DA
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {showForm && editing && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>{menuItems.find((m) => m.id === editing.id) ? "Modifier" : "Nouveau"} Plat</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2 col-span-2">
                  <label className="text-sm font-medium">Nom du plat</label>
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </div>
                <div className="space-y-2 col-span-2">
                  <label className="text-sm font-medium">Description</label>
                  <Input value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Prix vente (DA)</label>
                  <Input type="number" value={editing.price || ""} onChange={(e) => setEditing({ ...editing, price: parseInt(e.target.value) || 0 })} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Coût revient (DA)</label>
                  <Input type="number" value={editing.cost || ""} onChange={(e) => setEditing({ ...editing, cost: parseInt(e.target.value) || 0 })} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Catégorie</label>
                  <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                    className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                    <option value="Entrée">Entrée</option>
                    <option value="Plat principal">Plat principal</option>
                    <option value="Dessert">Dessert</option>
                    <option value="Boisson">Boisson</option>
                    <option value="Accompagnement">Accompagnement</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Temps prép. (min)</label>
                  <Input type="number" value={editing.prepTime || ""} onChange={(e) => setEditing({ ...editing, prepTime: parseInt(e.target.value) || 0 })} />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input type="checkbox" id="avail" checked={editing.available} onChange={(e) => setEditing({ ...editing, available: e.target.checked })} />
                  <label htmlFor="avail" className="text-sm">Disponible</label>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Ingrédients</label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    disabled={products.length === 0}
                    onClick={() => setIngredients([...editing.ingredients, { productId: 0, name: "", quantity: 1, unit: "g" }])}
                  >
                    <Plus size={14} />Ingrédient
                  </Button>
                </div>
                {products.length === 0 && (
                  <p className="text-xs text-muted-foreground">Ajoutez d&apos;abord des produits au stock pour les utiliser comme ingrédients.</p>
                )}
                {editing.ingredients.map((ing, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_70px_72px_auto] items-center gap-2">
                    <select
                      value={ing.productId}
                      onChange={(e) => {
                        const p = products.find((x) => x.id === Number(e.target.value))
                        updateIngredient(idx, { productId: p?.id ?? 0, name: p?.name ?? "" })
                      }}
                      className="h-9 rounded-md border bg-background/50 px-3 text-sm"
                    >
                      <option value={0}>— Produit —</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <Input type="number" min={0} step="any" value={ing.quantity} title="Quantité"
                      onChange={(e) => updateIngredient(idx, { quantity: Math.max(0, Number(e.target.value) || 0) })} />
                    <select value={ing.unit} onChange={(e) => updateIngredient(idx, { unit: e.target.value })}
                      className="h-9 rounded-md border bg-background/50 px-2 text-sm" title="Unité">
                      {(UNITS.includes(ing.unit) ? UNITS : [ing.unit, ...UNITS]).map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Retirer l'ingrédient"
                      onClick={() => setIngredients(editing.ingredients.filter((_, i) => i !== idx))}><X size={14} /></Button>
                  </div>
                ))}
                {editing.ingredients.some((i) => i.productId) && (
                  <p className="text-xs text-muted-foreground">
                    Coût de revient calculé depuis le prix d&apos;achat des produits : {editing.cost.toLocaleString()} DA. Vous pouvez le corriger ci-dessus.
                  </p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <Button onClick={save} disabled={!editing.name.trim() || editing.price <= 0}>Enregistrer</Button>
                <Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
