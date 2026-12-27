"use client"

import { formatMoney } from "@/lib/money"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useData, Product } from "@/lib/store"
import { generateProductQRDataUrl } from "@/lib/utils"
import { CameraScanner } from "@/components/camera-scanner"
import { compressImage } from "@/lib/image"
import { KindFields } from "@/components/kind-fields"
import { kindDef, kindSummary } from "@/lib/product-kinds"
import { allowedKinds } from "@/lib/kind-access"
import { lookupBarcode, decodeBarcodeFromPhoto, displayName, contribuerCatalogue } from "@/lib/smartscan"
import { parseScan, findProductByScan, buildProductFromScan, playBeep } from "@/lib/scan"
import { Plus, Search, Edit3, Trash2, Package, Image, Copy, Upload, Download, X, Camera, QrCode, Printer, Download as DownloadIcon, Sparkles, Loader2 } from "lucide-react"

function fmtDZD(n: number) {
  return formatMoney(n, 2)
}

function emptyProduct(id: number): Product {
  return { id, name: "", sku: "", barcode: "", category: "", cost_price: 0, selling_price: 0, stock: 0, min_stock: 5, image: "", images: [], notes: "", tags: [], status: "active" }
}

export default function ProductsPage() {
  const { settings, products, categories, addProduct, updateProduct, deleteProduct, generateSku, generateBarcode } = useData()
  const [search, setSearch] = useState("")
  const [editing, setEditing] = useState<Product | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [tab, setTab] = useState<"general" | "images" | "advanced">("general")
  const [imageUrl, setImageUrl] = useState("")
  const [tagInput, setTagInput] = useState("")
  const [filterCategory, setFilterCategory] = useState("")
  const [filterKind, setFilterKind] = useState("")
  const [filterStatus, setFilterStatus] = useState("")
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [bulkDialog, setBulkDialog] = useState(false)
  const [bulkField, setBulkField] = useState("")
  const [bulkValue, setBulkValue] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [qrProduct, setQrProduct] = useState<Product | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState("")
  const [qrLoading, setQrLoading] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [scanNote, setScanNote] = useState("")
  const [smartOpen, setSmartOpen] = useState(false)
  const [smartMode, setSmartMode] = useState<"choice" | "camera">("choice")
  const [smartBusy, setSmartBusy] = useState("")
  const photoRef = useRef<HTMLInputElement>(null)

  const openQr = async (product: Product) => {
    setQrProduct(product)
    setQrLoading(true)
    const url = await generateProductQRDataUrl(product, 300)
    setQrDataUrl(url)
    setQrLoading(false)
  }

  const printQr = () => {
    const w = window.open("", "_blank")
    if (!w) return
    w.document.write(`<!DOCTYPE html><html><head><title>QR - ${qrProduct?.name}</title>
      <style>
        @page { margin: 0; }
        body { display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; font-family: sans-serif; }
        .qr-wrap { text-align: center; padding: 20px; }
        .qr-wrap img { width: 280px; height: 280px; image-rendering: pixelated; }
        .qr-wrap h3 { margin: 12px 0 4px; font-size: 16px; }
        .qr-wrap p { margin: 0; font-size: 12px; color: #666; }
      </style></head><body>
      <div class="qr-wrap">
        <img src="${qrDataUrl}" alt="QR Code" />
        <h3>${qrProduct?.name || ""}</h3>
        <p>${qrProduct?.sku || ""}${qrProduct?.barcode ? " · " + qrProduct.barcode : ""}</p>
      </div>
      <script>window.onload=()=>{window.print()}<\/script>
    </body></html>`)
    w.document.close()
  }

  const downloadQr = () => {
    const a = document.createElement("a")
    a.href = qrDataUrl
    a.download = `QR_${qrProduct?.name.replace(/\s+/g, "_") || "produit"}.png`
    a.click()
  }

  const filtered = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode.toLowerCase().includes(search.toLowerCase())
    const matchesCategory = !filterCategory || p.category === filterCategory
    const matchesStatus = !filterStatus || p.status === filterStatus
    const matchesKind = !filterKind || (p.kind || "general") === filterKind
    return matchesSearch && matchesCategory && matchesStatus && matchesKind
  })

  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= p.min_stock)
  const outOfStock = products.filter((p) => p.stock <= 0)

  const openAdd = () => {
    const id = useData.getState().getNextProductId()
    const newP = emptyProduct(id)
    setEditing(newP)
    setScanNote("")
    setTab("general")
    setDialogOpen(true)
  }

  const openEdit = (p: Product, note = "") => {
    setEditing({ ...p, tags: [...p.tags], images: [...p.images] })
    setScanNote(note)
    setTab("general")
    setDialogOpen(true)
  }

  // Scan caméra : le produit est ajouté tout de suite s'il n'existe pas, puis on ouvre l'édition.
  const handleScan = (code: string) => {
    const scan = parseScan(code)
    if (!scan.raw) return
    const state = useData.getState()
    setScanOpen(false)
    playBeep("ok")

    const existing = findProductByScan(state.products, scan)
    if (existing) {
      openEdit(existing, `Produit déjà enregistré : « ${existing.name} ». Vous pouvez le modifier.`)
      return
    }

    const created = buildProductFromScan(scan, state.getNextProductId(), state.generateSku(""))
    state.addProduct(created)
    openEdit(created, "Nouveau produit ajouté automatiquement. Complétez le nom, le prix et le stock, puis enregistrez.")
  }

  // Smart Scan : reconnaît le produit (code-barres) et préremplit la fiche ; le commerçant vérifie et valide.
  const smartFinish = async (code: string, photo?: File) => {
    const state = useData.getState()
    const scan = parseScan(code)
    const existing = scan.raw ? findProductByScan(state.products, scan) : undefined
    if (existing) {
      setSmartOpen(false)
      openEdit(existing, `Produit déjà enregistré : « ${existing.name} ».`)
      return
    }
    setSmartBusy("Recherche du produit…")
    const info = scan.barcode && !scan.extra ? await lookupBarcode(scan.barcode) : null
    const base = buildProductFromScan(scan, state.getNextProductId(), state.generateSku(info?.category || ""))
    let image = info?.image || ""
    if (!image && photo) {
      try { image = await compressImage(photo) } catch { /* photo illisible : on continue sans image */ }
    }
    const filled: Product = info
      ? { ...base, kind: info.source.includes("Food") ? "aliment" as const : undefined, name: displayName(info), category: info.category || base.category, image, images: image ? [image] : [], barcode: info.barcode, notes: info.brand ? `Marque : ${info.brand}` : "" }
      : { ...base, image, images: image ? [image] : [] }
    setSmartBusy("")
    setSmartOpen(false)
    playBeep("ok")
    openEdit(
      filled,
      info
        ? `Reconnu via ${info.source} : vérifiez le nom et la catégorie, puis indiquez le prix et le stock.`
        : "Produit non reconnu automatiquement : complétez la fiche, puis enregistrez."
    )
  }

  const openBlank = (image: string, note: string) => {
    const state = useData.getState()
    setSmartBusy("")
    setSmartOpen(false)
    openEdit({ ...emptyProduct(state.getNextProductId()), sku: state.generateSku(""), image, images: image ? [image] : [] }, note)
  }

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setSmartBusy("Analyse de la photo…")
    let image = ""
    try {
      const code = await decodeBarcodeFromPhoto(file)
      if (code) {
        await smartFinish(code, file)
        return
      }
      image = await compressImage(file)
    } catch {
      /* quoi qu'il arrive, on ouvre la fiche : jamais de blocage */
    }
    openBlank(image, "Aucun code-barres lisible sur la photo : elle sert d'image du produit. Complétez le nom, le prix et le stock.")
  }

  const duplicateProduct = (p: Product) => {
    const id = Date.now()
    const dup = { ...emptyProduct(id), name: p.name + " (copie)", sku: generateSku(p.category), category: p.category, kind: p.kind, attrs: p.attrs ? { ...p.attrs } : undefined, cost_price: p.cost_price, selling_price: p.selling_price }
    addProduct(dup)
  }

  const save = () => {
    if (!editing) return
    // Le type par défaut est celui du métier choisi (ex. Vêtements pour une boutique de vêtements)
    const first = allowedKinds(settings)[0]?.kind
    const item = editing.kind || !first || first === "general" ? editing : { ...editing, kind: first }
    const exists = products.find((p) => p.id === editing.id)
    if (exists) updateProduct(item)
    else {
      addProduct(item)
      contribuerCatalogue(editing.barcode, editing.name, editing.category)
    }
    setDialogOpen(false)
    setEditing(null)
  }

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file || !editing) return
    try {
      const url = await compressImage(file)
      setEditing((cur) => (cur ? { ...cur, image: cur.image || url, images: [...cur.images, url] } : cur))
    } catch {
      alert("Image illisible.")
    }
  }

  const addImageUrl = () => {
    if (!imageUrl.trim() || !editing) return
    if (!editing.image) setEditing({ ...editing, image: imageUrl, images: [...editing.images, imageUrl] })
    else setEditing({ ...editing, images: [...editing.images, imageUrl] })
    setImageUrl("")
  }

  const removeImage = (idx: number) => {
    if (!editing) return
    const newImages = editing.images.filter((_, i) => i !== idx)
    setEditing({ ...editing, image: editing.image === editing.images[idx] ? (newImages[0] || "") : editing.image, images: newImages })
  }

  const addTag = () => {
    if (!tagInput.trim() || !editing) return
    if (!editing.tags.includes(tagInput.trim())) {
      setEditing({ ...editing, tags: [...editing.tags, tagInput.trim()] })
    }
    setTagInput("")
  }

  const removeTag = (tag: string) => {
    if (!editing) return
    setEditing({ ...editing, tags: editing.tags.filter((t) => t !== tag) })
  }

  const toggleSelect = (id: number) => {
    const newSet = new Set(selectedIds)
    if (newSet.has(id)) newSet.delete(id)
    else newSet.add(id)
    setSelectedIds(newSet)
  }

  const selectAll = () => {
    if (selectedIds.size === filtered.length) setSelectedIds(new Set())
    else setSelectedIds(new Set(filtered.map((p) => p.id)))
  }

  const bulkDelete = () => {
    selectedIds.forEach((id) => deleteProduct(id))
    setSelectedIds(new Set())
  }

  const bulkUpdate = () => {
    if (!bulkField) return
    selectedIds.forEach((id) => {
      const p = products.find((pr) => pr.id === id)
      if (p) updateProduct({ ...p, [bulkField]: bulkField === "selling_price" || bulkField === "cost_price" ? +bulkValue : bulkValue })
    })
    setSelectedIds(new Set())
    setBulkDialog(false)
  }

  const exportCsv = () => {
    const headers = ["ID,Nom,SKU,Barcode,Catégorie,PrixAchat,PrixVente,Stock,StockMin,Status,Tags,Notes"]
    const rows = products.map((p) =>
      `${p.id},"${p.name}",${p.sku},${p.barcode},${p.category},${p.cost_price},${p.selling_price},${p.stock},${p.min_stock},${p.status},"${p.tags.join(";")}","${p.notes}"`
    )
    const csv = [...headers, ...rows].join("\n")
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `produits_${new Date().toISOString().split("T")[0]}.csv`
    a.click()
  }

  const importCsv = () => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".csv"
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        const text = reader.result as string
        const lines = text.split("\n").slice(1)
        lines.forEach((line) => {
          if (!line.trim()) return
          const parts = line.split(",")
          if (parts.length >= 7) {
            const p: Product = {
              id: Date.now() + Math.floor(Math.random() * 1000),
              name: parts[1].replace(/"/g, ""),
              sku: parts[2] || generateSku(""),
              barcode: parts[3] || generateBarcode(),
              category: parts[4],
              cost_price: +parts[5] || 0,
              selling_price: +parts[6] || 0,
              stock: +parts[7] || 0,
              min_stock: +parts[8] || 5,
              status: "active",
              image: "",
              images: [],
              notes: parts[11] || "",
              tags: parts[10] ? parts[10].replace(/"/g, "").split(";") : [],
            }
            addProduct(p)
          }
        })
      }
      reader.readAsText(file)
    }
    input.click()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Produits</h2>
          <p className="text-muted-foreground mt-1">{products.length} produits · {lowStock.length} stock faible · {outOfStock.length} rupture</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={importCsv} className="gap-1"><Upload size={14} />Import</Button>
          <Button variant="outline" size="sm" onClick={exportCsv} className="gap-1"><Download size={14} />Export</Button>
          <Button variant="outline" onClick={() => setScanOpen((v) => !v)} className="gap-2"><Camera size={16} />{scanOpen ? "Fermer le scan" : "Scanner"}</Button>
          <Button variant="outline" onClick={() => { setSmartMode("choice"); setSmartOpen(true) }} className="gap-2"><Sparkles size={16} />Smart Scan</Button>
          <Button onClick={openAdd} className="gap-2"><Plus size={16} />Ajouter</Button>
        </div>
      </div>

      <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhoto} />
      <Dialog open={smartOpen} onOpenChange={(o) => { if (!smartBusy) setSmartOpen(o) }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Sparkles size={18} />Smart Scan</DialogTitle></DialogHeader>
          {smartBusy ? (
            <div className="flex items-center gap-3 py-6 justify-center text-sm"><Loader2 className="animate-spin" size={18} />{smartBusy}</div>
          ) : smartMode === "camera" ? (
            <CameraScanner onScan={(c) => smartFinish(c)} onClose={() => setSmartMode("choice")} className="mx-auto" />
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Scannez un code-barres ou photographiez le produit : la fiche est préremplie, vous vérifiez et validez.</p>
              <Button className="w-full gap-2" onClick={() => setSmartMode("camera")}><Camera size={16} />Scanner le code-barres</Button>
              <Button variant="outline" className="w-full gap-2" onClick={() => photoRef.current?.click()}><Image size={16} />Photographier le produit (sans code)</Button>
              <Button variant="ghost" className="w-full" onClick={() => openBlank("", "Saisissez les informations du produit.")}>Saisir à la main</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {scanOpen && (
        <Card className="bg-card/50">
          <CardContent className="p-4 space-y-2">
            <p className="text-sm text-muted-foreground">Scannez un QR code ou un code-barres : le produit est ajouté puis vous pouvez le modifier.</p>
            <CameraScanner onScan={handleScan} onClose={() => setScanOpen(false)} className="max-w-md mx-auto" />
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        <Card className="bg-card/50"><CardContent className="p-3"><div className="text-sm text-muted-foreground">Total</div><div className="text-xl font-bold">{products.length}</div></CardContent></Card>
        <Card className="bg-card/50"><CardContent className="p-3"><div className="text-sm text-muted-foreground">En stock</div><div className="text-xl font-bold text-green-500">{products.filter((p) => p.stock > p.min_stock).length}</div></CardContent></Card>
        <Card className="bg-card/50"><CardContent className="p-3"><div className="text-sm text-muted-foreground">Stock faible</div><div className="text-xl font-bold text-amber-500">{lowStock.length}</div></CardContent></Card>
        <Card className="bg-card/50"><CardContent className="p-3"><div className="text-sm text-muted-foreground">Rupture</div><div className="text-xl font-bold text-red-500">{outOfStock.length}</div></CardContent></Card>
      </div>

      <Card className="bg-card/50 shadow-sm border-border/50">
        <CardHeader className="border-b pb-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input type="text" placeholder="Rechercher par nom, SKU, code-barres..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full h-9 pl-9 pr-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>
            <div className="flex gap-2">
              <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="h-9 px-3 text-sm rounded-md border bg-background/50">
                <option value="">Toutes catégories</option>
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
              <select value={filterKind} onChange={(e) => setFilterKind(e.target.value)} className="h-9 px-3 text-sm rounded-md border bg-background/50">
                <option value="">Tous types</option>
                {allowedKinds(settings).map((k) => <option key={k.kind} value={k.kind}>{k.icon} {k.label}</option>)}
              </select>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="h-9 px-3 text-sm rounded-md border bg-background/50">
                <option value="">Tous status</option>
                <option value="active">Actif</option>
                <option value="draft">Brouillon</option>
                <option value="archived">Archivé</option>
              </select>
            </div>
            {selectedIds.size > 0 && (
              <div className="flex gap-2 items-center">
                <span className="text-sm text-muted-foreground">{selectedIds.size} sélectionné(s)</span>
                <Button variant="outline" size="sm" onClick={() => { setBulkField("category"); setBulkDialog(true) }}>Catégorie</Button>
                <Button variant="outline" size="sm" onClick={() => { setBulkField("status"); setBulkValue("archived"); bulkUpdate() }}>Archiver</Button>
                <Button variant="destructive" size="sm" onClick={bulkDelete}>Supprimer</Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 w-8"><input type="checkbox" checked={selectedIds.size === filtered.length && filtered.length > 0} onChange={selectAll} className="rounded" /></th>
                  <th className="px-6 py-3 font-medium">Produit</th>
                  <th className="px-6 py-3 font-medium">SKU</th>
                  <th className="px-6 py-3 font-medium">Catégorie</th>
                  <th className="px-6 py-3 font-medium text-right">Prix Vente</th>
                  <th className="px-6 py-3 font-medium text-right">Stock</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                    <Package className="h-12 w-12 mx-auto mb-3 opacity-20" />
                    {products.length === 0 ? 'Aucun produit. Cliquez sur "Ajouter".' : "Aucun résultat trouvé."}
                  </td></tr>
                ) : (
                  filtered.map((product) => {
                    const low = product.stock <= product.min_stock && product.stock > 0
                    const out = product.stock <= 0
                    return (
                      <tr key={product.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-4"><input type="checkbox" checked={selectedIds.has(product.id)} onChange={() => toggleSelect(product.id)} className="rounded" /></td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center overflow-hidden shrink-0">
                              {product.image ? (
                                <img src={product.image} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <Package className="h-5 w-5 text-muted-foreground" />
                              )}
                            </div>
                            <div>
                              <p className="font-medium">{product.name}</p>
                              {(product.kind && product.kind !== "general") && <p className="text-xs text-muted-foreground">{kindDef(product.kind).icon} {kindDef(product.kind).label}{kindSummary(product.kind, product.attrs) && ` · ${kindSummary(product.kind, product.attrs)}`}</p>}
                              <p className="text-xs text-muted-foreground">{product.tags.length > 0 ? product.tags.join(", ") : ""}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-muted-foreground text-xs">{product.sku || "N/A"}</td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-0.5 rounded text-xs bg-primary/10 text-primary">{product.category || "N/A"}</span>
                        </td>
                        <td className="px-6 py-4 text-right font-medium">{fmtDZD(product.selling_price)}</td>
                        <td className="px-6 py-4 text-right">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                            out ? "bg-red-500/10 text-red-500" : low ? "bg-amber-500/10 text-amber-500" : "bg-green-500/10 text-green-500"
                          }`}>{product.stock}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon-sm" onClick={() => openEdit(product)}><Edit3 size={14} /></Button>
                            <Button variant="ghost" size="icon-sm" onClick={() => openQr(product)}><QrCode size={14} /></Button>
                            <Button variant="ghost" size="icon-sm" onClick={() => duplicateProduct(product)}><Copy size={14} /></Button>
                            <Button variant="ghost" size="icon-sm" onClick={() => deleteProduct(product.id)}><Trash2 size={14} /></Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing && products.find((p) => p.id === editing.id) ? "Modifier" : "Nouveau"} Produit</DialogTitle>
          </DialogHeader>
          {scanNote && (
            <p className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-sm text-blue-700 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-300">
              <QrCode size={14} className="shrink-0" />{scanNote}
            </p>
          )}
          {editing && (
            <>
              {/* Tabs */}
              <div className="flex gap-1 rounded-lg bg-muted p-1">
                {(["general", "images", "advanced"] as const).map((t) => (
                  <button key={t} onClick={() => setTab(t)}
                    className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${tab === t ? "bg-background shadow-sm" : "text-muted-foreground"}`}>
                    {t === "general" ? "Général" : t === "images" ? "Images" : "Avancé"}
                  </button>
                ))}
              </div>

              {tab === "general" && (
                <div className="grid grid-cols-2 gap-4 py-2">
                  <div className="space-y-2 col-span-2">
                    <label className="text-sm font-medium">Nom du produit *</label>
                    <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nom du produit" />
                  </div>
                  <KindFields product={editing} onChange={setEditing} />
                  <div className="space-y-2">
                    <label className="text-sm font-medium">SKU</label>
                    <div className="flex gap-2">
                      <Input value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} placeholder="SKU" />
                      <Button variant="outline" size="sm" onClick={() => setEditing({ ...editing, sku: generateSku(editing.category) })}>Générer</Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Code-barres</label>
                    <div className="flex gap-2">
                      <Input value={editing.barcode} onChange={(e) => setEditing({ ...editing, barcode: e.target.value })} placeholder="Code-barres" />
                      <Button variant="outline" size="sm" onClick={() => setEditing({ ...editing, barcode: generateBarcode() })}>Générer</Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Catégorie</label>
                    <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                      className="w-full h-9 px-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary">
                      <option value="">Sélectionner</option>
                      {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Status</label>
                    <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as typeof editing.status })}
                      className="w-full h-9 px-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary">
                      <option value="active">Actif</option>
                      <option value="draft">Brouillon</option>
                      <option value="archived">Archivé</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Prix d&apos;achat (DA)</label>
                    <Input type="number" min={0} value={editing.cost_price || ""} onChange={(e) => setEditing({ ...editing, cost_price: +e.target.value })} />
                    {editing.cost_price > 0 && editing.selling_price > 0 && (
                      <p className="text-xs text-green-500">Marge: {Math.round((1 - editing.cost_price / editing.selling_price) * 100)}%</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Prix de vente (DA)</label>
                    <Input type="number" min={0} value={editing.selling_price || ""} onChange={(e) => setEditing({ ...editing, selling_price: +e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Stock</label>
                    <Input type="number" min={0} value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: +e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Stock minimum</label>
                    <Input type="number" min={0} value={editing.min_stock} onChange={(e) => setEditing({ ...editing, min_stock: +e.target.value })} />
                  </div>
                </div>
              )}

              {tab === "images" && (
                <div className="space-y-4 py-2">
                  <div className="flex gap-3">
                    <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="gap-2">
                      <Camera size={16} /> Photo
                    </Button>
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
                    <div className="flex-1 flex gap-2">
                      <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Ou coller une URL d'image..." />
                      <Button variant="outline" onClick={addImageUrl}>Ajouter</Button>
                    </div>
                  </div>
                  {editing.images.length > 0 ? (
                    <div className="grid grid-cols-4 gap-3">
                      {editing.images.map((img, idx) => (
                        <div key={idx} className="relative group aspect-square rounded-lg border bg-muted overflow-hidden">
                          <img src={img} alt="" className="h-full w-full object-cover" />
                          <button onClick={() => removeImage(idx)}
                            className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <X size={12} />
                          </button>
                          {idx === 0 && <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[10px] bg-primary text-primary-foreground">Principale</span>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
                      <Image className="h-10 w-10 mb-2 opacity-30" />
                      <p className="text-sm">Aucune image</p>
                      <p className="text-xs opacity-70">Ajoutez une photo ou une URL</p>
                    </div>
                  )}
                </div>
              )}

              {tab === "advanced" && (
                <div className="space-y-4 py-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Notes</label>
                    <textarea value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                      className="w-full h-20 px-3 py-2 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                      placeholder="Notes internes sur le produit..." />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Tags</label>
                    <div className="flex gap-2">
                      <Input value={tagInput} onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addTag()} placeholder="Ajouter un tag..." />
                      <Button variant="outline" onClick={addTag}>Ajouter</Button>
                    </div>
                    {editing.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {editing.tags.map((tag) => (
                          <span key={tag} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-primary/10 text-primary">
                            {tag}
                            <button onClick={() => removeTag(tag)} className="hover:text-destructive"><X size={10} /></button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
          <DialogFooter showCloseButton>
            <Button onClick={save} disabled={!editing?.name.trim()}>
              {products.find((p) => p.id === editing?.id) ? "Enregistrer" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!qrProduct} onOpenChange={(open) => { if (!open) { setQrProduct(null); setQrDataUrl("") } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>QR Code - {qrProduct?.name || ""}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            {qrLoading ? (
              <div className="h-[300px] w-[300px] rounded-xl bg-muted animate-pulse flex items-center justify-center text-sm text-muted-foreground">Génération...</div>
            ) : qrDataUrl ? (
              <>
                <img src={qrDataUrl} alt={`QR ${qrProduct?.name}`} className="w-[280px] h-[280px] rounded-xl border" />
                <p className="text-xs text-muted-foreground text-center max-w-[280px] break-all">
                  {qrProduct?.sku && <span>SKU: {qrProduct.sku} &bull; </span>}
                  {qrProduct?.barcode && <span>Code: {qrProduct.barcode}</span>}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Erreur de génération</p>
            )}
          </div>
          <DialogFooter showCloseButton>
            <Button variant="outline" onClick={downloadQr} disabled={!qrDataUrl} className="gap-1">
              <DownloadIcon size={14} /> Télécharger
            </Button>
            <Button onClick={printQr} disabled={!qrDataUrl} className="gap-1">
              <Printer size={14} /> Imprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkDialog} onOpenChange={setBulkDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Modification en masse</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Champ à modifier</label>
              <select value={bulkField} onChange={(e) => setBulkField(e.target.value)}
                className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                <option value="category">Catégorie</option>
                <option value="status">Status</option>
                <option value="min_stock">Stock minimum</option>
              </select>
            </div>
            {bulkField === "category" ? (
              <div className="space-y-2">
                <label className="text-sm font-medium">Nouvelle valeur</label>
                <select value={bulkValue} onChange={(e) => setBulkValue(e.target.value)}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  <option value="">Sélectionner</option>
                  {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
              </div>
            ) : bulkField === "status" ? (
              <div className="space-y-2">
                <label className="text-sm font-medium">Nouveau status</label>
                <select value={bulkValue} onChange={(e) => setBulkValue(e.target.value)}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  <option value="active">Actif</option>
                  <option value="draft">Brouillon</option>
                  <option value="archived">Archivé</option>
                </select>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-sm font-medium">Stock minimum</label>
                <Input type="number" value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} />
              </div>
            )}
          </div>
          <DialogFooter showCloseButton>
            <Button onClick={bulkUpdate}>Appliquer à {selectedIds.size} produit(s)</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
