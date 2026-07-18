"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { useData, Product } from "@/lib/store"
import { ScannerInput, ScannerWebcam, useScanner } from "@/components/scanner"
import { Barcode, Package, Camera, ShoppingCart, AlertTriangle, CheckCircle, Plus, X, Scan, QrCode } from "lucide-react"
import { QRCode } from "@/components/qr-code"

export default function ScanPage() {
  const { products, categories, addProduct } = useData()
  const [barcode, setBarcode] = useState("")
  const [product, setProduct] = useState<Product | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [showWebcam, setShowWebcam] = useState(false)
  const { startListening } = useScanner()

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newProduct, setNewProduct] = useState({
    name: "",
    price: "",
    category: "",
    stock: "",
  })

  const handleScan = useCallback((code: string) => {
    setBarcode(code)
    const found = products.find(
      (p) => p.barcode === code || p.sku === code
    )
    if (found) {
      setProduct(found)
      setNotFound(false)
    } else {
      setProduct(null)
      setNotFound(true)
    }
  }, [products])

  useEffect(() => {
    const cleanup = startListening(handleScan)
    return cleanup
  }, [startListening, handleScan])

  const handleCreateProduct = () => {
    if (!newProduct.name.trim()) return
    const id = Date.now() + Math.floor(Math.random() * 10000)
    const p: Product = {
      id,
      name: newProduct.name,
      sku: `SCAN-${id}`.slice(-10),
      barcode: barcode,
      category: newProduct.category,
      cost_price: 0,
      selling_price: parseFloat(newProduct.price) || 0,
      stock: parseInt(newProduct.stock) || 0,
      min_stock: 5,
      image: "",
      images: [],
      notes: "",
      tags: [],
      status: "active",
    }
    addProduct(p)
    setProduct(p)
    setNotFound(false)
    setShowCreateForm(false)
    setNewProduct({ name: "", price: "", category: "", stock: "" })
  }

  const handleClear = () => {
    setBarcode("")
    setProduct(null)
    setNotFound(false)
  }

  const handleWebcamScan = (code: string) => {
    setShowWebcam(false)
    handleScan(code)
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Barcode className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Scan Code-Barres</h2>
            <p className="text-sm text-muted-foreground">
              Scannez un code-barres pour voir ou ajouter un produit.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowWebcam(true)}
          className="gap-2"
        >
          <Camera className="h-4 w-4" />
          Caméra
        </Button>
      </div>

      <div className="flex gap-2">
        <div className="flex-1">
          <ScannerInput onScan={handleScan} placeholder="Scannez ou tapez un code-barres..." />
        </div>
      </div>

      {showWebcam && (
        <Card className="border-primary/30">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">Scan par caméra</span>
              </div>
              <button
                onClick={() => setShowWebcam(false)}
                className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ScannerWebcam onScan={handleWebcamScan} onClose={() => setShowWebcam(false)} />
          </CardContent>
        </Card>
      )}

      {notFound && (
        <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-900/10">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium">Produit non trouvé</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Aucun produit avec le code <strong>{barcode}</strong>
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateForm(true)}
                  className="mt-3 gap-1"
                >
                  <Plus size={14} /> Créer ce produit
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {product && (
        <Card className="border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-900/10">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                {product.image ? (
                  <img src={product.image} alt={product.name} className="h-full w-full object-cover rounded-xl" />
                ) : (
                  <Package className="h-8 w-8 text-primary" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <h3 className="text-lg font-bold">{product.name}</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  SKU: {product.sku} • Catégorie: {product.category}
                </p>
                <div className="grid grid-cols-3 gap-4 mt-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Prix vente</p>
                    <p className="text-lg font-bold text-primary">
                      {product.selling_price.toLocaleString()} DA
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Prix revient</p>
                    <p className="text-lg font-bold">
                      {product.cost_price.toLocaleString()} DA
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Stock</p>
                    <p
                      className={`text-lg font-bold ${
                        product.stock <= product.min_stock
                          ? "text-amber-500"
                          : product.stock <= 0
                          ? "text-red-500"
                          : "text-green-500"
                      }`}
                    >
                      {product.stock}
                    </p>
                  </div>
                </div>
                {product.barcode && (
                  <div className="flex items-center gap-3 mt-3 p-2 rounded-lg bg-muted/30">
                    <QRCode data={product.barcode} size={48} />
                    <div className="text-xs text-muted-foreground">
                      <p className="font-medium">QR Code</p>
                      <p className="font-mono">{product.barcode}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2 mt-4 pt-4 border-t">
              <Link href="/products">
                <Button variant="outline" size="sm" className="gap-1">
                  <Package size={14} /> Gérer les produits
                </Button>
              </Link>
              <Link href="/pos">
                <Button variant="outline" size="sm" className="gap-1">
                  <ShoppingCart size={14} /> Vendre
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {!barcode && !product && !notFound && (
        <Card className="bg-muted/30">
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <Barcode className="h-16 w-16 text-muted-foreground/40" />
            <p className="text-muted-foreground">
              Branchez votre scanneur USB et scannez un code-barres.
              <br />
              Vous pouvez aussi utiliser la caméra ou taper le code manuellement.
            </p>
          </CardContent>
        </Card>
      )}

      <Dialog open={showCreateForm} onOpenChange={setShowCreateForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nouveau produit</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Code scanné</p>
              <p className="text-sm font-mono font-bold">{barcode}</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Nom du produit *</label>
              <Input
                value={newProduct.name}
                onChange={(e) =>
                  setNewProduct({ ...newProduct, name: e.target.value })
                }
                placeholder="Ex: Coca-Cola 33cl"
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Prix vente (DA)</label>
                <Input
                  type="number"
                  min={0}
                  value={newProduct.price}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, price: e.target.value })
                  }
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Stock initial</label>
                <Input
                  type="number"
                  min={0}
                  value={newProduct.stock}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, stock: e.target.value })
                  }
                  placeholder="0"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Catégorie</label>
              <select
                value={newProduct.category}
                onChange={(e) =>
                  setNewProduct({ ...newProduct, category: e.target.value })
                }
                className="w-full h-9 px-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Sélectionner</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCreateForm(false)}
            >
              Annuler
            </Button>
            <Button
              onClick={handleCreateProduct}
              disabled={!newProduct.name.trim()}
            >
              <Plus size={14} className="mr-1" /> Créer le produit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
