import QRCode from "qrcode"

/**
 * Bon de caisse : dessiné sur un canvas, puis exporté en PNG ou en PDF.
 * L'aperçu, le PNG et le PDF sont donc strictement identiques.
 */

export type TicketItem = { name: string; quantity: number; price: number }

export type TicketData = {
  /** Identifiant de la vente (sert de numéro de bon et de contenu du QR code). */
  id: number | string
  /** Date de la vente (ISO). */
  date: string
  storeName: string
  address?: string
  phone?: string
  email?: string
  whatsapp?: string
  /** Logo : data URL ou URL (ignoré s'il ne peut pas être chargé). */
  logo?: string
  customerName?: string
  cashier?: string
  paymentMethod: string
  items: TicketItem[]
  /** Pourcentage de remise appliqué (pour l'affichage). */
  discountPct: number
  /** Total final payé, remise déduite. */
  total: number
  pointsEarned?: number
  /** Libellé de la devise, "DA" par défaut. */
  currencyLabel?: string
}

// ─── Constantes de style ──────────────────────────────────────────────────────

const SCALE = 2 // 2x : net à l'écran, à l'impression et dans le PDF
const W = 380
const PAD = 22
const FONT_STACK = `"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif`

const C = {
  ink: "#111827",
  muted: "#6b7280",
  line: "#e5e7eb",
  soft: "#f9fafb",
  accent: "#4f46e5",
  accent2: "#7c3aed",
  tint: "#f5f3ff",
  tintLine: "#ddd6fe",
  green: "#16a34a",
}

const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/

const font = (size: number, weight = 400) => `${weight} ${size}px ${FONT_STACK}`

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Espèces",
  card: "Carte bancaire",
  mobile: "Paiement mobile",
}

// ─── Utilitaires ──────────────────────────────────────────────────────────────

// Entier : « 1 500 DA » ; avec centimes : toujours 2 décimales (« 45,50 DA »).
const nfInt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 })
const nfDec = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatMoney(n: number, label = "DA"): string {
  const v = Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
  // Espaces fines insécables : mal rendues par certaines polices, on met un espace normal.
  return `${(Number.isInteger(v) ? nfInt : nfDec).format(v).replace(/[  ]/g, " ")} ${label}`
}

export function ticketNumber(id: number | string): string {
  const digits = String(id).replace(/\D/g, "")
  return (digits.slice(-6) || "0").padStart(6, "0")
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

type Ctx = CanvasRenderingContext2D

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function circle(ctx: Ctx, cx: number, cy: number, r: number) {
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.closePath()
}

/** Coupe un texte en lignes de largeur maxW (au plus maxLines, avec « … » si tronqué). */
function wrap(ctx: Ctx, text: string, maxW: number, maxLines: number): string[] {
  const clean = text.replace(/\s+/g, " ").trim()
  if (!clean) return [""]
  const words = clean.split(" ")
  const lines: string[] = []
  let cur = ""

  const pushLong = (word: string) => {
    // Mot plus large que la colonne : on le coupe caractère par caractère.
    let chunk = ""
    for (const ch of word) {
      if (ctx.measureText(chunk + ch).width > maxW && chunk) {
        lines.push(chunk)
        chunk = ch
      } else {
        chunk += ch
      }
    }
    return chunk
  }

  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word
    if (ctx.measureText(test).width <= maxW) {
      cur = test
    } else if (cur) {
      lines.push(cur)
      cur = ctx.measureText(word).width > maxW ? pushLong(word) : word
    } else {
      cur = pushLong(word)
    }
  }
  if (cur) lines.push(cur)

  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1)
  kept[maxLines - 1] = `${last}…`
  return kept
}

/** Texte sur une ligne : réduit la taille de police jusqu'à ce qu'il tienne. */
function drawFit(ctx: Ctx, text: string, x: number, y: number, maxW: number, size: number, weight: number, minSize = 9) {
  let s = size
  ctx.font = font(s, weight)
  while (ctx.measureText(text).width > maxW && s > minSize) {
    s -= 0.5
    ctx.font = font(s, weight)
  }
  ctx.fillText(text, x, y)
}

function dashed(ctx: Ctx, y: number) {
  ctx.save()
  ctx.strokeStyle = "#cbd5e1"
  ctx.lineWidth = 1
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.moveTo(PAD, y)
  ctx.lineTo(W - PAD, y)
  ctx.stroke()
  ctx.restore()
}

