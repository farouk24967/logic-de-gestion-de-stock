"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useData } from "@/lib/store"
import {
  Barcode, Package, Search, AlertTriangle, CheckCircle, Camera, CameraOff, QrCode, Plus
} from "lucide-react"
import { Html5Qrcode } from "html5-qrcode"

type ScannedData = {
  type: "existing" | "created" | "name-only"
  product: ReturnType<typeof useData.getState>["products"][0]
  scannedText: string
}

export default function ScanPage() {
  const { products, addProduct, getNextProductId } = useData()
  const inputRef = useRef<HTMLInputElement>(null)
  const [barcode, setBarcode] = useState("")
  const [result, setResult] = useState<ScannedData | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [lastScan, setLastScan] = useState(0)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState("")
  const [successMsg, setSuccessMsg] = useState("")
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const scannerContainerId = "qr-scanner-container"

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (successMsg) {
      const t = setTimeout(() => setSuccessMsg(""), 3000)
      return () => clearTimeout(t)
    }
  }, [successMsg])

  const tryCreateProduct = useCallback((text: string) => {
    let name = text.trim()
    let extra: Record<string, any> = {}

    try {
      const parsed = JSON.parse(text)
      if (typeof parsed === "object" && parsed !== null) {
        name = parsed.name || parsed.Nom || parsed.product_name || name
        extra = parsed
      }
    } catch {}

    if (!name || name.length < 1) return null

    const existing = products.find(
      (p) => p.name.toLowerCase() === name.toLowerCase()
    )
    if (existing) return { type: "existing" as const, product: existing, scannedText: text }

    const id = getNextProductId()
    const newProduct = {
      id,
      name,
      sku: extra.sku || extra.SKU || "",
      barcode: extra.barcode || extra.code || "",
      category: extra.category || extra.Catégorie || "",
      cost_price: Number(extra.cost_price || extra.prix_revient || 0),
      selling_price: Number(extra.selling_price || extra.prix || extra.price || 0),
      stock: Number(extra.stock || extra.quantité || extra.quantity || 0),
      min_stock: Number(extra.min_stock || extra.stock_min || 5),
      image: extra.image || extra.Image || "",
      images: [],
      notes: extra.notes || "",
      tags: [],
      status: "active" as const,
    }

    addProduct(newProduct)
    return { type: "created" as const, product: newProduct, scannedText: text }
  }, [products, addProduct, getNextProductId])

  const processScan = useCallback((text: string) => {
    const now = Date.now()
    if (now - lastScan < 2000) return
    setLastScan(now)
    setBarcode(text)
    setSuccessMsg("")

    const found = products.find((p) => p.barcode === text || p.sku === text)
    if (found) {
      setResult({ type: "existing", product: found, scannedText: text })
      setNotFound(false)
      return
    }

    const created = tryCreateProduct(text)
    if (created) {
      setResult(created)
      setNotFound(false)
      if (created.type === "created") {
        setSuccessMsg(`Produit "${created.product.name}" créé avec succès !`)
      }
    } else {
      setResult(null)
      setNotFound(true)
    }
  }, [products, lastScan, tryCreateProduct])

  const handleChange = (val: string) => {
    setBarcode(val)
    setResult(null)
    if (val.length < 3) {
      setNotFound(false)
      return
    }
    processScan(val)
  }

  const startCamera = useCallback(async () => {
    setCameraError("")
    try {
      const scanner = new Html5Qrcode(scannerContainerId)
      scannerRef.current = scanner
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 280, height: 280 } },
        (decodedText) => {
          processScan(decodedText)
          stopCamera()
        },
        () => {}
      )
      setCameraActive(true)
    } catch (err: any) {
      setCameraError(err?.message || "Impossible d'accéder à la caméra")
    }
  }, [processScan])

  const stopCamera = useCallback(() => {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(() => {})
      scannerRef.current.clear()
      scannerRef.current = null
    }
    setCameraActive(false)
    setCameraError("")
  }, [])

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {})
        scannerRef.current.clear()
      }
    }
  }, [])

  const handleClear = () => {
    setBarcode("")
    setResult(null)
    setNotFound(false)
    setSuccessMsg("")
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <QrCode className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Scan Code / QR</h2>
          <p className="text-sm text-muted-foreground">
            Scannez un code-barres, un QR code produit&nbsp;—&nbsp;le produit est automatiquement créé ou retrouvé.
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={barcode}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="Scannez ou tapez un code-barres / nom produit..."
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
              <Button variant="outline" size="sm" onClick={stopCamera} className="gap-1">
                <CameraOff size={14} /> Arrêter
              </Button>
            </div>
            <div id={scannerContainerId} className="w-full max-w-sm mx-auto overflow-hidden rounded-xl" />
          </CardContent>
        </Card>
      ) : (
        !result && !notFound && (
          <Button variant="outline" onClick={startCamera} className="w-full gap-2 h-12">
            <Camera size={18} /> Ouvrir le scanneur caméra (QR & codes-barres)
          </Button>
        )
      )}

      {cameraError && (
        <Card className="border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-900/10">
          <CardContent className="flex items-center gap-3 p-4">
            <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0" />
            <p className="text-sm text-red-600 dark:text-red-400">{cameraError}</p>
          </CardContent>
        </Card>
      )}

      {notFound && (
        <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-900/10">
          <CardContent className="flex items-center gap-3 p-4">
            <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
            <p className="text-sm">Aucun produit trouvé. Scannez un QR produit ou saisissez un nom pour le créer.</p>
          </CardContent>
        </Card>
      )}

      {result && (
        <Card className={`${result.type === "existing" ? "border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-900/10" : "border-blue-200 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-900/10"}`}>
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                {result.product.image ? (
                  <img src={result.product.image} alt={result.product.name} className="h-full w-full object-cover rounded-xl" />
                ) : (
                  <Package className="h-8 w-8 text-primary" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  {result.type === "created" ? (
                    <Plus className="h-4 w-4 text-blue-500" />
                  ) : (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  )}
                  <h3 className="text-lg font-bold">
                    {result.product.name}
                  </h3>
                  {result.type === "created" && (
                    <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full font-medium">
                      Nouveau
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  SKU: {result.product.sku || "—"} &bull; Catégorie: {result.product.category || "—"}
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
                    <p className={`text-lg font-bold ${result.product.stock <= result.product.min_stock ? "text-amber-500" : result.product.stock <= 0 ? "text-red-500" : "text-green-500"}`}>
                      {result.product.stock}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-4 pt-4 border-t">
              <Link href={`/products`}>
                <Button variant="outline" size="sm" className="gap-1">
                  <Package size={14} /> Gérer les produits
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {!barcode && !result && (
        <Card className="bg-muted/30">
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <QrCode className="h-16 w-16 text-muted-foreground/40" />
            <p className="text-muted-foreground">
              Pointez votre cam&eacute;ra vers un QR code ou un code-barres.<br />
              Le produit sera automatiquement cr&eacute;&eacute; ou retrouv&eacute;.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
