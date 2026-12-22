import type { Product } from "./store"

export type ParsedScan = {
  /** Texte brut décodé (trimé). */
  raw: string
  /** Code-barres lu (ou contenu du champ `barcode` d'un QR produit JSON). */
  barcode: string
  /** SKU lu (ou contenu du champ `sku` d'un QR produit JSON). */
  sku: string
  /** Nom, uniquement présent dans un QR produit JSON. */
  name: string
  /** Objet JSON complet si le QR est un QR produit Inventra. */
  extra: Record<string, unknown> | null
}

const asText = (v: unknown): string =>
  typeof v === "string" || typeof v === "number" ? String(v).trim() : ""

const asNumber = (v: unknown, fallback: number): number => {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

/**
 * Interprète un code scanné : soit un code-barres / SKU simple,
 * soit un QR produit JSON (voir `productToQRData`).
 */
export function parseScan(input: string): ParsedScan {
  const raw = input.trim()
  let extra: Record<string, unknown> | null = null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      extra = parsed as Record<string, unknown>
    }
  } catch {
    // Pas du JSON : c'est un code simple.
  }

  if (!extra) return { raw, barcode: raw, sku: raw, name: "", extra: null }

  return {
    raw,
    barcode: asText(extra.barcode ?? extra.code),
    sku: asText(extra.sku ?? extra.SKU),
    name: asText(extra.name ?? extra.Nom ?? extra.product_name),
    extra,
  }
}

const norm = (s: string) => s.trim().toLowerCase()

/** Retrouve un produit existant par code-barres (prioritaire) puis par SKU. */
export function findProductByScan(products: Product[], scan: ParsedScan): Product | undefined {
  const barcode = norm(scan.barcode)
  const sku = norm(scan.sku)
  if (barcode) {
    const byBarcode = products.find((p) => norm(p.barcode) === barcode)
    if (byBarcode) return byBarcode
  }
  if (sku) {
    const bySku = products.find((p) => norm(p.sku) === sku)
    if (bySku) return bySku
  }
  if (barcode) return products.find((p) => norm(p.sku) === barcode)
  return undefined
}

/** Construit un nouveau produit à partir d'un scan (à compléter ensuite par l'utilisateur). */
export function buildProductFromScan(scan: ParsedScan, id: number, sku: string): Product {
  const e = scan.extra
  // Un texte avec des espaces n'est pas un code-barres : c'est un nom saisi à la main.
  const typedName = !e && /\s/.test(scan.raw) ? scan.raw : ""
  const barcode = typedName ? "" : scan.barcode || (e ? "" : scan.raw)
  return {
    id,
    name: scan.name || typedName || (barcode ? `Produit ${barcode}` : "Nouveau produit"),
    sku: scan.sku && e ? scan.sku : sku,
    barcode,
    category: e ? asText(e.category ?? e.Catégorie) : "",
    cost_price: e ? asNumber(e.cost_price ?? e.prix_revient, 0) : 0,
    selling_price: e ? asNumber(e.selling_price ?? e.prix ?? e.price, 0) : 0,
    stock: e ? asNumber(e.stock ?? e.quantity, 0) : 0,
    min_stock: e ? asNumber(e.min_stock ?? e.stock_min, 5) : 5,
    image: e ? asText(e.image ?? e.Image) : "",
    images: [],
    notes: "",
    tags: [],
    status: "active",
  }
}

/** Bip court de confirmation (ok) ou grave et long (refus). Silencieux si l'audio est indisponible. */
export function playBeep(kind: "ok" | "error") {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = kind === "ok" ? "sine" : "square"
    osc.frequency.value = kind === "ok" ? 880 : 180
    gain.gain.value = 0.08
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + (kind === "ok" ? 0.12 : 0.35))
    osc.onended = () => { void ctx.close() }
    navigator.vibrate?.(kind === "ok" ? 40 : [120, 60, 120])
  } catch {
    // Pas de son ni de vibration : on ignore.
  }
}