function setSpacing(ctx: Ctx, px: number) {
  const c = ctx as Ctx & { letterSpacing?: string }
  if ("letterSpacing" in c) c.letterSpacing = `${px}px`
}

// ─── Dessin ───────────────────────────────────────────────────────────────────

type Prepared = {
  d: TicketData
  no: string
  dateStr: string
  timeStr: string
  subtotal: number
  discountAmount: number
  totalQty: number
  payLabel: string
  qr: HTMLImageElement | null
  logo: HTMLImageElement | null
}

/** Dessine tout le ticket de haut en bas et renvoie la hauteur utilisée. */
function draw(ctx: Ctx, p: Prepared): number {
  const { d } = p
  ctx.textBaseline = "top"
  ctx.textAlign = "left"

  // ── En-tête dégradé ──
  const hasLogo = !!p.logo
  const textX = hasLogo ? PAD + 70 : PAD
  const textW = W - PAD - textX

  ctx.font = font(20, 800)
  const nameLines = wrap(ctx, d.storeName.toUpperCase(), textW, 2)
  ctx.font = font(11, 400)
  const infoLines: string[] = []
  if (d.address) infoLines.push(...wrap(ctx, d.address, textW, 2))
  const contact = [d.phone && `Tél : ${d.phone}`].filter(Boolean).join("  ")
  if (contact) infoLines.push(...wrap(ctx, contact, textW, 1))

  const textH = nameLines.length * 24 + (infoLines.length ? 6 + infoLines.length * 15 : 0)
  const bandH = Math.max(hasLogo ? 112 : 96, 26 + textH + 30)

  const grad = ctx.createLinearGradient(0, 0, W, bandH)
  grad.addColorStop(0, C.accent)
  grad.addColorStop(1, C.accent2)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, bandH)

  ctx.save()
  ctx.globalAlpha = 0.12
  ctx.fillStyle = "#ffffff"
  circle(ctx, W - 28, 14, 70)
  ctx.fill()
  circle(ctx, W - 120, bandH + 6, 42)
  ctx.fill()
  ctx.restore()

  if (p.logo) {
    const size = 54
    const lx = PAD
    const ly = Math.round((bandH - 14 - size) / 2) + 4
    ctx.save()
    circle(ctx, lx + size / 2, ly + size / 2, size / 2 + 3)
    ctx.fillStyle = "#ffffff"
    ctx.fill()
    circle(ctx, lx + size / 2, ly + size / 2, size / 2)
    ctx.clip()
    // object-fit: cover
    const iw = p.logo.naturalWidth || size
    const ih = p.logo.naturalHeight || size
    const k = Math.max(size / iw, size / ih)
    ctx.drawImage(p.logo, lx + (size - iw * k) / 2, ly + (size - ih * k) / 2, iw * k, ih * k)
    ctx.restore()
  }

  let y = Math.round((bandH - 14 - textH) / 2) + 4
  ctx.fillStyle = "#ffffff"
  ctx.font = font(20, 800)
  for (const l of nameLines) {
    ctx.fillText(l, textX, y)
    y += 24
  }
  if (infoLines.length) {
    y += 6
    ctx.font = font(11, 400)
    ctx.fillStyle = "rgba(255,255,255,0.88)"
    for (const l of infoLines) {
      ctx.fillText(l, textX, y)
      y += 15
    }
  }

  // ── Pastille « BON DE CAISSE » ──
  const pillW = 176
  const pillH = 30
  const pillX = (W - pillW) / 2
  const pillY = bandH - pillH / 2
  ctx.save()
  ctx.shadowColor = "rgba(79,70,229,0.28)"
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 4
  roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2)
  ctx.fillStyle = "#ffffff"
  ctx.fill()
  ctx.restore()
  roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2)
  ctx.strokeStyle = C.tintLine
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = C.accent
  ctx.textAlign = "center"
  ctx.font = font(12, 800)
  setSpacing(ctx, 2)
  ctx.fillText("BON DE CAISSE", W / 2 + 1, pillY + 9)
  setSpacing(ctx, 0)

  // ── Numéro et date ──
  y = bandH + pillH / 2 + 16
  ctx.fillStyle = C.ink
  ctx.font = font(24, 800)
  ctx.fillText(`N° ${p.no}`, W / 2, y)
  y += 32
  ctx.fillStyle = C.muted
  ctx.font = font(12, 500)
  ctx.fillText(`${p.dateStr}  ·  ${p.timeStr}`, W / 2, y)
  y += 26

  // ── Bloc d'informations ──
  const cells: [string, string][] = [
    ["CLIENT", d.customerName?.trim() || "Client de passage"],
    ["PAIEMENT", p.payLabel],
  ]
  if (d.cashier) cells.push(["CAISSIER", d.cashier])
  cells.push(["ARTICLES", `${p.totalQty} article${p.totalQty > 1 ? "s" : ""}`])

  const rows = Math.ceil(cells.length / 2)
  const boxH = rows * 44 + 10
  roundRect(ctx, PAD, y, W - PAD * 2, boxH, 12)
  ctx.fillStyle = C.soft
  ctx.fill()
  ctx.strokeStyle = C.line
  ctx.stroke()
  const colW = (W - PAD * 2) / 2
  cells.forEach(([k, v], i) => {
    const cx = PAD + (i % 2) * colW + 14
    const cy = y + 12 + Math.floor(i / 2) * 44
    ctx.textAlign = "left"
    ctx.fillStyle = C.muted
    ctx.font = font(9.5, 700)
    setSpacing(ctx, 1)
    ctx.fillText(k, cx, cy)
    setSpacing(ctx, 0)
    ctx.fillStyle = C.ink
    drawFit(ctx, v, cx, cy + 15, colW - 24, 13, 700)
  })
  y += boxH + 22

  // ── Tableau des articles ──
  // Le prix unitaire est écrit sous le nom : les gros montants ne se chevauchent plus.
  const nameW = 188
  const qtyC = PAD + 218
  const totR = W - PAD
  const totW = 92

  ctx.fillStyle = C.accent
  ctx.font = font(10, 800)
  setSpacing(ctx, 1)
  ctx.textAlign = "left"
  ctx.fillText("ARTICLE", PAD, y)
  ctx.textAlign = "center"
  ctx.fillText("QTÉ", qtyC, y)
  ctx.textAlign = "right"
  ctx.fillText("TOTAL", totR, y)
  setSpacing(ctx, 0)
  y += 18
  ctx.fillStyle = C.accent
  ctx.fillRect(PAD, y, W - PAD * 2, 1.5)
  y += 6

  d.items.forEach((it, i) => {
    const rtl = ARABIC.test(it.name)
    ctx.font = font(13, 600)
    const nameLines = wrap(ctx, it.name || "Article", nameW, 3)
    const rowH = nameLines.length * 17 + 15 + 16
    if (i % 2 === 0) {
      roundRect(ctx, PAD - 6, y, W - PAD * 2 + 12, rowH, 8)
      ctx.fillStyle = C.soft
      ctx.fill()
    }
    const ty = y + 8

    // Nom (de droite à gauche pour l'arabe) puis prix unitaire en dessous.
    const nameX = rtl ? PAD + nameW : PAD
    ctx.direction = rtl ? "rtl" : "ltr"
    ctx.textAlign = rtl ? "right" : "left"
    ctx.fillStyle = C.ink
    ctx.font = font(13, 600)
    nameLines.forEach((l, li) => ctx.fillText(l, nameX, ty + li * 17))
    // Le prix reste en sens normal (chiffres), seulement aligné à droite pour l'arabe.
    ctx.direction = "ltr"
    ctx.fillStyle = C.muted
    ctx.font = font(10.5, 500)
    ctx.fillText(`${formatMoney(it.price, d.currencyLabel)} l'unité`, nameX, ty + nameLines.length * 17 + 1)

    ctx.textAlign = "center"
    ctx.fillStyle = C.ink
    ctx.font = font(13, 800)
    ctx.fillText(String(it.quantity), qtyC, ty)

    ctx.textAlign = "right"
    drawFit(ctx, formatMoney(it.price * it.quantity, d.currencyLabel), totR, ty, totW, 13, 700)
    y += rowH
  })
  y += 10
  dashed(ctx, y)
  y += 16

  // ── Récapitulatif ──
  const sumLines: [string, string, string?][] = [
    ["Quantité totale", `${p.totalQty}`],
    ["Produits différents", `${d.items.length}`],
    ["Sous-total", formatMoney(p.subtotal, d.currencyLabel)],
  ]
  if (p.discountAmount > 0.004) {
    sumLines.push([`Remise${d.discountPct > 0 ? ` (${d.discountPct}%)` : ""}`, `-${formatMoney(p.discountAmount, d.currencyLabel)}`, C.green])
  }
  const sumTop = y
  const sumH = 18 + sumLines.length * 22 + 14 + 44 + (d.pointsEarned && d.pointsEarned > 0 ? 34 : 6)
  roundRect(ctx, PAD, sumTop, W - PAD * 2, sumH, 14)
  ctx.fillStyle = C.tint
  ctx.fill()
  ctx.strokeStyle = C.tintLine
  ctx.stroke()

  y = sumTop + 16
  for (const [k, v, color] of sumLines) {
    ctx.textAlign = "left"
    ctx.fillStyle = color || C.muted
    ctx.font = font(12.5, 500)
    ctx.fillText(k, PAD + 16, y)
    ctx.textAlign = "right"
    ctx.fillStyle = color || C.ink
    ctx.font = font(12.5, 700)
    ctx.fillText(v, W - PAD - 16, y)
    y += 22
  }
  y += 2
  ctx.fillStyle = C.tintLine
  ctx.fillRect(PAD + 16, y, W - PAD * 2 - 32, 1)
  y += 14
  ctx.textAlign = "left"
  ctx.fillStyle = C.ink
  ctx.font = font(14, 800)
  setSpacing(ctx, 1)
  ctx.fillText("TOTAL", PAD + 16, y + 9)
  setSpacing(ctx, 0)
  ctx.textAlign = "right"
  ctx.fillStyle = C.accent
  drawFit(ctx, formatMoney(d.total, d.currencyLabel), W - PAD - 16, y, W - PAD * 2 - 110, 26, 800, 14)
  y += 38

  if (d.pointsEarned && d.pointsEarned > 0) {
    const txt = `+${d.pointsEarned} point${d.pointsEarned > 1 ? "s" : ""} fidélité gagné${d.pointsEarned > 1 ? "s" : ""}`
    ctx.font = font(11.5, 700)
    const tw = ctx.measureText(txt).width + 24
    roundRect(ctx, (W - tw) / 2, y, tw, 24, 12)
    ctx.fillStyle = "#dcfce7"
    ctx.fill()
    ctx.fillStyle = C.green
    ctx.textAlign = "center"
    ctx.fillText(txt, W / 2, y + 6)
    y += 30
  } else {
    y += 4
  }
  y = sumTop + sumH + 22

  // ── QR code ──
  dashed(ctx, y)
  y += 20
  if (p.qr) {
    const qs = 128
    const boxS = qs + 20
    const bx = (W - boxS) / 2
    ctx.save()
    ctx.shadowColor = "rgba(17,24,39,0.10)"
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 3
    roundRect(ctx, bx, y, boxS, boxS, 14)
    ctx.fillStyle = "#ffffff"
    ctx.fill()
    ctx.restore()
    roundRect(ctx, bx, y, boxS, boxS, 14)
    ctx.strokeStyle = C.line
    ctx.stroke()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(p.qr, bx + 10, y + 10, qs, qs)
    ctx.imageSmoothingEnabled = true
    y += boxS + 12
  }
  ctx.textAlign = "center"
  ctx.fillStyle = C.ink
  ctx.font = font(12, 700)
  ctx.fillText("Scannez pour vérifier ce bon", W / 2, y)
  y += 18
  ctx.fillStyle = C.muted
  ctx.font = font(11, 500)
  ctx.fillText(`Bon n° ${p.no}`, W / 2, y)
  y += 28

  // ── Pied de page ──
  ctx.fillStyle = C.ink
  ctx.font = font(16, 800)
  ctx.fillText("Merci de votre visite !", W / 2, y)
  y += 24
  ctx.fillStyle = C.muted
  ctx.font = font(11.5, 500)
  for (const l of wrap(ctx, `À bientôt chez ${d.storeName}`, W - PAD * 2, 2)) {
    ctx.fillText(l, W / 2, y)
    y += 16
  }
  const contactLine = [d.whatsapp && `WhatsApp : ${d.whatsapp}`, d.email].filter(Boolean).join("  ·  ")
  if (contactLine) {
    ctx.font = font(10.5, 400)
    for (const l of wrap(ctx, contactLine, W - PAD * 2, 2)) {
      ctx.fillText(l, W / 2, y)
      y += 15
    }
  }
  y += 6
  ctx.fillStyle = "#9ca3af"
  ctx.font = font(10, 400)
  ctx.fillText("Conservez ce bon comme preuve d'achat", W / 2, y)
  y += 16
  ctx.font = font(9.5, 700)
  setSpacing(ctx, 1.5)
  ctx.fillText("INVENTRA", W / 2, y)
  setSpacing(ctx, 0)
  y += 22

  return y
}

