"use client"

import { Product, Customer, Sale, Expense, Coupon, Category, InventoryMovement, Supplier, Employee } from "@/lib/store"

export type AIContext = {
  products: Product[]
  customers: Customer[]
  sales: Sale[]
  expenses: Expense[]
  coupons: Coupon[]
  categories: Category[]
  inventory: InventoryMovement[]
  suppliers: Supplier[]
  employees: Employee[]
  storeName: string
}

export type NewProduct = Omit<Product, "id" | "_updatedAt">

/** Action structurée que la page applique réellement (plus de re-parsing du texte). */
export type AIAction =
  | { type: "addProduct"; product: NewProduct }
  | { type: "updateProduct"; id: number; patch: Partial<Pick<Product, "selling_price" | "cost_price" | "barcode">> }
  | { type: "adjustStock"; id: number; delta: number; reason: string }
  | { type: "deleteProduct"; id: number }

export type AIResult = {
  text: string
  action?: AIAction
  /** Si vrai, l'action n'est exécutée qu'après un « oui » de l'utilisateur. */
  confirm?: boolean
  /** Message affiché une fois l'action confirmée et exécutée. */
  doneText?: string
}

// ───────────────────────── utilitaires ─────────────────────────

function formatDZD(n: number) {
  return new Intl.NumberFormat("fr-DZ", { style: "currency", currency: "DZD", maximumFractionDigits: 0 }).format(Math.round(n))
}

const pad = (n: number) => String(n).padStart(2, "0")
/** Jour LOCAL (et non UTC) : une vente à 00h30 ne bascule plus sur la veille. */
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const saleDay = (s: string) => {
  const d = new Date(s)
  return isNaN(d.getTime()) ? String(s).slice(0, 10) : dayKey(d)
}
const DAY = 86400000

/** minuscules, sans accents, apostrophes/guillemets normalisés */
function norm(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
}

