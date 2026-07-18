"use client"

import { useState, useMemo, useRef, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ShoppingCart, Plus, Minus, Trash2, CreditCard, Banknote, Smartphone, Search, Tag, Receipt, Camera, X, Scan, AlertTriangle } from "lucide-react"
import { useData, Product } from "@/lib/store"
import { ScannerInput, ScannerWebcam, useScanner } from "@/components/scanner"

function fmtDZD(n: number) {
  return n.toLocaleString("fr-DZ", { style: "currency", currency: "DZD", minimumFractionDigits: 2 })
}

type CartItem = {
  id: number
  name: string
  price: number
  quantity: number
}

type PaymentMethod = "cash" | "card" | "mobile"

export default function POSPage() {
  const { products, addSale, updateProductStock, customers } = useData()
  const [cart, setCart] = useState<CartItem[]>([])
  const [search, setSearch] = useState("")
  const [discount, setDiscount] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash")
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | undefined>(undefined)
  const [showReceipt, setShowReceipt] = useState(false)
  const [lastSale, setLastSale] = useState<{
    items: CartItem[]
    total: number
    discount: number
    paymentMethod: string
  } | null>(null)
  const [showWebcam, setShowWebcam] = useState(false)
  const [scanError, setScanError] = useState("")
  const { startListening } = useScanner()

  const handleScan = useCallback((code: string) => {
    const found = products.find((p) => p.barcode === code || p.sku === code)
    if (found) {
      setScanError("")
      addToCart(found)
    } else {
      setScanError(`Produit non enregistré (code: ${code})`)
    }
  }, [products])

  useEffect(() => {
    const cleanup = startListening(handleScan)
    return cleanup
  }, [startListening, handleScan])

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
  )

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id)
      if (existing) {
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        )
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: product.selling_price,
          quantity: 1,
        },
      ]
    })
  }

  const updateQty = (id: number, delta: number) => {
    setCart((prev) =>
      prev.map((i) =>
        i.id === id ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i
      )
    )
  }

  const removeItem = (id: number) => setCart((prev) => prev.filter((i) => i.id !== id))

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0)
  const discountAmount = subtotal * (discount / 100)
  const total = subtotal - discountAmount

  const completeSale = () => {
    if (cart.length === 0) return

    const sale = {
      id: Date.now(),
      items: cart.map((i) => ({
        productId: i.id,
        name: i.name,
        price: i.price,
        quantity: i.quantity,
      })),
      total,
      discount,
      paymentMethod,
      date: new Date().toISOString(),
      customerId: selectedCustomerId,
    }

    addSale(sale)

    cart.forEach((item) => {
      updateProductStock(item.id, -item.quantity)
    })

    if (selectedCustomerId) {
      const customer = customers.find((c) => c.id === selectedCustomerId)
      if (customer) {
        const { updateCustomer } = useData.getState()
        updateCustomer({
          ...customer,
          orders: customer.orders + 1,
          spent: customer.spent + total,
          points: customer.points + Math.floor(total / 100),
          lastPurchase: new Date().toISOString().split("T")[0],
        })
      }
    }

    setLastSale({ items: [...cart], total, discount, paymentMethod })
    setShowReceipt(true)
    setCart([])
    setDiscount(0)
    setSelectedCustomerId(undefined)
  }

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= p.min_stock),
    [products]
  )

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-auto lg:h-[calc(100vh-7rem)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex-1 flex flex-col gap-4 min-w-0">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Point de Vente</h2>
            <p className="text-muted-foreground text-sm mt-0.5">
              Sélectionnez des produits pour les ajouter au panier
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowWebcam(true)}
              className="gap-1"
            >
              <Camera className="h-4 w-4" />
              Scan
            </Button>
            {lowStockProducts.length > 0 && (
              <span className="text-xs bg-amber-500/10 text-amber-500 px-3 py-1 rounded-full">
                {lowStockProducts.length} produit(s) en stock faible
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher par nom ou SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 pl-10 pr-4 rounded-xl border bg-card/50 backdrop-blur focus:outline-none focus:ring-2 focus:ring-primary text-sm"
            />
          </div>
          <div className="w-64">
            <ScannerInput onScan={handleScan} placeholder="Scan code-barres..." />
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
              <ScannerWebcam onScan={(code) => { setShowWebcam(false); handleScan(code) }} onClose={() => setShowWebcam(false)} />
            </CardContent>
          </Card>
        )}

        {scanError && (
          <Card className="border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-900/10">
            <CardContent className="flex items-center gap-3 p-3">
              <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0" />
              <p className="text-sm font-medium text-red-600 dark:text-red-400">{scanError}</p>
              <button onClick={() => setScanError("")} className="ml-auto h-5 w-5 rounded flex items-center justify-center text-red-400 hover:text-red-600">
                <X className="h-3.5 w-3.5" />
              </button>
            </CardContent>
          </Card>
        )}

        {products.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <p className="text-sm">Aucun produit disponible. Ajoutez des produits d&apos;abord.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 overflow-y-auto pb-2">
            {filtered.map((product) => {
              const outOfStock = product.stock <= 0
              return (
                <button
                  key={product.id}
                  onClick={() => !outOfStock && addToCart(product)}
                  disabled={outOfStock}
                  className={`text-left p-4 rounded-xl border bg-card/50 hover:bg-primary/5 hover:border-primary/40 transition-all group active:scale-95 ${
                    outOfStock ? "opacity-40 cursor-not-allowed" : ""
                  }`}
                >
                  <div className="h-16 w-full rounded-lg bg-muted/50 flex items-center justify-center mb-3">
                    <Tag className="h-7 w-7 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <p className="font-semibold text-sm leading-tight">{product.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{product.sku}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-primary font-bold text-sm">{fmtDZD(product.selling_price)}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      outOfStock
                        ? "bg-red-500/10 text-red-500"
                        : product.stock <= product.min_stock
                        ? "bg-amber-500/10 text-amber-500"
                        : "bg-primary/10 text-primary"
                    }`}>
                      {outOfStock ? "Rupture" : `${product.stock} en stock`}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="w-full lg:w-96 flex flex-col gap-3 shrink-0 h-[600px] lg:h-auto">
        <Card className="flex-1 flex flex-col bg-card/70 backdrop-blur border-border/50 shadow-xl overflow-hidden">
          <CardHeader className="pb-3 border-b border-border/50">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShoppingCart className="h-5 w-5 text-primary" />
              Panier
              {cart.length > 0 && (
                <span className="ml-auto bg-primary text-primary-foreground text-xs font-bold px-2 py-0.5 rounded-full">
                  {cart.reduce((s, i) => s + i.quantity, 0)}
                </span>
              )}
            </CardTitle>
          </CardHeader>

          <CardContent className="flex-1 overflow-y-auto p-3">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-3 py-8">
                <ShoppingCart className="h-12 w-12 opacity-20" />
                <p className="text-sm">Panier vide</p>
                <p className="text-xs opacity-70">Cliquez sur un produit pour l&apos;ajouter</p>
              </div>
            ) : (
              <div className="space-y-2">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{fmtDZD(item.price)} l&apos;unité</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateQty(item.id, -1)}
                        className="h-6 w-6 rounded flex items-center justify-center bg-muted hover:bg-primary/20 transition-colors"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                      <button
                        onClick={() => updateQty(item.id, 1)}
                        className="h-6 w-6 rounded flex items-center justify-center bg-muted hover:bg-primary/20 transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-sm font-bold w-20 text-right">
                      {fmtDZD(item.price * item.quantity)}
                    </span>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>

          <div className="p-4 border-t border-border/50 space-y-3 bg-muted/20">
            {customers.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground shrink-0">Client</span>
                <select
                  value={selectedCustomerId || ""}
                  onChange={(e) => setSelectedCustomerId(e.target.value ? +e.target.value : undefined)}
                  className="flex-1 h-7 px-2 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="">Aucun</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Sous-total</span>
              <span className="font-medium">{fmtDZD(subtotal)}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground shrink-0">Réduction %</span>
              <input
                type="number"
                min={0}
                max={100}
                value={discount}
                onChange={(e) => setDiscount(Math.min(100, Math.max(0, +e.target.value)))}
                className="flex-1 h-7 px-2 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {discountAmount > 0 && (
                <span className="text-sm text-green-500 font-medium">-{fmtDZD(discountAmount)}</span>
              )}
            </div>

            <div className="flex justify-between font-bold text-lg border-t border-border/50 pt-2">
              <span>Total</span>
              <span className="text-primary">{fmtDZD(total)}</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { key: "cash", icon: <Banknote className="h-4 w-4" />, label: "Espèces" },
                  { key: "card", icon: <CreditCard className="h-4 w-4" />, label: "Carte" },
                  { key: "mobile", icon: <Smartphone className="h-4 w-4" />, label: "Mobile" },
                ] as { key: PaymentMethod; icon: React.ReactNode; label: string }[]
              ).map((m) => (
                <button
                  key={m.key}
                  onClick={() => setPaymentMethod(m.key)}
                  className={`flex flex-col items-center gap-1 p-2 rounded-lg text-xs font-medium transition-all ${
                    paymentMethod === m.key
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  {m.icon}
                  {m.label}
                </button>
              ))}
            </div>

            <Button
              onClick={completeSale}
              disabled={cart.length === 0}
              className="w-full h-12 text-base font-bold bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white border-0 rounded-xl shadow-lg shadow-green-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Receipt className="h-5 w-5 mr-2" />
              Finaliser la Vente
            </Button>
          </div>
        </Card>
      </div>

      {showReceipt && lastSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <Card className="w-96 bg-card shadow-2xl">
            <CardHeader className="text-center border-b">
              <CardTitle className="text-lg">Reçu de Vente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 py-4">
              <div className="text-center text-sm text-muted-foreground">
                {new Date().toLocaleDateString("fr-FR")} -{" "}
                {new Date().toLocaleTimeString("fr-FR")}
              </div>
              <div className="border-t pt-3 space-y-2">
                {lastSale.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span>
                      {item.name} x{item.quantity}
                    </span>
                    <span className="font-medium">{fmtDZD(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>
              {lastSale.discount > 0 && (
                <div className="flex justify-between text-sm text-green-500">
                  <span>Réduction ({lastSale.discount}%)</span>
                  <span>-{fmtDZD(lastSale.total * lastSale.discount / (100 - lastSale.discount) || 0)}</span>
                </div>
              )}
              <div className="border-t pt-2 flex justify-between font-bold text-lg">
                <span>Total</span>
                <span className="text-primary">{fmtDZD(lastSale.total)}</span>
              </div>
              <div className="text-xs text-center text-muted-foreground">
                Paiement par{" "}
                {lastSale.paymentMethod === "cash"
                  ? "Espèces"
                  : lastSale.paymentMethod === "card"
                  ? "Carte"
                  : "Mobile"}
              </div>
            </CardContent>
            <div className="p-4 border-t">
              <Button onClick={() => setShowReceipt(false)} className="w-full">
                Fermer
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
