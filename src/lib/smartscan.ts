import { Html5Qrcode } from "html5-qrcode"
import { supabase } from "./supabase"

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

async function getJson(url: string, timeoutMs: number): Promise<unknown> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: ctl.signal })
    return res.ok ? await res.json() : null
  } finally {
    clearTimeout(timer)
  }
}

type Fetcher = (barcode: string, timeoutMs: number) => Promise<SmartInfo | null>

const fromOpenFacts = (source: string, base: string): Fetcher => async (barcode, t) => {
  const fields = "product_name,product_name_fr,generic_name,generic_name_fr,brands,quantity,categories,image_front_small_url,image_front_url,image_url"
  const json = (await getJson(`${base}/api/v2/product/${barcode}.json?fields=${fields}`, t)) as { status?: number; product?: OffProduct } | null
  return json?.status === 1 && json.product ? parseOff(barcode, json.product, source) : null
}

/** Livres (ISBN 978/979) : Open Library. */
export function parseOpenLibrary(barcode: string, json: unknown): SmartInfo | null {
  const book = (json as Record<string, Record<string, unknown>> | null)?.[`ISBN:${barcode}`]
  const title = str(book?.title)
  if (!book || !title) return null
  const authors = Array.isArray(book.authors) ? (book.authors as { name?: string }[]).map((a) => a.name).filter(Boolean).join(", ") : ""
  const cover = book.cover as { medium?: string; small?: string } | undefined
  return { barcode, name: title, brand: authors, quantity: "", category: "Livres", image: cover?.medium || cover?.small || "", source: "Open Library" }
}
const fromOpenLibrary: Fetcher = async (barcode, t) => {
  if (!/^97[89]/.test(barcode)) return null
  return parseOpenLibrary(barcode, await getJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${barcode}&format=json&jscmd=data`, t))
}

/** Tous produits (électronique, vêtements, jouets, outils, maison…) : UPCitemdb (offre gratuite limitée). */
export function parseUpcItemDb(barcode: string, json: unknown): SmartInfo | null {
  const item = (json as { items?: Record<string, unknown>[] } | null)?.items?.[0]
  const name = str(item?.title)
  if (!item || !name) return null
  const images = Array.isArray(item.images) ? (item.images as unknown[]).map(str).filter((u) => u.startsWith("https://")) : []
  const category = str(item.category).split(">").pop()?.trim() ?? ""
  return { barcode, name, brand: str(item.brand), quantity: "", category, image: images[0] ?? "", source: "UPCitemdb" }
}
const fromUpcItemDb: Fetcher = async (barcode, t) =>
  parseUpcItemDb(barcode, await getJson(`https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`, t))

const FETCHERS: Fetcher[] = [
  fromOpenLibrary,
  fromOpenFacts("Open Food Facts", "https://world.openfoodfacts.org"),
  fromOpenFacts("Open Beauty Facts", "https://world.openbeautyfacts.org"),
  fromOpenFacts("Open Products Facts", "https://world.openproductsfacts.org"),
  fromUpcItemDb,
]

/** Catalogue partagé entre tous les clients (produits locaux absents des bases ouvertes). */
async function lookupShared(barcode: string): Promise<SmartInfo | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc("catalogue_chercher", { p_barcode: barcode })
    const row = Array.isArray(data) ? data[0] : data
    if (error || !row?.nom) return null
    return { barcode, name: String(row.nom), brand: "", quantity: "", category: String(row.categorie ?? ""), image: "", source: "Catalogue partagé" }
  } catch { return null }
}

/** Partage un produit nouvellement ajouté (code-barres + nom + catégorie, sans prix ni stock) avec les autres clients. */
export function contribuerCatalogue(code: string, name: string, category: string): void {
  const barcode = code.replace(/\D/g, "")
  if (!supabase || barcode.length < 8 || barcode.length > 14 || name.trim().length < 2) return
  void Promise.resolve(supabase.rpc("catalogue_contribuer", { p_barcode: barcode, p_nom: name.trim().slice(0, 120), p_categorie: category.trim().slice(0, 60) })).catch(() => {})
}

/** Cherche le code-barres : catalogue partagé, puis toutes les bases (alimentaire, beauté, livres, produits divers). Null si inconnu ou hors ligne. */
export async function lookupBarcode(code: string, timeoutMs = 5000): Promise<SmartInfo | null> {
  const barcode = code.replace(/\D/g, "")
  if (barcode.length < 8 || barcode.length > 14) return null
  const shared = await lookupShared(barcode)
  if (shared) return shared
  for (const fetcher of FETCHERS) {
    try {
      const info = await fetcher(barcode, timeoutMs)
      if (info) return info
    } catch {
      // réseau indisponible, délai dépassé ou CORS : on essaie la base suivante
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
  if (i.source === "Open Library") return i.name
  const base = i.brand && !i.name.toLowerCase().includes(i.brand.toLowerCase()) ? `${i.brand} ${i.name}` : i.name
  return i.quantity && !base.toLowerCase().includes(i.quantity.toLowerCase()) ? `${base} ${i.quantity}` : base
}