// ─── API publique ─────────────────────────────────────────────────────────────

export async function renderTicketCanvas(d: TicketData): Promise<HTMLCanvasElement> {
  const items = d.items.filter((i) => i.quantity > 0)
  const data: TicketData = { ...d, items }
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0)
  const totalQty = items.reduce((s, i) => s + i.quantity, 0)
  const no = ticketNumber(d.id)
  const when = new Date(d.date)
  const valid = !Number.isNaN(when.getTime())

  // Contenu du QR : lisible par n'importe quel lecteur, vérifiable à la caisse.
  const qrText = [
    "INVENTRA-BON",
    no,
    valid ? when.toISOString() : "",
    `${totalQty} art.`,
    `${Math.round(d.total * 100) / 100} ${d.currencyLabel || "DA"}`,
    d.storeName,
  ].join("|")

  const [logo, qr] = await Promise.all([
    d.logo ? loadImage(d.logo) : Promise.resolve(null),
    QRCode.toDataURL(qrText, {
      errorCorrectionLevel: "M",
      margin: 0,
      width: 320,
      color: { dark: "#111827", light: "#ffffff" },
    }).then(loadImage),
  ])

  const prepared: Prepared = {
    d: data,
    no,
    dateStr: valid ? when.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" }) : "—",
    timeStr: valid ? when.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—",
    subtotal,
    discountAmount: Math.max(0, subtotal - d.total),
    totalQty,
    payLabel: PAYMENT_LABELS[d.paymentMethod] ?? d.paymentMethod,
    qr,
    logo,
  }

  // 1re passe sur un canvas haut pour mesurer, 2e passe sur le canvas à la bonne taille.
  const scratch = document.createElement("canvas")
  scratch.width = W * SCALE
  scratch.height = (900 + items.length * 70) * SCALE
  const sctx = scratch.getContext("2d")
  if (!sctx) throw new Error("Canvas indisponible")
  sctx.scale(SCALE, SCALE)
  const contentH = Math.ceil(draw(sctx, prepared))
  const H = contentH + 8

  const canvas = document.createElement("canvas")
  canvas.width = W * SCALE
  canvas.height = H * SCALE
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas indisponible")
  ctx.scale(SCALE, SCALE)
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, W, H)
  draw(ctx, prepared)

  const bar = ctx.createLinearGradient(0, 0, W, 0)
  bar.addColorStop(0, C.accent)
  bar.addColorStop(1, C.accent2)
  ctx.fillStyle = bar
  ctx.fillRect(0, H - 6, W, 6)

  return canvas
}

