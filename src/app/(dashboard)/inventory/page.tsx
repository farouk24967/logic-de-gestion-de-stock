"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useData, InventoryMovement } from "@/lib/store"
import { Search, Package, ArrowUpDown } from "lucide-react"

export default function InventoryPage() {
  const { inventory, products, addInventoryMovement, updateProductStock } = useData()
  const [search, setSearch] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [movementType, setMovementType] = useState<"in" | "out">("in")
  const [selectedProduct, setSelectedProduct] = useState("")
  const [quantity, setQuantity] = useState(1)
  const [reason, setReason] = useState("")

  const filtered = inventory.filter(
    (m) =>
      m.productName.toLowerCase().includes(search.toLowerCase()) ||
      m.reason.toLowerCase().includes(search.toLowerCase())
  )

  const openDialog = (type: "in" | "out") => {
    setMovementType(type)
    setSelectedProduct("")
    setQuantity(1)
    setReason("")
    setDialogOpen(true)
  }

  const saveMovement = () => {
    if (!selectedProduct || quantity <= 0) return
    const product = products.find((p) => p.id === +selectedProduct)
    if (!product) return
    if (movementType === "out" && product.stock < quantity) return

    const movement: InventoryMovement = {
      id: Date.now(),
      productId: product.id,
      productName: product.name,
      type: movementType,
      quantity,
      date: new Date().toISOString(),
      reason: reason || (movementType === "in" ? "Réapprovisionnement" : "Vente"),
    }

    addInventoryMovement(movement)
    updateProductStock(product.id, movementType === "in" ? quantity : -quantity)
    setDialogOpen(false)
  }

  const productOptions = products.filter((p) =>
    movementType === "out" ? p.stock > 0 : true
  )

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Inventaire</h2>
          <p className="text-muted-foreground mt-1">
            Suivez les entrées et sorties de stock.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => openDialog("in")} className="gap-2 bg-green-600 hover:bg-green-700">
            <Package size={16} /> Entrée de Stock
          </Button>
          <Button onClick={() => openDialog("out")} variant="destructive" className="gap-2">
            <Package size={16} /> Sortie de Stock
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/50 backdrop-blur border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Produits</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{products.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Stock Faible</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">
              {products.filter((p) => p.stock <= p.min_stock).length}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Mouvements</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inventory.length}</div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardHeader className="border-b border-border/50 pb-4">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher un mouvement..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium">Produit</th>
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-6 py-3 font-medium text-right">Quantité</th>
                  <th className="px-6 py-3 font-medium">Raison</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                      {inventory.length === 0
                        ? "Aucun mouvement de stock. Commencez par ajouter une entrée ou sortie."
                        : "Aucun résultat trouvé."}
                    </td>
                  </tr>
                ) : (
                  [...filtered].reverse().map((m) => (
                    <tr key={m.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4 text-muted-foreground">
                        {new Date(m.date).toLocaleDateString("fr-FR")}
                      </td>
                      <td className="px-6 py-4 font-medium">{m.productName}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                            m.type === "in"
                              ? "bg-green-500/10 text-green-500"
                              : "bg-red-500/10 text-red-500"
                          }`}
                        >
                          <ArrowUpDown className="h-3 w-3" />
                          {m.type === "in" ? "Entrée" : "Sortie"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-bold">
                        {m.type === "in" ? "+" : "-"}
                        {m.quantity}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">{m.reason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {movementType === "in" ? "Entrée de Stock" : "Sortie de Stock"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Produit</label>
              <select
                value={selectedProduct}
                onChange={(e) => setSelectedProduct(e.target.value)}
                className="w-full h-9 px-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Sélectionnez un produit</option>
                {productOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.stock} en stock)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Quantité</label>
              <Input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(+e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Raison</label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={movementType === "in" ? "Réapprovisionnement" : "Vente, retour, etc."}
              />
            </div>
          </div>
          <DialogFooter showCloseButton>
            <Button onClick={saveMovement} disabled={!selectedProduct || quantity <= 0}>
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
