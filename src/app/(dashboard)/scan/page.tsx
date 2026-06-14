"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useData } from "@/lib/store"
import { Barcode, Package, Search, ArrowLeft, ShoppingCart, AlertTriangle, CheckCircle } from "lucide-react"

export default function ScanPage() {
  const { products } = useData()
  const inputRef = useRef<HTMLInputElement>(null)
  const [barcode, setBarcode] = useState("")
  const [product, setProduct] = useState<typeof products[0] | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [lastScan, setLastScan] = useState(0)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleChange = (val: string) => {
    setBarcode(val)
    if (val.length < 3) {
      setProduct(null)
      setNotFound(false)
      return
    }
    const found = products.find((p) => p.barcode === val || p.sku === val)
    if (found) {
      setProduct(found)
      setNotFound(false)
    } else {
      setProduct(null)
      setNotFound(true)
    }
  }

  const handleClear = () => {
    setBarcode("")
    setProduct(null)
    setNotFound(false)
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Barcode className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Scan Code-Barres</h2>
          <p className="text-sm text-muted-foreground">Scannez ou saisissez un code-barres pour voir le produit.</p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={barcode}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="Scannez ou tapez un code-barres..."
          className="w-full h-14 pl-12 pr-4 text-lg rounded-xl border bg-background/50 focus:outline-none focus:ring-2 focus:ring-primary/50"
          autoFocus
        />
        {barcode && (
          <button onClick={handleClear}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground hover:text-foreground">
            Effacer
          </button>
        )}
      </div>

      {notFound && (
        <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-900/10">
          <CardContent className="flex items-center gap-3 p-4">
            <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
            <p className="text-sm">Aucun produit trouvé avec ce code-barres.</p>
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
                <p className="text-sm text-muted-foreground">SKU: {product.sku} • Catégorie: {product.category}</p>
                <div className="grid grid-cols-3 gap-4 mt-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Prix vente</p>
                    <p className="text-lg font-bold text-primary">{product.selling_price.toLocaleString()} DA</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Prix revient</p>
                    <p className="text-lg font-bold">{product.cost_price.toLocaleString()} DA</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Stock</p>
                    <p className={`text-lg font-bold ${product.stock <= product.min_stock ? "text-amber-500" : product.stock <= 0 ? "text-red-500" : "text-green-500"}`}>
                      {product.stock}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-4 pt-4 border-t">
              <Link href={`/products`}>
                <Button variant="outline" size="sm" className="gap-1">
                  <Package size={14} /> Voir le produit
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {!barcode && !product && (
        <Card className="bg-muted/30">
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <Barcode className="h-16 w-16 text-muted-foreground/40" />
            <p className="text-muted-foreground">
              Branchez votre scanneur USB et scannez un code-barres.<br />
              Les résultats s'afficheront automatiquement.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