export async function ticketToDataUrl(d: TicketData): Promise<string> {
  return (await renderTicketCanvas(d)).toDataURL("image/png")
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function ticketFileName(d: TicketData, ext: "png" | "pdf") {
  return `Bon-${ticketNumber(d.id)}.${ext}`
}

export async function downloadTicketPNG(d: TicketData): Promise<void> {
  const canvas = await renderTicketCanvas(d)
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"))
  if (!blob) throw new Error("Impossible de créer l'image")
  saveBlob(blob, ticketFileName(d, "png"))
}

export async function downloadTicketPDF(d: TicketData): Promise<void> {
  const [canvas, { jsPDF }] = await Promise.all([renderTicketCanvas(d), import("jspdf")])
  // Page à la largeur d'un ticket thermique (80 mm), hauteur proportionnelle.
  const pageW = 80
  const pageH = Math.max(pageW + 1, (pageW * canvas.height) / canvas.width)
  const pdf = new jsPDF({ unit: "mm", format: [pageW, pageH], orientation: "portrait", compress: true })
  pdf.setProperties({ title: `Bon de caisse ${ticketNumber(d.id)}`, subject: d.storeName, creator: "Inventra" })
  pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, pageW, pageH, undefined, "FAST")
  saveBlob(pdf.output("blob"), ticketFileName(d, "pdf"))
}

/** Lit le contenu du QR d'un bon (voir `renderTicketCanvas`). Renvoie null si ce n'est pas un bon. */
export function parseTicketQR(code: string): { no: string; date: string; summary: string; total: string; store: string } | null {
  const parts = code.trim().split("|")
  if (parts.length < 6 || parts[0] !== "INVENTRA-BON" || !/^\d{1,6}$/.test(parts[1])) return null
  return { no: parts[1], date: parts[2], summary: parts[3], total: parts[4], store: parts.slice(5).join("|") }
}
