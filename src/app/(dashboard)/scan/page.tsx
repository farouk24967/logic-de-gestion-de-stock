"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useData, Product } from "@/lib/store"
import { CameraScanner } from "@/components/camera-scanner"
import { parseScan, findProductByScan, buildProductFromScan, playBeep } from "@/lib/scan"
import {
  Package, Search, CheckCircle, Camera, CameraOff, QrCode, Plus, Edit3
} from "lucide-react"

type ScannedData = {
  type: "existing" | "created"
  product: Product
}

export default function ScanPage() {
  const { updateProduct } = useData()
  const inputRef = useRef<HTMLInputElement>(null)
  const [barcode, setBarcode] = useState("")
  const [result, setResult] = useState<ScannedData | null>(null)
  const [editing, setEditing] = useState<Product | null>(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [successMsg, setSuccessMsg] = useState("")

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!successMsg) return
    const t = setTimeout(() => setSuccessMsg(""), 4000)
    return () => clearTimeout(t)
  }, [successMsg])

  // Un code scanné retrouve le produit, ou le crée tout de suite pour pouvoir le compléter.
  const processScan = (text: string) => {
    const scan = parseScan(text)
    if (!scan.raw) return
    const state = useData.getState()
    setBarcode(scan.raw)
    setSuccessMsg("")
    playBeep("ok")

    const found = findProductByScan(state.products, scan)
    if (found) {
      setResult({ type: "existing", product: found })
      setEditing(null)
      return
    }

    const created = buildProductFromScan(scan, state.getNextProductId(), state.generateSku(""))
    state.addProduct(created)
    setResult({ type: "created", product: created })
    setEditing({ ...created })
    setSuccessMsg(`Produit « ${created.name} » ajouté. Complétez ses informations ci-dessous.`)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && barcode.trim()) processScan(barcode)
  }

  const handleClear = () => {
    setBarcode("")
    setResult(null)
    setEditing(null)
    setSuccessMsg("")
    inputRef.current?.focus()
  }

  const saveEdit = () => {
    if (!editing || !result) return
    const next: Product = { ...editing, name: editing.name.trim() || result.product.name }
    updateProduct(next)
    setResult({ ...result, product: next })
    setEditing(null)
    setSuccessMsg(`Produit « ${next.name} » enregistré.`)
  }

  const num = (v: string) => Math.max(0, Number(v) || 0)

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <QrCode className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Scan Code / QR</h2>
          <p className="text-sm text-muted-foreground">
            Scannez un code-barres ou un QR code&nbsp;—&nbsp;le produit est retrouvé, ou ajouté automatiquement puis modifiable.
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={barcode}
          onChange={(e) => { setBarcode(e.target.value); setResult(null); setEditing(null) }}
          onKeyDown={handleKeyDown}
          placeholder="Scannez ou tapez un code-barres, puis Entrée..."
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

      {successMsg && (
        <Card className="border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-900/10">
          <CardContent className="flex items-center gap-3 p-4">
            <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
            <p className="text-sm font-medium text-green-700 dark:text-green-300">{successMsg}</p>
          </CardContent>
        </Card>
      )}

      {cameraActive ? (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium">Caméra active</p>
              <Button variant="outline" size="sm" onClick={() => setCameraActive(false)} className="gap-1">
                <CameraOff size={14} /> Arrêter
              </Button>
            </div>
            <CameraScanner
              onScan={(code) => { processScan(code); setCameraActive(false) }}
              onClose={() => setCameraActive(false)}
              className="w-full max-w-md mx-auto"
            />
          </CardContent>
        </Card>
      ) : (
        <Button variant="outline" onClick={() => setCameraActive(true)} className="w-full gap-2 h-12">
          <Camera size={18} /> {result ? "Scanner un autre produit" : "Ouvrir le scanneur caméra (QR & codes-barres)"}
        </Button>
      )}

      {result && (
        <Card className={result.type === "existing" ? "border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-900/10" : "border-blue-200 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-900/10"}>
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                {result.product.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={result.product.image} alt={result.product.name} className="h-full w-full object-cover rounded-xl" />
                ) : (
                  <Package className="h-8 w-8 text-primary" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  {result.type === "created" ? <Plus className="h-4 w-4 text-blue-500" /> : <CheckCircle className="h-4 w-4 text-green-500" />}
                  <h3 className="text-lg font-bold">{result.product.name}</h3>
                  {result.type === "created" && (
                    <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full font-medium">Nouveau</span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  SKU: {result.product.sku || "—"} &bull; Code-barres: {result.product.barcode || "—"} &bull; Catégorie: {result.product.category || "—"}
                </p>
                <div className="grid grid-cols-3 gap-4 mt-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Prix vente</p>
                    <p className="text-lg font-bold text-primary">{result.product.selling_price.toLocaleString()} DA</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Prix revient</p>
                    <p className="text-lg font-bold">{result.product.cost_price.toLocaleString()} DA</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Stock</p>
                    <p className={`text-lg font-bold ${result.product.stock <= 0 ? "text-red-500" : result.product.stock <= result.product.min_stock ? "text-amber-500" : "text-green-500"}`}>
                      {result.product.stock}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {editing ? (
              <div className="mt-4 pt-4 border-t space-y-3">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Nom</label>
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-sm font-medium">Code-barres</label>
                    <Input value={editing.barcode} onChange={(e) => setEditing({ ...editing, barcode: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium">SKU</label>
                    <Input value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium">Prix vente (DA)</label>
                    <Input type="number" min={0} value={editing.selling_price || ""} onChange={(e) => setEditing({ ...editing, selling_price: num(e.target.value) })} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium">Prix revient (DA)</label>
                    <Input type="number" min={0} value={editing.cost_price || ""} onChange={(e) => setEditing({ ...editing, cost_price: num(e.target.value) })} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium">Stock</label>
                    <Input type="number" min={0} value={editing.stock || ""} onChange={(e) => setEditing({ ...editing, stock: num(e.target.value) })} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium">Stock minimum</label>
                    <Input type="number" min={0} value={editing.min_stock || ""} onChange={(e) => setEditing({ ...editing, min_stock: num(e.target.value) })} />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={saveEdit}>Enregistrer</Button>
                  <Button variant="outline" onClick={() => setEditing(null)}>Annuler</Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2 mt-4 pt-4 border-t">
                <Button size="sm" className="gap-1" onClick={() => setEditing({ ...result.product })}>
                  <Edit3 size={14} /> Modifier
                </Button>
                <Link href="/products">
                  <Button variant="outline" size="sm" className="gap-1">
                    <Package size={14} /> Gérer les produits
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!barcode && !result && !cameraActive && (
        <Card className="bg-muted/30">
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <QrCode className="h-16 w-16 text-muted-foreground/40" />
            <p className="text-muted-foreground">
              Pointez votre cam&eacute;ra vers un QR code ou un code-barres.<br />
              Le produit sera retrouv&eacute; ou ajout&eacute; automatiquement.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