function cleanQuotes(s: string) {
  return s.replace(/[’‘`´]/g, "'").replace(/[“”«»]/g, '"')
}

function parseNumber(raw: string): number {
  let t = raw.replace(/[\s\u00a0]/g, "")
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "")
  return parseFloat(t.replace(",", "."))
}

const NUM = String.raw`(\d+(?:[ \u00a0]\d{3})*(?:[.,]\d+)?)`

export function ean13(used: Set<string>): string {
  for (let tries = 0; tries < 50; tries++) {
    const d = [6, 1, 3, ...Array.from({ length: 9 }, () => Math.floor(Math.random() * 10))] // 613 = préfixe GS1 Algérie
    const sum = d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0)
    d.push((10 - (sum % 10)) % 10)
    const code = d.join("")
    if (!used.has(code)) return code
  }
  return String(Date.now()).padStart(13, "0").slice(-13)
}

function makeSku(category: string, ctx: AIContext) {
  const prefix = (category || "GEN").replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X")
  const used = new Set(ctx.products.map((p) => p.sku))
  let sku = `${prefix}-${String(Date.now()).slice(-6)}`
  let i = 1
  while (used.has(sku)) sku = `${prefix}-${String(Date.now() + i++).slice(-6)}`
  return sku
}

type Found = { product?: Product; candidates: Product[] }

/** Recherche tolérante d'un produit par nom (exact, puis contient, puis mot par mot). */
function findProduct(ctx: AIContext, query: string): Found {
  const q = norm(query).replace(/^["']+|["'.!?]+$/g, "").trim()
  if (q.length < 2) return { candidates: [] }
  const list = ctx.products.map((p) => ({ p, n: norm(p.name) }))
  const exact = list.filter((x) => x.n === q)
  if (exact.length === 1) return { product: exact[0].p, candidates: [exact[0].p] }
  if (exact.length > 1) return { candidates: exact.map((x) => x.p) }
  const contains = list.filter((x) => x.n.includes(q) || q.includes(x.n))
  if (contains.length === 1) return { product: contains[0].p, candidates: [contains[0].p] }
  if (contains.length > 1) return { candidates: contains.map((x) => x.p) }
  const words = q.split(" ").filter((w) => w.length >= 3)
  if (words.length > 0) {
    const byWords = list.filter((x) => words.every((w) => x.n.includes(w)))
    if (byWords.length === 1) return { product: byWords[0].p, candidates: [byWords[0].p] }
    if (byWords.length > 1) return { candidates: byWords.map((x) => x.p) }
  }
  return { candidates: [] }
}

function notFoundOrAmbiguous(found: Found, query: string): string {
  if (found.candidates.length > 1) {
    return `🤔 Plusieurs produits correspondent à « ${query.trim()} » :\n${found.candidates
      .slice(0, 6)
      .map((p) => `- ${p.name}`)
      .join("\n")}\n\n_Précisez le nom exact._`
  }
  return `❌ Produit « ${query.trim()} » introuvable.`
}

// ───────────────────────── analyses ─────────────────────────

function analyzeSales(ctx: AIContext, now: Date) {
  const todayStr = dayKey(now)
  const monthKey = todayStr.slice(0, 7)
  const costOf = new Map(ctx.products.map((p) => [p.id, p.cost_price]))

  const rows = ctx.sales.map((s) => ({
    day: saleDay(s.date),
    ts: new Date(s.date).getTime(),
    net: s.total - s.discount,
    cost: s.items.reduce((a, i) => a + (costOf.get(i.productId) ?? 0) * i.quantity, 0),
    items: s.items,
  }))

  const sum = (r: typeof rows) => r.reduce((a, x) => a + x.net, 0)
  const today = rows.filter((r) => r.day === todayStr)
  const month = rows.filter((r) => r.day.startsWith(monthKey))
  const inDays = (from: number, to: number) =>
    rows.filter((r) => {
      const age = (now.getTime() - r.ts) / DAY
      return age >= from && age < to
    })
  const last30 = inDays(0, 30)
  const week = inDays(0, 7)
  const prevWeek = inDays(7, 14)
  const weekRev = sum(week)
  const prevWeekRev = sum(prevWeek)
  const weekTrend = prevWeekRev > 0 ? ((weekRev - prevWeekRev) / prevWeekRev) * 100 : null

  const dailyRev: { date: string; revenue: number; count: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const k = dayKey(d)
    const r = rows.filter((x) => x.day === k)
    dailyRev.push({ date: k, revenue: sum(r), count: r.length })
  }

  const byProduct = new Map<number, { name: string; qty: number; rev: number; qty30: number }>()
  rows.forEach((r) => {
    const recent = (now.getTime() - r.ts) / DAY < 30
    r.items.forEach((i) => {
      const cur = byProduct.get(i.productId) ?? { name: i.name, qty: 0, rev: 0, qty30: 0 }
      cur.qty += i.quantity
      cur.rev += i.price * i.quantity
      if (recent) cur.qty30 += i.quantity
      byProduct.set(i.productId, cur)
    })
  })
  const topProducts = [...byProduct.entries()]
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5)

  const totalRevenue = sum(rows)
  return {
    todayRevenue: sum(today),
    todayCount: today.length,
    monthRevenue: sum(month),
    monthCost: month.reduce((a, r) => a + r.cost, 0),
    monthCount: month.length,
    totalRevenue,
    totalCount: rows.length,
    avgOrder: rows.length > 0 ? totalRevenue / rows.length : 0,
    last30rev: sum(last30),
    weekRev,
    weekTrend,
    dailyRev,
    topProducts,
    byProduct,
  }
}

function analyzeInventory(ctx: AIContext, now: Date, sales: ReturnType<typeof analyzeSales>) {
  const live = ctx.products.filter((p) => p.status === "active")
  const lowStock = live.filter((p) => p.stock > 0 && p.stock <= p.min_stock)
  const outOfStock = live.filter((p) => p.stock <= 0)
  const overstocked = live.filter((p) => p.min_stock > 0 && p.stock > p.min_stock * 5)
  const totalStockValue = ctx.products.reduce((s, p) => s + p.cost_price * Math.max(p.stock, 0), 0)
  const totalSellingValue = ctx.products.reduce((s, p) => s + p.selling_price * Math.max(p.stock, 0), 0)

  const moves = ctx.inventory.filter((m) => (now.getTime() - new Date(m.date).getTime()) / DAY <= 30)
  const inCount = moves.filter((m) => m.type === "in").reduce((s, m) => s + m.quantity, 0)
  const outCount = moves.filter((m) => m.type === "out").reduce((s, m) => s + m.quantity, 0)

  // Prévision : jours de stock restants selon la vitesse de vente des 30 derniers jours
  const soonOut = live
    .map((p) => {
      const q30 = sales.byProduct.get(p.id)?.qty30 ?? 0
      return { p, daysLeft: q30 > 0 && p.stock > 0 ? p.stock / (q30 / 30) : Infinity }
    })
    .filter((x) => x.daysLeft <= 7)
    .sort((a, b) => a.daysLeft - b.daysLeft)

  // Produits qui dorment : du stock mais aucune vente en 30 jours
  const dormant = live.filter((p) => p.stock > 0 && !(sales.byProduct.get(p.id)?.qty30 ?? 0))
  const dormantValue = dormant.reduce((s, p) => s + p.cost_price * p.stock, 0)

  return { lowStock, outOfStock, overstocked, totalStockValue, totalSellingValue, inCount, outCount, total: ctx.products.length, soonOut, dormant, dormantValue }
}

function analyzeCustomers(ctx: AIContext, now: Date) {
  const total = ctx.customers.length
  const topCustomers = [...ctx.customers].sort((a, b) => b.spent - a.spent).slice(0, 5)
  const active = ctx.customers.filter((c) => c.lastPurchase && (now.getTime() - new Date(c.lastPurchase).getTime()) / DAY <= 30).length
  const totalPoints = ctx.customers.reduce((s, c) => s + c.points, 0)
  const avgSpent = total > 0 ? ctx.customers.reduce((s, c) => s + c.spent, 0) / total : 0
  return { total, topCustomers, active, totalPoints, avgSpent }
}

function analyzeExpenses(ctx: AIContext, now: Date) {
  const monthKey = dayKey(now).slice(0, 7)
  const month = ctx.expenses.filter((e) => saleDay(e.date).startsWith(monthKey))
  const byCategory: Record<string, number> = {}
  ctx.expenses.forEach((e) => {
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount
  })
  return {
    monthTotal: month.reduce((s, e) => s + e.amount, 0),
    monthCount: month.length,
    total: ctx.expenses.reduce((s, e) => s + e.amount, 0),
    totalCount: ctx.expenses.length,
    byCategory,
  }
}

/** Bénéfice = CA − coût des marchandises vendues − dépenses (l'ancien calcul oubliait le coût d'achat). */
function analyzeProfit(sales: ReturnType<typeof analyzeSales>, exp: ReturnType<typeof analyzeExpenses>) {
  const gross = sales.monthRevenue - sales.monthCost
  const net = gross - exp.monthTotal
  const margin = sales.monthRevenue > 0 ? (net / sales.monthRevenue) * 100 : 0
  const grossMargin = sales.monthRevenue > 0 ? (gross / sales.monthRevenue) * 100 : 0
  return { gross, net, margin, grossMargin }
}

// ───────────────────────── rapports ─────────────────────────

function buildTips(ctx: AIContext, now: Date): string[] {
  const sales = analyzeSales(ctx, now)
  const inv = analyzeInventory(ctx, now, sales)
  const cust = analyzeCustomers(ctx, now)
  const exp = analyzeExpenses(ctx, now)
  const profit = analyzeProfit(sales, exp)
  const tips: string[] = []
  if (inv.outOfStock.length > 0) tips.push(`🔴 Réapprovisionnez les ruptures : ${inv.outOfStock.slice(0, 5).map((p) => p.name).join(", ")}${inv.outOfStock.length > 5 ? "…" : ""}`)
  if (inv.soonOut.length > 0) tips.push(`⏳ Risque de rupture sous 7 jours : ${inv.soonOut.slice(0, 4).map((x) => `${x.p.name} (~${Math.max(1, Math.ceil(x.daysLeft))} j)`).join(", ")}`)
  if (inv.lowStock.length > 0) tips.push(`🟡 Stock faible : ${inv.lowStock.slice(0, 4).map((p) => `${p.name} (${p.stock}/${p.min_stock})`).join(", ")}`)
  if (inv.dormant.length > 0 && inv.dormantValue > 0) tips.push(`💤 ${inv.dormant.length} produit(s) sans vente depuis 30 jours immobilisent ${formatDZD(inv.dormantValue)} : pensez à une promotion.`)
  if (sales.monthCount > 0 && profit.net < 0) tips.push(`📉 Le mois est en perte (${formatDZD(profit.net)}) : dépenses supérieures à la marge brute.`)
  else if (sales.monthCount > 0 && profit.margin < 10) tips.push(`📈 Marge nette faible (${profit.margin.toFixed(1)} %) : revoyez vos prix ou vos coûts.`)
  if (sales.weekTrend !== null && sales.weekTrend <= -20) tips.push(`📉 Les ventes ont baissé de ${Math.abs(sales.weekTrend).toFixed(0)} % par rapport à la semaine précédente.`)
  if (cust.total > 0 && cust.active < cust.total * 0.3) tips.push(`👥 Seulement ${cust.active}/${cust.total} clients ont acheté ce mois : lancez une campagne de fidélisation.`)
  if (ctx.coupons.length === 0) tips.push(`🎫 Aucun coupon : créez-en un pour fidéliser.`)
  const noCost = ctx.products.filter((p) => p.status === "active" && p.cost_price <= 0).length
  if (noCost > 0) tips.push(`⚠️ ${noCost} produit(s) sans prix d'achat : les bénéfices affichés sont surestimés.`)
  return tips
}

const SALES_HEAD = (ctx: AIContext) => `**${ctx.storeName || "Mon Magasin"}**`

function reportSales(ctx: AIContext, now: Date): string {
  const s = analyzeSales(ctx, now)
  const L: string[] = ["📈 **Rapport des ventes**", `_${SALES_HEAD(ctx).replace(/\*/g, "")}_\n`]
  if (s.totalCount === 0) return L.join("\n") + "\nAucune vente enregistrée pour le moment."
  L.push("| Période | Revenu | Commandes |", "|---|---|---|")
  L.push(`| Aujourd'hui | ${formatDZD(s.todayRevenue)} | ${s.todayCount} |`)
  L.push(`| Ce mois | ${formatDZD(s.monthRevenue)} | ${s.monthCount} |`)
  L.push(`| 30 derniers jours | ${formatDZD(s.last30rev)} | |`)
  L.push(`| Total | ${formatDZD(s.totalRevenue)} | ${s.totalCount} |`)
  L.push(`\n- **Panier moyen** : ${formatDZD(s.avgOrder)}`)
  if (s.weekTrend !== null) L.push(`- **Tendance 7 jours** : ${s.weekTrend >= 0 ? "▲ +" : "▼ "}${s.weekTrend.toFixed(1)} % vs semaine précédente`)
  L.push("\n## Derniers 7 jours")
  s.dailyRev.forEach((d) => L.push(`- ${new Date(d.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit" })} : ${formatDZD(d.revenue)} (${d.count} vente${d.count > 1 ? "s" : ""})`))
  if (s.topProducts.length > 0) {
    L.push("\n## Top 5 produits")
    s.topProducts.forEach((p, i) => L.push(`${i + 1}. **${p.name}** — ${p.qty} vendus (${formatDZD(p.rev)})`))
  }
  return L.join("\n")
}

function reportInventory(ctx: AIContext, now: Date): string {
  const s = analyzeSales(ctx, now)
  const inv = analyzeInventory(ctx, now, s)
  const L: string[] = ["📦 **Rapport d'inventaire**\n"]
  L.push(`- **Produits** : ${inv.total}`)
  L.push(`- **Valeur du stock (coût)** : ${formatDZD(inv.totalStockValue)}`)
  L.push(`- **Valeur du stock (vente)** : ${formatDZD(inv.totalSellingValue)}`)
  L.push(`- **Mouvements 30 j** : ${inv.inCount} entrées / ${inv.outCount} sorties`)
  if (inv.outOfStock.length > 0) {
    L.push(`\n## 🔴 Ruptures (${inv.outOfStock.length})`)
    inv.outOfStock.slice(0, 15).forEach((p) => L.push(`- ${p.name}${p.sku ? ` (${p.sku})` : ""}`))
  }
  if (inv.soonOut.length > 0) {
    L.push(`\n## ⏳ Bientôt en rupture (< 7 jours)`)
    inv.soonOut.slice(0, 10).forEach((x) => L.push(`- ${x.p.name} : ${x.p.stock} restant(s), ~${Math.max(1, Math.ceil(x.daysLeft))} jour(s)`))
  }
  if (inv.lowStock.length > 0) {
    L.push(`\n## 🟡 Stock faible (${inv.lowStock.length})`)
    inv.lowStock.slice(0, 15).forEach((p) => L.push(`- ${p.name} : ${p.stock}/${p.min_stock}`))
  }
  if (inv.dormant.length > 0) {
    L.push(`\n## 💤 Sans vente depuis 30 jours (${inv.dormant.length})`)
    inv.dormant.slice(0, 8).forEach((p) => L.push(`- ${p.name} : ${p.stock} en stock`))
    L.push(`_Capital immobilisé : ${formatDZD(inv.dormantValue)}_`)
  }
  if (inv.overstocked.length > 0) {
    L.push(`\n## 🟢 Surstock (${inv.overstocked.length})`)
    inv.overstocked.slice(0, 5).forEach((p) => L.push(`- ${p.name} : ${p.stock} unités`))
  }
  if (inv.outOfStock.length + inv.lowStock.length + inv.soonOut.length === 0) L.push("\n✅ Aucun problème de stock détecté.")
  return L.join("\n")
}

function reportCustomers(ctx: AIContext, now: Date): string {
  const c = analyzeCustomers(ctx, now)
  const L: string[] = ["👥 **Rapport clients**\n"]
  if (c.total === 0) return L.join("\n") + "\nAucun client enregistré."
  L.push(`- **Clients** : ${c.total}`)
  L.push(`- **Actifs (30 j)** : ${c.active}`)
  L.push(`- **Points fidélité** : ${c.totalPoints}`)
  L.push(`- **Dépense moyenne** : ${formatDZD(c.avgSpent)}`)
  L.push("\n## Meilleurs clients")
  c.topCustomers.forEach((x, i) => L.push(`${i + 1}. **${x.name}** — ${formatDZD(x.spent)} (${x.orders} commande${x.orders > 1 ? "s" : ""}, ${x.points} pts)`))
  return L.join("\n")
}

function reportExpenses(ctx: AIContext, now: Date): string {
  const e = analyzeExpenses(ctx, now)
  const L: string[] = ["💰 **Rapport des dépenses**\n"]
  if (e.totalCount === 0) return L.join("\n") + "\nAucune dépense enregistrée."
  L.push(`- **Ce mois** : ${formatDZD(e.monthTotal)} (${e.monthCount} écriture${e.monthCount > 1 ? "s" : ""})`)
  L.push(`- **Total** : ${formatDZD(e.total)} (${e.totalCount} écritures)`)
  L.push("\n## Par catégorie")
  Object.entries(e.byCategory)
    .sort((a, b) => b[1] - a[1])
    .forEach(([cat, amt]) => L.push(`- **${cat}** : ${formatDZD(amt)} (${e.total > 0 ? ((amt / e.total) * 100).toFixed(1) : "0"} %)`))
  return L.join("\n")
}

function reportFinance(ctx: AIContext, now: Date): string {
  const s = analyzeSales(ctx, now)
  const e = analyzeExpenses(ctx, now)
  const p = analyzeProfit(s, e)
  const L: string[] = ["💼 **Bilan financier du mois**\n"]
  L.push("| Poste | Montant |", "|---|---|")
  L.push(`| Chiffre d'affaires | ${formatDZD(s.monthRevenue)} |`)
  L.push(`| Coût des produits vendus | − ${formatDZD(s.monthCost)} |`)
  L.push(`| **Marge brute** | ${formatDZD(p.gross)} |`)
  L.push(`| Dépenses | − ${formatDZD(e.monthTotal)} |`)
  L.push(`| **Bénéfice net** | ${formatDZD(p.net)} |`)
  L.push(`\n- **Marge brute** : ${p.grossMargin.toFixed(1)} %`)
  L.push(`- **Marge nette** : ${p.margin.toFixed(1)} %`)
  L.push("\n_Le coût est calculé avec le prix d'achat actuel de chaque produit._")
  return L.join("\n")
}

function reportFull(ctx: AIContext, now: Date): string {
  const s = analyzeSales(ctx, now)
  const inv = analyzeInventory(ctx, now, s)
  const c = analyzeCustomers(ctx, now)
  const e = analyzeExpenses(ctx, now)
  const p = analyzeProfit(s, e)
  const L: string[] = []
  L.push(`📊 **Rapport complet — ${ctx.storeName || "Mon Magasin"}**`)
  L.push(`_${now.toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}_\n`)
  L.push("## 📈 Ventes")
  L.push(`- **Aujourd'hui** : ${s.todayCount > 0 ? formatDZD(s.todayRevenue) : "aucune vente"} (${s.todayCount} commande${s.todayCount > 1 ? "s" : ""})`)
  L.push(`- **Ce mois** : ${formatDZD(s.monthRevenue)} (${s.monthCount} commandes)`)
  L.push(`- **Panier moyen** : ${formatDZD(s.avgOrder)}`)
  if (s.weekTrend !== null) L.push(`- **Tendance 7 jours** : ${s.weekTrend >= 0 ? "▲ +" : "▼ "}${s.weekTrend.toFixed(1)} %`)
  if (s.topProducts.length > 0) {
    L.push("\n**Top produits :**")
    s.topProducts.slice(0, 3).forEach((x, i) => L.push(`${i + 1}. **${x.name}** — ${x.qty} vendus`))
  }
  L.push("\n## 💰 Finances (mois)")
  L.push(`- **Marge brute** : ${formatDZD(p.gross)} (${p.grossMargin.toFixed(1)} %)`)
  L.push(`- **Dépenses** : ${formatDZD(e.monthTotal)}`)
  L.push(`- **Bénéfice net** : ${formatDZD(p.net)} (${p.margin.toFixed(1)} %)`)
  L.push("\n## 📦 Stock")
  L.push(`- **Produits** : ${inv.total} — valeur ${formatDZD(inv.totalStockValue)}`)
  L.push(`- **Ruptures** : ${inv.outOfStock.length} · **Stock faible** : ${inv.lowStock.length}`)
  L.push("\n## 👥 Clients")
  L.push(`- **Clients** : ${c.total} dont ${c.active} actifs (30 j)`)
  const tips = buildTips(ctx, now)
  L.push("\n---")
  L.push("## 💡 Conseils")
  L.push(tips.length > 0 ? tips.map((t) => `- ${t}`).join("\n") : "- Tout va bien, continuez ! 👍")
  return L.join("\n")
}

function reportTips(ctx: AIContext, now: Date): string {
  const tips = buildTips(ctx, now)
  return "💡 **Suggestions pour votre commerce**\n\n" + (tips.length > 0 ? tips.map((t) => `- ${t}`).join("\n") : "✅ Rien d'urgent : stock, ventes et marge sont corrects.")
}

function productCard(ctx: AIContext, p: Product, now: Date): string {
  const s = analyzeSales(ctx, now)
  const sold = s.byProduct.get(p.id)
  const margin = p.selling_price > 0 ? ((p.selling_price - p.cost_price) / p.selling_price) * 100 : 0
  const L = [`🏷️ **${p.name}**`]
  L.push(`- **Prix de vente** : ${formatDZD(p.selling_price)}`)
  L.push(`- **Prix d'achat** : ${formatDZD(p.cost_price)} (marge ${margin.toFixed(0)} %)`)
  L.push(`- **Stock** : ${p.stock}${p.stock <= 0 ? " 🔴 rupture" : p.stock <= p.min_stock ? ` 🟡 faible (seuil ${p.min_stock})` : ` (seuil ${p.min_stock})`}`)
  L.push(`- **Catégorie** : ${p.category || "—"}`)
  if (p.sku) L.push(`- **SKU** : \`${p.sku}\``)
  if (p.barcode) L.push(`- **Code-barres** : \`${p.barcode}\``)
  L.push(`- **Vendus (30 j)** : ${sold?.qty30 ?? 0} · **au total** : ${sold?.qty ?? 0}`)
  return L.join("\n")
}

// ───────────────────────── commandes ─────────────────────────

function parseAdd(text: string, ctx: AIContext): AIResult {
  let rest = cleanQuotes(text)

  // nom entre guillemets (prioritaire)
  let quoted: string | undefined
  const q = rest.match(/(?:^|[\s(:])(?:"([^"]{1,80})"|'([^']{1,80})')(?=[\s,.;:)]|$)/)
  if (q) {
    quoted = (q[1] ?? q[2]).trim()
    rest = rest.replace(q[0], " ")
  }

  const take = (re: RegExp): string | undefined => {
    const m = rest.match(re)
    if (!m) return undefined
    rest = rest.replace(m[0], " ")
    return m[1]
  }
  const kw = (words: string) => new RegExp(String.raw`(?:${words})\s*(?:de|d'|:|=|à|a)?\s*${NUM}`, "i")

  const costRaw = take(kw(String.raw`prix\s+d['e ]\s*achat|prix\s+de\s+revient|co[uû]t(?:\s+d['e ]\s*achat)?|achet[ée]e?s?\s+[àa]?|achat`))
  const minRaw = take(kw(String.raw`stock\s+min(?:imum|i)?|seuil(?:\s+d['e ]\s*alerte)?|alerte`))
  const stockRaw = take(kw(String.raw`stock(?:\s+initial)?|quantit[ée]|qt[ée]|qte`)) ?? take(new RegExp(String.raw`${NUM}\s*(?:unit[ée]s?|pi[eè]ces?|pcs)\b`, "i"))
  const priceRaw =
    take(kw(String.raw`prix(?:\s+de\s+vente)?|vendu(?:e)?s?|vente|pv`)) ??
    take(new RegExp(String.raw`\b[àa]\s+${NUM}\s*(?:da|dzd|dinars?)\b`, "i")) ??
    take(new RegExp(String.raw`\b${NUM}\s*(?:da|dzd|dinars?)\b`, "i"))

  let category = "Général"
  const catMatch = rest.match(/cat[ée]gorie\s*(?:de|:|=)?\s*(.+?)(?=\s*(?:,|;|$)|\s+(?:prix|stock|quantit|co[uû]t|seuil|achat|avec)\b)/i)
  if (catMatch) {
    category = catMatch[1].replace(/^["']+|["']+$/g, "").trim() || "Général"
    rest = rest.replace(catMatch[0], " ")
  }

  let name = quoted
  if (!name) {
    const stripped = rest.replace(
      /^.*?\b(?:ajout\w*|cr[ée]\w*|rajout\w*|nouveau|nouvel|nouvelle)\s+(?:(?:un|une|le|la|l'|nouveau|nouvel|nouvelle)\s+)*(?:produit|article)\s*(?:(?:nomm[ée]e?|appel[ée]e?|nom)\s*:?\s*|:\s*)?/i,
      ""
    )
    name = stripped
      .split(/[,;]/)[0]
      .replace(/\b(?:avec|au|à|a|pour|de|du)\s*$/i, "")
      .replace(/^["']+|["']+$/g, "")
      .trim()
  }

  const price = priceRaw ? parseNumber(priceRaw) : 0
  if (!name || name.length < 2) {
    return { text: `📝 Quel est le **nom** du produit ?\n\nExemple : *Ajoute un produit "Chemise", prix 2500, stock 20, catégorie Vêtements*` }
  }
  if (!(price > 0)) {
    return { text: `📝 Quel est le **prix de vente** de « ${name} » ?\n\nExemple : *Ajoute un produit "${name}", prix 2500, stock 20*` }
  }
  if (ctx.products.some((p) => norm(p.name) === norm(name!))) {
    return { text: `⚠️ Le produit « ${name} » existe déjà.\n\n_Pour ajouter du stock : "Ajoute 20 au stock de ${name}"._` }
  }

  const costGiven = costRaw ? parseNumber(costRaw) : undefined
  const cost = costGiven ?? Math.round(price * 0.6)
  const stock = stockRaw ? Math.max(0, Math.floor(parseNumber(stockRaw))) : 0
  const minStock = minRaw ? Math.max(0, Math.floor(parseNumber(minRaw))) : 5
  const used = new Set(ctx.products.map((p) => p.barcode).filter(Boolean))
  const product: NewProduct = {
    name, selling_price: price, cost_price: cost, stock, min_stock: minStock, category,
    sku: makeSku(category, ctx), barcode: ean13(used),
    image: "", images: [], notes: "", tags: [], status: "active",
  }
  return {
    text:
      `✅ **Produit ajouté !**\n\n**${name}**\n- Prix de vente : ${formatDZD(price)}\n- Prix d'achat : ${formatDZD(cost)}${costGiven === undefined ? " _(estimé à 60 % du prix de vente)_" : ""}\n- Stock initial : ${stock}\n- Seuil d'alerte : ${minStock}\n- Catégorie : ${category}\n- Code-barres : \`${product.barcode}\``,
    action: { type: "addProduct", product },
  }
}

function tryCommands(text: string, ctx: AIContext): AIResult | null {
  const n = norm(text)

  // ajouter du stock : « ajoute 20 au stock de X »
  let m = n.match(/(?:ajoute|rajoute|augmente)\w*\s+(\d+)\s*(?:unites?|pieces?|pcs)?\s*(?:au|en|dans le|sur le)\s+stock\s+(?:de|du|des|d')\s*(?:la |le |l'|les )?(?:produit |article )?(.+)/)
  if (m) return adjust(ctx, m[2], parseInt(m[1]), "add")
  m = n.match(/(?:reappro\w*|restock\w*)\s+(?:le |la |l'|les )?(?:produit |article )?(.+?)\s+(?:de|avec|\+)\s*(\d+)/)
  if (m) return adjust(ctx, m[1], parseInt(m[2]), "add")
  m = n.match(/(?:retire|enleve|diminue|reduis)\w*\s+(\d+)\s*(?:unites?|pieces?|pcs)?\s*(?:du|au|en)\s+stock\s+(?:de|du|des|d')\s*(?:la |le |l'|les )?(?:produit |article )?(.+)/)
  if (m) return adjust(ctx, m[2], -parseInt(m[1]), "add")

  // modifier prix / stock : « mets le prix de X à 3000 »
  m = n.match(/(?:mets?|met|change\w*|modifie\w*|fixe\w*|passe\w*)\s+(?:le\s+)?(prix(?:\s+de\s+vente)?|prix\s+d'achat|cout|stock)\s+(?:de|du|des|d')\s*(?:la |le |l'|les )?(?:produit |article )?(.+?)\s+(?:a|en|=|:)\s*(\d[\d\s.,]*)/)
  if (m) {
    const value = parseNumber(m[3])
    if (!(value >= 0)) return null
    if (m[1] === "stock") return adjust(ctx, m[2], Math.floor(value), "set")
    const field = /achat|cout/.test(m[1]) ? "cost_price" : "selling_price"
    const found = findProduct(ctx, m[2])
    if (!found.product) return { text: notFoundOrAmbiguous(found, m[2]) }
    const label = field === "cost_price" ? "Prix d'achat" : "Prix de vente"
    return {
      text: `✅ **${label}** de **${found.product.name}** : ${formatDZD(found.product[field])} → **${formatDZD(value)}**`,
      action: { type: "updateProduct", id: found.product.id, patch: { [field]: value } },
    }
  }

  // supprimer : toujours avec confirmation
  m = n.match(/(?:supprim|efface|retire|enleve)\w*\s+(?:le |la |l'|un |une )?(?:produit|article)\s*(?:nomme\s*)?(.+)/)
  if (m) {
    const target = m[1].replace(/^(?:id|numero|n°?)\s*/, "").trim()
    const byId = /^\d+$/.test(target) ? ctx.products.find((p) => p.id === parseInt(target)) : undefined
    const found = byId ? { product: byId, candidates: [byId] } : findProduct(ctx, target)
    if (!found.product) return { text: notFoundOrAmbiguous(found, target) }
    const p = found.product
    return {
      text: `⚠️ Supprimer définitivement **${p.name}** (stock : ${p.stock}) ?\n\nRépondez **oui** pour confirmer ou **non** pour annuler.`,
      action: { type: "deleteProduct", id: p.id },
      confirm: true,
      doneText: `🗑️ **${p.name}** a été supprimé.`,
    }
  }

  // code-barres
  m = n.match(/(?:genere|cree|fais|regenere|nouveau)\w*\s*(?:un |le )?(?:nouveau )?(?:code[- ]?barres?|barcode)\s*(?:pour|du|de|d')?\s*(?:le |la |l')?(?:produit )?(.*)/)
  if (m) {
    const used = new Set(ctx.products.map((p) => p.barcode).filter(Boolean))
    const target = m[1].trim()
    if (!target) return { text: `🔳 Code-barres généré : \`${ean13(used)}\`\n\n_Dites « Génère un code-barres pour [produit] » pour l'enregistrer sur un produit._` }
    const found = findProduct(ctx, target)
    if (!found.product) return { text: notFoundOrAmbiguous(found, target) }
    const p = found.product
    const barcode = ean13(used)
    const base = { type: "updateProduct" as const, id: p.id, patch: { barcode } }
    if (p.barcode) {
      return {
        text: `⚠️ **${p.name}** a déjà le code-barres \`${p.barcode}\`.\nLe remplacer par \`${barcode}\` ? (les étiquettes déjà imprimées ne fonctionneront plus)\n\nRépondez **oui** ou **non**.`,
        action: base, confirm: true, doneText: `✅ Nouveau code-barres de **${p.name}** : \`${barcode}\``,
      }
    }
    return { text: `✅ Code-barres de **${p.name}** : \`${barcode}\``, action: base }
  }

  // ajout de produit
  if (/\b(ajout\w*|cree\w*|creer|rajout\w*|nouveau|nouvelle|nouvel)\b.*\b(produit|article)\b/.test(n)) return parseAdd(text, ctx)

  return null
}

function adjust(ctx: AIContext, nameQuery: string, qty: number, mode: "add" | "set"): AIResult {
  const found = findProduct(ctx, nameQuery)
  if (!found.product) return { text: notFoundOrAmbiguous(found, nameQuery) }
  const p = found.product
  const delta = mode === "set" ? qty - p.stock : qty
  if (delta === 0) return { text: `ℹ️ **${p.name}** a déjà un stock de ${p.stock}.` }
  const after = p.stock + delta
  if (after < 0) return { text: `❌ Impossible : **${p.name}** n'a que ${p.stock} en stock, on ne peut pas en retirer ${Math.abs(delta)}.` }
  return {
    text: `✅ Stock de **${p.name}** : ${p.stock} → **${after}** (${delta > 0 ? "+" : ""}${delta})`,
    action: { type: "adjustStock", id: p.id, delta, reason: "Assistant IA" },
  }
}

const HELP =
  `🤖 **Assistant IA**\n\nVoici ce que je sais faire :\n\n## 📊 Analyses\n` +
  `- "Rapport complet", "Rapport ventes", "Rapport stock", "Bilan financier"\n- "Top clients", "Produits les plus vendus"\n- "Quels produits sont en rupture ?"\n- "Suggestions"\n\n## 📝 Gestion\n` +
  `- "Ajoute un produit "Chemise", prix 2500, stock 20, catégorie Vêtements"\n- "Ajoute 10 au stock de Chemise"\n- "Mets le prix de Chemise à 3000"\n- "Supprime le produit Chemise" (avec confirmation)\n- "Génère un code-barres pour Chemise"\n\n## 🔎 Infos produit\n- "Prix de Chemise", "Stock de Chemise"`

export async function processMessage(message: string, ctx: AIContext): Promise<AIResult> {
  const now = new Date()
  const n = norm(message)
  if (!n) return { text: HELP }

  // 1) commandes qui modifient les données
  const cmd = tryCommands(message, ctx)
  if (cmd) return cmd

  // 2) rapports et analyses
  const has = (re: RegExp) => re.test(n)
  const wantsReport = has(/\b(rapport|analyse\w*|bilan|resume|statistiques?|stats?|synthese)\b/)
  if (has(/\b(top|meilleurs?)\s+clients?\b/) || (wantsReport && has(/\bclients?\b/))) return { text: reportCustomers(ctx, now) }
  if (wantsReport && has(/\bdepenses?\b/)) return { text: reportExpenses(ctx, now) }
  if (has(/\b(benefices?|profits?|marge|finances?|financier|tresorerie|rentabilite)\b/)) return { text: reportFinance(ctx, now) }
  if (has(/\b(plus vendus?|meilleures? ventes?|top produits?|meilleurs? produits?)\b/) || (wantsReport && has(/\b(ventes?|chiffre d'affaires|ca|commandes?)\b/))) return { text: reportSales(ctx, now) }
  if (has(/\b(rupture|ruptures|stock faible|a reapprovisionner|reapprovisionner|etat du stock|inventaire)\b/) || (wantsReport && has(/\bstock\b/))) return { text: reportInventory(ctx, now) }
  if (has(/\b(suggestions?|conseils?|idees?|ameliorer|recommand\w*)\b/)) return { text: reportTips(ctx, now) }
  if (wantsReport) return { text: reportFull(ctx, now) }

  // 3) question sur un produit précis : « prix de X », « stock de X », ou simplement son nom
  const ask = n.match(/(?:prix|stock|combien)\s+(?:de|du|des|d'|en stock de)?\s*(?:la |le |l'|les )?(?:produit |article )?(.+)/)
  if (ask) {
    const f = findProduct(ctx, ask[1])
    if (f.product) return { text: productCard(ctx, f.product, now) }
    if (f.candidates.length > 1) return { text: notFoundOrAmbiguous(f, ask[1]) }
  }
  const byName = [...ctx.products].sort((a, b) => b.name.length - a.name.length).find((p) => {
    const pn = norm(p.name)
    return pn.length >= 3 && new RegExp(`(^|[^\\p{L}\\p{N}])${pn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "u").test(n)
  })
  if (byName) return { text: productCard(ctx, byName, now) }

  // message très court = probablement un nom de produit (« coca »)
  if (n.split(" ").length <= 4 && n.length >= 3) {
    const f = findProduct(ctx, n)
    if (f.product) return { text: productCard(ctx, f.product, now) }
    if (f.candidates.length > 1) return { text: notFoundOrAmbiguous(f, n) }
  }

  // 4) conversation
  if (has(/\b(bonjour|salut|hello|bonsoir|salam|cc)\b/)) {
    const s = analyzeSales(ctx, now)
    const inv = analyzeInventory(ctx, now, s)
    return {
      text: `👋 Bonjour ! Voici l'essentiel d'aujourd'hui :\n\n- 💰 Ventes du jour : ${formatDZD(s.todayRevenue)} (${s.todayCount})\n- 📦 Produits : ${inv.total}\n- 🔴 Ruptures : ${inv.outOfStock.length}\n- 🟡 Stocks faibles : ${inv.lowStock.length}\n\n_Dites « aide » pour voir tout ce que je sais faire._`,
    }
  }
  if (has(/\b(merci|thanks|parfait|super)\b/)) return { text: "Avec plaisir ! 😊" }
  if (has(/\b(affiche|montre|combien)\b/)) return { text: reportFull(ctx, now) }
  return { text: HELP }
}
