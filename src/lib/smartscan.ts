import { Html5Qrcode } from "html5-qrcode"

export type SmartInfo = {
  barcode: string
  name: string
  brand: string
  quantity: string
  category: string
  /** URL distante : ne coûte presque rien en quota (contrairement à une image stockée). */
  image: string
  source: string
}

const SOURCES = [
  ["Open Food Facts", "https://world.openfoodfacts.org"],
  ["Open Beauty Facts", "https://world.openbeautyfacts.org"],
  ["Open Products Facts", "https://world.openproductsfacts.org"],
] as const

type OffProduct = Record<string, unknown>
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "")

/** Convertit la réponse Open Food Facts en infos de fiche produit. */
export function parseOff(barcode: string, p: OffProduct, source: string): SmartInfo | null {
  const name = str(p.product_name_fr) || str(p.product_name) || str(p.generic_name_fr) || str(p.generic_name)
  if (!name) return null
  const cats = str(p.categories).split(",").map((c) => c.trim()).filter(Boolean)
  return {
    barcode,
    name,
    brand: str(p.brands).split(",")[0]?.trim() ?? "",
    quantity: str(p.quantity),
    category: cats[0] ?? "",
    image: str(p.image_front_small_url) || str(p.image_front_url) || str(p.image_url),
    source,
  }
}

/** Cherche le code-barres dans les bases ouvertes. Renvoie null si inconnu ou hors ligne. */
export async function lookupBarcode(code: string, timeoutMs = 6000): Promise<SmartInfo | null> {
  const barcode = code.replace(/\D/g, "")
  if (barcode.length < 8 || barcode.length > 14) return null
  for (const [source, base] of SOURCES) {
    try {
      const ctl = new AbortController()
      const timer = setTimeout(() => ctl.abort(), timeoutMs)
      const res = await fetch(`${base}/api/v2/product/${barcode}.json?fields=product_name,product_name_fr,generic_name,generic_name_fr,brands,quantity,categories,image_front_small_url,image_front_url,image_url`, { signal: ctl.signal })
      clearTimeout(timer)
      if (!res.ok) continue
      const json = (await res.json()) as { status?: number; product?: OffProduct }
      if (json.status === 1 && json.product) {
        const info = parseOff(barcode, json.product, source)
        if (info) return info
      }
    } catch {
      // réseau indisponible ou délai dépassé : on essaie la base suivante
    }
  }
  return null
}

/** Lit un code-barres / QR directement sur une photo. */
export async function decodeBarcodeFromPhoto(file: File): Promise<string | null> {
  const host = document.createElement("div")
  host.id = `smartscan-${Date.now()}`
  host.style.display = "none"
  document.body.appendChild(host)
  try {
    const scanner = new Html5Qrcode(host.id, false)
    const text = await scanner.scanFile(file, false)
    scanner.clear()
    return text?.trim() || null
  } catch {
    return null
  } finally {
    host.remove()
  }
}

/** Nom affiché : « Marque Produit Quantité » sans doublon. */
export function displayName(i: SmartInfo): string {
  const base = i.brand && !i.name.toLowerCase().includes(i.brand.toLowerCase()) ? `${i.brand} ${i.name}` : i.name
  return i.quantity && !base.toLowerCase().includes(i.quantity.toLowerCase()) ? `${base} ${i.quantity}` : base
}
