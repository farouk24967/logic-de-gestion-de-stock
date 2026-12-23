"use client"

import { useState, useMemo, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ShoppingCart, Plus, Minus, Trash2, CreditCard, Banknote, Smartphone, Search, Tag, Receipt, Printer, Camera, Ban, CheckCircle, HelpCircle, FileText, Image as ImageIcon, Sparkles, Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { lookupBarcode, displayName, contribuerCatalogue } from "@/lib/smartscan"
import { useData, useAuth, Product } from "@/lib/store"
import { CameraScanner } from "@/components/camera-scanner"
import { ScannerInput } from "@/components/scanner"
import { parseScan, findProductByScan, buildProductFromScan, playBeep } from "@/lib/scan"
import { TicketData, ticketToDataUrl, downloadTicketPDF, downloadTicketPNG, parseTicketQR, ticketNumber } from "@/lib/ticket"
import { printInvoice } from "@/lib/invoice"
import { useLang } from "@/lib/i18n"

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

// Appelé uniquement au clic (validation de la vente), jamais pendant le rendu.
const newSaleId = () => Date.now()

type Feedback = {
  /** ok : ajouté · unknown : code absent des produits · blocked : stock insuffisant */
  kind: "ok" | "unknown" | "blocked"
  text: string
  id: number
  /** code-barres inconnu : permet de proposer « Ajouter ce produit » */
  addCode?: string
}

export default function POSPage() {
  const { products, addSale, updateProductStock, customers, settings } = useData()
  const [cart, setCart] = useState<CartItem[]>([])
  const cartRef = useRef<CartItem[]>([])
  const feedbackSeq = useRef(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [search, setSearch] = useState("")
  const [discount, setDiscount] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash")
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | undefined>(undefined)
  const [showReceipt, setShowReceipt] = useState(false)
  const [lastSale, setLastSale] = useState<{
    id: number
    date: string
    items: CartItem[]
    total: number
    discount: number
    paymentMethod: string
    customerName?: string
    pointsEarned: number
  } | null>(null)
  const { user } = useAuth()
  const [ticketUrl, setTicketUrl] = useState("")
  const [ticketBusy, setTicketBusy] = useState<"pdf" | "png" | null>(null)
  const [ticketError, setTicketError] = useState("")

  const ticketData = useMemo<TicketData | null>(() => {
    if (!lastSale) return null
    return {
      id: lastSale.id,
      date: lastSale.date,
      storeName: settings.storeName || "Mon Magasin",
      address: settings.address,
      phone: settings.phone,
      email: settings.email,
      whatsapp: settings.whatsapp,
      logo: settings.logo,
      customerName: lastSale.customerName,
      cashier: user?.username,
      paymentMethod: lastSale.paymentMethod,
      items: lastSale.items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.price })),
      discountPct: lastSale.discount,
      total: lastSale.total,
      pointsEarned: lastSale.pointsEarned,
    }
  }, [lastSale, settings, user])

  // Aperçu : exactement l'image qui sera téléchargée.
  useEffect(() => {
    if (!showReceipt || !ticketData) return
    let cancelled = false
    ticketToDataUrl(ticketData)
      .then((url) => { if (!cancelled) setTicketUrl(url) })
      .catch(() => { if (!cancelled) setTicketError("Impossible de générer l'aperçu du bon.") })
    return () => { cancelled = true }
  }, [showReceipt, ticketData])

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
  )

  useEffect(() => {
    if (!feedback) return
    const t = setTimeout(() => setFeedback(null), feedback.kind === "ok" ? 2500 : 6000)
    return () => clearTimeout(t)
  }, [feedback])

  // Le panier est aussi tenu dans une ref : deux scans rapprochés lisent toujours la quantité à jour.
  const updateCart = (next: CartItem[]) => {
    cartRef.current = next
    setCart(next)
  }

  // Ajout rapide d'un produit inconnu scanné en caisse (Smart Scan : nom retrouvé automatiquement)
  type Quick = { barcode: string; name: string; category: string; price: string; cost: string; stock: string; note: string; busy: boolean }
  const [quick, setQuick] = useState<Quick | null>(null)

  const openQuick = async (code: string) => {
    setFeedback(null)
    setQuick({ barcode: code, name: "", category: "", price: "", cost: "", stock: "1", note: "Recherche du produit…", busy: true })
    const info = await lookupBarcode(code)
    setQuick((q) => (q && q.barcode === code ? {
      ...q, busy: false, name: info ? displayName(info) : "", category: info?.category ?? "",
      note: info ? `Reconnu (${info.source}) : vérifiez le nom, puis indiquez le prix et le stock.` : "Produit non reconnu : saisissez son nom et son prix.",
    } : q))
  }

  const saveQuick = () => {
    if (!quick) return
    const price = Number(quick.price.replace(",", "."))
    const cost = Number(quick.cost.replace(",", ".")) || 0
    const stock = Math.floor(Number(quick.stock))
    if (!quick.name.trim() || !(price > 0) || !(stock >= 0)) {
      setQuick({ ...quick, note: "Le nom, un prix de vente supérieur à 0 et le stock sont obligatoires." })
      return
    }
    const state = useData.getState()
    const base = buildProductFromScan(parseScan(quick.barcode), state.getNextProductId(), state.generateSku(quick.category))
    const product: Product = { ...base, name: quick.name.trim(), category: quick.category || base.category, selling_price: price, cost_price: cost, stock, barcode: quick.barcode }
    state.addProduct(product)
    contribuerCatalogue(product.barcode, product.name, product.category)
    setQuick(null)
    if (stock > 0) addToCart(product, true)
    else notify("ok", `« ${product.name} » ajouté au catalogue (stock 0).`)
  }

  const notify = (kind: Feedback["kind"], text: string, addCode?: string) => {
    setFeedback({ kind, text, id: ++feedbackSeq.current, addCode })
    playBeep(kind === "ok" ? "ok" : "error")
  }

  // Stock réel de chaque produit (source de vérité pour bloquer les ajouts).
  const stockById = useMemo(() => new Map(products.map((p) => [p.id, p.stock])), [products])

  /** Ajoute 1 unité. Refuse (et renvoie false) si le stock est épuisé ou serait dépassé. */
  const addToCart = (product: Product, announce = false): boolean => {
    const fresh = useData.getState().products.find((p) => p.id === product.id) ?? product
    const current = cartRef.current.find((i) => i.id === fresh.id)
    const inCart = current?.quantity ?? 0

    if (fresh.stock <= 0) {
      notify("blocked", `Rupture de stock : « ${fresh.name} ». Ajout interdit.`)
      return false
    }
    if (inCart + 1 > fresh.stock) {
      notify("blocked", `Stock insuffisant pour « ${fresh.name} » : ${fresh.stock} disponible(s), ${inCart} déjà au panier. Ajout interdit.`)
      return false
    }

    updateCart(
      current
        ? cartRef.current.map((i) => (i.id === fresh.id ? { ...i, quantity: i.quantity + 1 } : i))
        : [...cartRef.current, { id: fresh.id, name: fresh.name, price: fresh.selling_price, quantity: 1 }]
    )
    if (announce) notify("ok", `« ${fresh.name} » ajouté (${inCart + 1}/${fresh.stock})`)
    return true
  }

  const handleScan = (code: string) => {
    // QR d'un bon de caisse : on affiche la vente, on n'ajoute rien au panier.
    const bon = parseTicketQR(code)
    if (bon) {
      const sale = useData.getState().sales.find((s) => ticketNumber(s.id) === bon.no)
      if (sale) {
        const qty = sale.items.reduce((n, i) => n + i.quantity, 0)
        const when = new Date(sale.date)
        const day = Number.isNaN(when.getTime()) ? "" : ` du ${when.toLocaleDateString("fr-FR")} à ${when.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`
        notify("ok", `Bon n° ${bon.no}${day} : ${qty} article${qty > 1 ? "s" : ""}, ${fmtDZD(sale.total)}. Aucun produit ajouté.`)
      } else {
        notify("unknown", `Bon n° ${bon.no} (${bon.total}) introuvable sur cette caisse. Aucun produit ajouté.`)
      }
      return
    }
    const scan = parseScan(code)
    if (!scan.raw) return
    const product = findProductByScan(useData.getState().products, scan)
    if (!product) {
      const digits = (scan.barcode || scan.raw).replace(/\D/g, "")
      notify("unknown", `Produit inconnu (${scan.barcode || scan.raw}) : non ajouté au panier.`, digits.length >= 8 && digits.length <= 14 ? digits : undefined)
      return
    }
    addToCart(product, true)
  }

  const updateQty = (id: number, delta: number) => {
    const item = cartRef.current.find((i) => i.id === id)
    if (!item) return
    if (delta > 0) {
      const stock = useData.getState().products.find((p) => p.id === id)?.stock ?? 0
      if (item.quantity + delta > stock) {
        notify("blocked", `Stock maximum atteint pour « ${item.name} » (${stock}). Ajout interdit.`)
        return
      }
    }
    updateCart(cartRef.current.map((i) => (i.id === id ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i)))
  }

  const removeItem = (id: number) => updateCart(cartRef.current.filter((i) => i.id !== id))

  const overStockItems = cart.filter((i) => i.quantity > (stockById.get(i.id) ?? 0))

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0)
  const discountAmount = subtotal * (discount / 100)
  const total = subtotal - discountAmount

  const completeSale = () => {
    if (cart.length === 0) return

    // Dernier contrôle avec le stock du moment (il a pu changer depuis l'ajout au panier).
    const stockNow = useData.getState().products
    const problem = cart.find((i) => i.quantity > (stockNow.find((p) => p.id === i.id)?.stock ?? 0))
    if (problem) {
      notify("blocked", `Stock insuffisant pour « ${problem.name} ». Vente bloquée : corrigez le panier.`)
      return
    }

    const sale = {
      id: newSaleId(),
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

    const soldCustomer = selectedCustomerId ? customers.find((c) => c.id === selectedCustomerId) : undefined
    setTicketUrl("")
    setTicketError("")
    setLastSale({
      id: sale.id,
      date: sale.date,
      items: [...cart],
      total,
      discount,
      paymentMethod,
      customerName: soldCustomer?.name,
      pointsEarned: soldCustomer ? Math.floor(total / 100) : 0,
    })
    setShowReceipt(true)
    updateCart([])
    setDiscount(0)
    setSelectedCustomerId(undefined)
  }

  const closeReceipt = () => {
    setShowReceipt(false)
    setTicketUrl("")
    setTicketError("")
  }

  const downloadTicket = async (kind: "pdf" | "png") => {
    if (!ticketData || ticketBusy) return
    setTicketBusy(kind)
    setTicketError("")
    try {
      if (kind === "pdf") await downloadTicketPDF(ticketData)
      else await downloadTicketPNG(ticketData)
    } catch {
      setTicketError("Le téléchargement a échoué. Réessayez.")
    } finally {
      setTicketBusy(null)
    }
  }

  // Impression : on imprime l'image du bon (aucun texte n'est injecté dans du HTML).
  const printReceipt = () => {
    if (!ticketUrl) return
    const w = window.open("", "_blank")
    if (!w) {
      setTicketError("Autorisez les fenêtres pop-up pour imprimer.")
      return
    }
    w.document.write(
      `<!DOCTYPE html><html><head><title>Bon de caisse</title><style>@page{size:80mm auto;margin:0}html,body{margin:0}img{display:block;width:80mm;max-width:100%}</style></head><body><img src="${ticketUrl}" onload="window.print()"></body></html>`
    )
    w.document.close()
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
          {lowStockProducts.length > 0 && (
            <span className="text-xs bg-amber-500/10 text-amber-500 px-3 py-1 rounded-full">
              {lowStockProducts.length} produit(s) en stock faible
            </span>
          )}
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Rechercher par nom ou SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-xl border bg-card/50 backdrop-blur focus:outline-none focus:ring-2 focus:ring-primary text-sm"
          />
        </div>

        <div className="flex gap-2">
          <div className="flex-1">
            <ScannerInput onScan={handleScan} placeholder="Scanner un code-barres / QR (douchette ou saisie + Entrée)..." />
          </div>
          <Button variant={cameraOn ? "default" : "outline"} onClick={() => setCameraOn((v) => !v)} className="gap-2 h-10 rounded-xl">
            <Camera className="h-4 w-4" />{cameraOn ? "Fermer" : "Caméra"}
          </Button>
        </div>

        {cameraOn && <CameraScanner continuous onScan={handleScan} onClose={() => setCameraOn(false)} className="w-full max-w-md" />}

        {feedback && (
          <div
            role="alert"
            onClick={() => setFeedback(null)}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium cursor-pointer ${
              feedback.kind === "ok"
                ? "border-green-500/50 bg-green-500/10 text-green-600"
                : feedback.kind === "unknown"
                ? "border-amber-500/50 bg-amber-500/10 text-amber-600"
                : "border-red-500/60 bg-red-500/10 text-red-600"
            }`}
          >
            {feedback.kind === "ok" && <CheckCircle className="h-5 w-5 shrink-0" />}
            {feedback.kind === "unknown" && <HelpCircle className="h-5 w-5 shrink-0" />}
            {feedback.kind === "blocked" && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-red-600 px-2 py-1 text-xs font-bold text-white">
                <Ban className="h-3.5 w-3.5" />INTERDIT
              </span>
            )}
            <span>{feedback.text}</span>
            {feedback.kind === "unknown" && feedback.addCode && (
              <button type="button" className="ml-auto shrink-0 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
                onClick={(e) => { e.stopPropagation(); openQuick(feedback.addCode!) }}>
                Ajouter ce produit
              </button>
            )}
          </div>
        )}

        <Dialog open={!!quick} onOpenChange={(o) => { if (!o) setQuick(null) }}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><Sparkles size={18} />Ajouter ce produit</DialogTitle></DialogHeader>
            {quick && (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">Code-barres : {quick.barcode}</p>
                <p className="text-sm flex items-center gap-2">{quick.busy && <Loader2 className="animate-spin" size={16} />}{quick.note}</p>
                <Input placeholder="Nom du produit" value={quick.name} onChange={(e) => setQuick({ ...quick, name: e.target.value })} disabled={quick.busy} />
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1 text-xs">Prix de vente (DA)
                    <Input inputMode="decimal" value={quick.price} onChange={(e) => setQuick({ ...quick, price: e.target.value })} /></label>
                  <label className="space-y-1 text-xs">Prix d&apos;achat (DA)
                    <Input inputMode="decimal" value={quick.cost} onChange={(e) => setQuick({ ...quick, cost: e.target.value })} /></label>
                  <label className="space-y-1 text-xs">Stock
                    <Input inputMode="numeric" value={quick.stock} onChange={(e) => setQuick({ ...quick, stock: e.target.value })} /></label>
                </div>
                <Button className="w-full" onClick={saveQuick} disabled={quick.busy}>Enregistrer et ajouter au panier</Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {products.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <p className="text-sm">Aucun produit disponible. Ajoutez des produits d&apos;abord.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 overflow-y-auto pb-2">
            {filtered.map((product) => {
              const outOfStock = product.stock <= 0
              const atMax = !outOfStock && (cart.find((i) => i.id === product.id)?.quantity ?? 0) >= product.stock
              return (
                <button
                  key={product.id}
                  onClick={() => !outOfStock && addToCart(product)}
                  disabled={outOfStock}
                  className={`text-left p-4 rounded-xl border bg-card/50 transition-all group active:scale-95 ${
                    atMax ? "border-red-500/60 bg-red-500/5 cursor-not-allowed" : "hover:bg-primary/5 hover:border-primary/40"
                  } ${outOfStock ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  <div className="h-16 w-full rounded-lg bg-muted/50 flex items-center justify-center mb-3">
                    <Tag className="h-7 w-7 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <p className="font-semibold text-sm leading-tight">{product.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{product.sku}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-primary font-bold text-sm">{fmtDZD(product.selling_price)}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                      atMax
                        ? "bg-red-600 text-white font-bold"
                        : outOfStock
                        ? "bg-red-500/10 text-red-500"
                        : product.stock <= product.min_stock
                        ? "bg-amber-500/10 text-amber-500"
                        : "bg-primary/10 text-primary"
                    }`}>
                      {atMax && <Ban className="h-3 w-3" />}
                      {atMax ? "Stock max" : outOfStock ? "Rupture" : `${product.stock} en stock`}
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
                {cart.map((item) => {
                  const max = stockById.get(item.id) ?? 0
                  const atMax = item.quantity >= max
                  const over = item.quantity > max
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center gap-2 p-2.5 rounded-lg transition-colors ${
                        over ? "bg-red-500/10 ring-1 ring-red-500/50" : "bg-muted/30 hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{fmtDZD(item.price)} l&apos;unité</p>
                        {atMax && (
                          <p className="text-xs font-semibold text-red-500">
                            {over ? `Dépasse le stock (${max})` : `Stock max atteint (${max})`}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateQty(item.id, -1)}
                          className="h-6 w-6 rounded flex items-center justify-center bg-muted hover:bg-primary/20 transition-colors"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                        {atMax ? (
                          <button
                            onClick={() => updateQty(item.id, 1)}
                            aria-label="Stock maximum atteint, ajout interdit"
                            title="Stock maximum atteint : ajout interdit"
                            className="h-6 w-6 rounded flex items-center justify-center bg-red-600 text-white cursor-not-allowed"
                          >
                            <Ban className="h-3 w-3" />
                          </button>
                        ) : (
                          <button
                            onClick={() => updateQty(item.id, 1)}
                            className="h-6 w-6 rounded flex items-center justify-center bg-muted hover:bg-primary/20 transition-colors"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        )}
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
                  )
                })}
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
              disabled={cart.length === 0 || overStockItems.length > 0}
              className={`w-full h-12 text-base font-bold text-white border-0 rounded-xl shadow-lg disabled:cursor-not-allowed ${
                overStockItems.length > 0
                  ? "bg-red-600 shadow-red-500/20 disabled:opacity-100"
                  : "bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 shadow-green-500/20 disabled:opacity-40"
              }`}
            >
              {overStockItems.length > 0 ? (
                <><Ban className="h-5 w-5 mr-2" />Stock insuffisant : corrigez le panier</>
              ) : (
                <><Receipt className="h-5 w-5 mr-2" />Finaliser la Vente</>
              )}
            </Button>
          </div>
        </Card>
      </div>

      {showReceipt && lastSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <Card className="flex max-h-[92vh] w-full max-w-sm flex-col overflow-hidden bg-card shadow-2xl">
            <div className="flex-1 overflow-y-auto bg-muted/40 p-3">
              {ticketUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={ticketUrl} alt="Aperçu du bon de caisse" className="mx-auto w-full max-w-[320px] rounded-lg shadow-md" />
              ) : ticketError ? (
                <p className="py-16 text-center text-sm text-red-500">{ticketError}</p>
              ) : (
                <div className="flex h-60 items-center justify-center text-sm text-muted-foreground">Création du bon…</div>
              )}
            </div>
            {ticketError && ticketUrl && <p className="px-3 pt-2 text-xs text-red-500">{ticketError}</p>}
            <div className="grid grid-cols-2 gap-2 border-t p-3">
              <Button onClick={() => downloadTicket("pdf")} disabled={!ticketUrl || !!ticketBusy} className="gap-1">
                <FileText size={16} /> {ticketBusy === "pdf" ? "Création…" : "Télécharger PDF"}
              </Button>
              <Button variant="outline" onClick={() => downloadTicket("png")} disabled={!ticketUrl || !!ticketBusy} className="gap-1">
                <ImageIcon size={16} /> {ticketBusy === "png" ? "Création…" : "Télécharger PNG"}
              </Button>
              <Button variant="outline" onClick={printReceipt} disabled={!ticketUrl} className="gap-1">
                <Printer size={16} /> Imprimer
              </Button>
              <Button variant="outline" className="gap-1" onClick={() => {
                const d = new Date()
                const p = (n: number) => String(n).padStart(2, "0")
                printInvoice({
                  numero: `F-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`,
                  date: d, total: lastSale.total, paymentMethod: lastSale.paymentMethod,
                  items: lastSale.items.map((i) => ({ name: i.name, price: i.price, quantity: i.quantity })),
                }, settings, useLang.getState().lang === "ar")
              }}>
                <Receipt size={16} /> Facture A4
              </Button>
              <Button variant="secondary" onClick={closeReceipt}>
                Fermer
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
