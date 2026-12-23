import type { Sale, Product, Expense } from "@/lib/store"

export type PeriodMode = "day" | "week" | "month"

export type Bucket = {
  key: string
  label: string
  revenue: number
  count: number
  items: number
  cost: number
  expenses: number
}

const pad = (n: number) => String(n).padStart(2, "0")
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Lundi (local) de la semaine de d */
function weekStart(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

function keyOf(d: Date, mode: PeriodMode) {
  if (mode === "day") return dayKey(d)
  if (mode === "week") return dayKey(weekStart(d))
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

const COUNT: Record<PeriodMode, number> = { day: 30, week: 12, month: 12 }

/** Revenus, ventes, articles, coût et dépenses regroupés par jour (30 j), semaine (12) ou mois (12). */
export function buildBuckets(sales: Sale[], products: Product[], expenses: Expense[], mode: PeriodMode, now = new Date()): Bucket[] {
  const buckets: Bucket[] = []
  const index = new Map<string, Bucket>()
  for (let i = COUNT[mode] - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    if (mode === "day") d.setDate(d.getDate() - i)
    else if (mode === "week") d.setDate(d.getDate() - i * 7)
    else d.setMonth(d.getMonth() - i, 1)
    const key = keyOf(d, mode)
    const label =
      mode === "month"
        ? d.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" })
        : mode === "week"
        ? `Sem. ${weekStart(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}`
        : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })
    const b: Bucket = { key, label, revenue: 0, count: 0, items: 0, cost: 0, expenses: 0 }
    buckets.push(b)
    index.set(key, b)
  }
  const costOf = new Map(products.map((p) => [p.id, p.cost_price]))
  for (const s of sales) {
    const d = new Date(s.date)
    if (isNaN(d.getTime())) continue
    const b = index.get(keyOf(d, mode))
    if (!b) continue
    b.revenue += s.total - s.discount
    b.count += 1
    for (const it of s.items) {
      b.items += it.quantity
      b.cost += (costOf.get(it.productId) ?? 0) * it.quantity
    }
  }
  for (const e of expenses) {
    const d = new Date(e.date)
    if (isNaN(d.getTime())) continue
    const b = index.get(keyOf(d, mode))
    if (b) b.expenses += e.amount
  }
  return buckets
}
