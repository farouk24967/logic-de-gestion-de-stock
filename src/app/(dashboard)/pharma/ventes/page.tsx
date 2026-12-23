"use client"

import { useState } from "react"
import { useData, PharmaStock } from "@/lib/store"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { downloadCSV, stamp } from "@/lib/export"
import { printInvoice } from "@/lib/invoice"
import { useT, useLang } from "@/lib/i18n"
import { Search, Plus, FileText, ShoppingCart, Trash2, Calendar } from "lucide-react"

export default function PharmaVentesPage() {
  const t = useT()
  const lang = useLang((s) => s.lang)
  const { pharmaStock, pharmaVentes, addPharmaVente, updatePharmaStockQuantite, settings } = useData()
  const [searchTerm, setSearchTerm] = useState("")
  
  // New Sale Modal
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false)
  const [ordonnance, setOrdonnance] = useState(false)
  const [cart, setCart] = useState<{stockId: number; item: PharmaStock; quantite: number}[]>([])
  const [searchStockTerm, setSearchStockTerm] = useState("")

  const filteredVentes = pharmaVentes.filter(v => 
    v.date.includes(searchTerm) || 
    v.items.some(i => i.nom.toLowerCase().includes(searchTerm.toLowerCase()))
  ).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  const availableStock = pharmaStock.filter(s => 
    s.quantite > 0 &&
    (s.nomMarque.toLowerCase().includes(searchStockTerm.toLowerCase()) || 
     s.dci.toLowerCase().includes(searchStockTerm.toLowerCase()))
  ).slice(0, 5)

  const cartTotal = cart.reduce((acc, c) => acc + (c.item.prixVente * c.quantite), 0)

  const addToCart = (stockItem: PharmaStock) => {
    const existing = cart.find(c => c.stockId === stockItem.id)
    if (existing) {
      if (existing.quantite < stockItem.quantite) {
        setCart(cart.map(c => c.stockId === stockItem.id ? { ...c, quantite: c.quantite + 1 } : c))
      }
    } else {
      setCart([...cart, { stockId: stockItem.id, item: stockItem, quantite: 1 }])
    }
  }

  const removeFromCart = (stockId: number) => {
    setCart(cart.filter(c => c.stockId !== stockId))
  }

  const completeSale = () => {
    if (cart.length === 0) return

    addPharmaVente({
      // eslint-disable-next-line react-hooks/purity -- chargement au montage, pas de boucle de rendu
      id: Date.now(),
      date: new Date().toISOString(),
      items: cart.map(c => ({
        stockId: c.stockId,
        nom: c.item.nomMarque,
        quantite: c.quantite,
        prixUnitaire: c.item.prixVente
      })),
      total: cartTotal,
      ordonnance
    })

    // Update stock quantities
    cart.forEach(c => {
      updatePharmaStockQuantite(c.stockId, -c.quantite)
    })

    setIsSaleModalOpen(false)
    setCart([])
    setOrdonnance(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Historique des Ventes</h2>
          <p className="text-muted-foreground mt-1">Gérez les ventes de comptoir et sous ordonnance.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={() => downloadCSV(`ventes-pharmacie-${stamp()}`,
            ["Date", "Médicaments", "Type", "Total (DA)"],
            pharmaVentes.map((v) => [new Date(v.date).toLocaleString("fr-FR"), v.items.map((i) => `${i.nom} x${i.quantite}`).join(" | "), v.ordonnance ? "Ordonnance" : "Comptoir", v.total]))}>
            {t("Exporter Excel")}
          </Button>
          <Button onClick={() => setIsSaleModalOpen(true)} className="gap-2 bg-green-600 hover:bg-green-700">
            <ShoppingCart size={16} /> Nouvelle Vente
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-card/50">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Total Ventes</p>
              <h3 className="text-2xl font-bold">{pharmaVentes.length}</h3>
            </div>
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <ShoppingCart size={24} />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Ordonnances</p>
              <h3 className="text-2xl font-bold">{pharmaVentes.filter(v => v.ordonnance).length}</h3>
            </div>
            <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-500">
              <FileText size={24} />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Chiffre d&apos;Affaires</p>
              <h3 className="text-2xl font-bold text-green-500">
                {pharmaVentes.reduce((acc, v) => acc + v.total, 0).toLocaleString("fr-FR")} DA
              </h3>
            </div>
            <div className="h-12 w-12 rounded-full bg-green-500/10 flex items-center justify-center text-green-500">
              <Calendar size={24} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/50">
        <CardContent className="p-0">
          <div className="p-4 border-b">
            <div className="relative max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Rechercher par médicament ou date..."
                className="pl-8 bg-background/50"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
                <tr>
                  <th className="px-4 py-3 font-medium">Date & Heure</th>
                  <th className="px-4 py-3 font-medium">Médicaments</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {filteredVentes.map((vente) => (
                  <tr key={vente.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      {new Date(vente.date).toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        {vente.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between max-w-sm">
                            <span className="font-medium">{item.nom}</span>
                            <span className="text-muted-foreground">x{item.quantite}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {vente.ordonnance ? (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-500 border border-blue-500/20 flex w-fit items-center gap-1">
                          <FileText size={12} /> Ordonnance
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground border flex w-fit items-center gap-1">
                          Comptoir
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-green-500">
                      {vente.total.toLocaleString("fr-FR")} DA
                      <button type="button" className="block ml-auto mt-1 text-xs font-normal text-primary hover:underline"
                        onClick={() => printInvoice({
                          numero: `PH-${String(vente.id).slice(-6)}`, date: new Date(vente.date), total: vente.total,
                          items: vente.items.map((i) => ({ name: i.nom, price: i.prixUnitaire, quantity: i.quantite })),
                        }, settings, lang === "ar")}>
                        {t("Facture A4")}
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredVentes.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                      Aucune vente trouvée.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* New Sale Modal */}
      <Dialog open={isSaleModalOpen} onOpenChange={setIsSaleModalOpen}>
        <DialogContent className="sm:max-w-[700px] border-border bg-card/95 backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle>Nouvelle Vente Pharmacie</DialogTitle>
            <DialogDescription>Ajoutez des médicaments du stock pour valider la vente.</DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
            {/* Recherche & Stock */}
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher dans le stock..."
                  className="pl-8"
                  value={searchStockTerm}
                  onChange={(e) => setSearchStockTerm(e.target.value)}
                />
              </div>
              
              <div className="border rounded-md divide-y max-h-[300px] overflow-y-auto">
                {availableStock.map(stock => (
                  <div key={stock.id} className="p-3 hover:bg-muted/50 transition-colors flex justify-between items-center">
                    <div>
                      <div className="font-bold text-sm text-primary">{stock.nomMarque}</div>
                      <div className="text-xs text-muted-foreground">{stock.forme} - {stock.dosage}</div>
                      <div className="text-[10px] mt-1 text-muted-foreground">Stock: {stock.quantite} • Lot: {stock.numLot}</div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className="text-sm font-medium">{stock.prixVente} DA</span>
                      <Button size="sm" onClick={() => addToCart(stock)}>Ajouter</Button>
                    </div>
                  </div>
                ))}
                {availableStock.length === 0 && (
                  <div className="p-4 text-center text-sm text-muted-foreground">Aucun médicament trouvé en stock.</div>
                )}
              </div>
            </div>

            {/* Panier */}
            <div className="border rounded-xl p-4 bg-muted/20 flex flex-col h-full">
              <h3 className="font-bold mb-4 flex justify-between items-center">
                Panier
                <label className="flex items-center gap-2 text-sm font-normal cursor-pointer">
                  <input type="checkbox" checked={ordonnance} onChange={(e) => setOrdonnance(e.target.checked)} className="rounded border-gray-300" />
                  Sur Ordonnance
                </label>
              </h3>
              
              <div className="flex-1 overflow-y-auto space-y-3">
                {cart.map(c => (
                  <div key={c.stockId} className="flex justify-between items-center bg-background border p-2 rounded-lg text-sm">
                    <div className="flex-1 truncate pr-2">
                      <span className="font-medium">{c.item.nomMarque}</span>
                      <div className="text-muted-foreground text-xs">{c.item.prixVente} DA x {c.quantite}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{c.item.prixVente * c.quantite} DA</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:bg-destructive/10" onClick={() => removeFromCart(c.stockId)}>
                        <Trash2 size={12} />
                      </Button>
                    </div>
                  </div>
                ))}
                {cart.length === 0 && (
                  <div className="text-center text-muted-foreground text-sm mt-10">Panier vide</div>
                )}
              </div>

              <div className="mt-4 pt-4 border-t space-y-4">
                <div className="flex justify-between items-center font-bold text-lg">
                  <span>Total:</span>
                  <span className="text-green-500">{cartTotal.toLocaleString("fr-FR")} DA</span>
                </div>
                <Button className="w-full bg-green-600 hover:bg-green-700" onClick={completeSale} disabled={cart.length === 0}>
                  Valider la vente
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
