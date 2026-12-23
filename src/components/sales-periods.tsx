"use client"

import { useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useData } from "@/lib/store"
import { buildBuckets, type PeriodMode } from "@/lib/periods"
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts"
import { TrendingUp, TrendingDown } from "lucide-react"

const money = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} DA`
const TABS: { id: PeriodMode; label: string; current: string; prev: string }[] = [
  { id: "day", label: "Par jour", current: "Aujourd'hui", prev: "hier" },
  { id: "week", label: "Par semaine", current: "Cette semaine", prev: "la semaine dernière" },
  { id: "month", label: "Par mois", current: "Ce mois", prev: "le mois dernier" },
]

function Delta({ cur, prev, label }: { cur: number; prev: number; label: string }) {
  if (prev <= 0) return <span className="text-xs text-muted-foreground">— vs {label}</span>
  const pct = ((cur - prev) / prev) * 100
  const up = pct >= 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${up ? "text-emerald-600" : "text-red-600"}`}>
      <Icon size={12} />
      {up ? "+" : ""}{pct.toFixed(0)} % vs {label}
    </span>
  )
}

export function SalesPeriods() {
  const { sales, products, expenses } = useData()
  const [mode, setMode] = useState<PeriodMode>("day")
  const tab = TABS.find((t) => t.id === mode)!
  const buckets = useMemo(() => buildBuckets(sales, products, expenses, mode), [sales, products, expenses, mode])
  const cur = buckets[buckets.length - 1]
  const prev = buckets[buckets.length - 2]
  const profit = (b: typeof cur) => b.revenue - b.cost - b.expenses
  const total = buckets.reduce((a, b) => ({ revenue: a.revenue + b.revenue, count: a.count + b.count }), { revenue: 0, count: 0 })

  const kpis = [
    { title: `Revenu — ${tab.current}`, value: money(cur.revenue), c: cur.revenue, p: prev.revenue },
    { title: "Ventes (commandes)", value: String(cur.count), c: cur.count, p: prev.count },
    { title: "Articles vendus", value: String(cur.items), c: cur.items, p: prev.items },
    { title: "Panier moyen", value: money(cur.count ? cur.revenue / cur.count : 0), c: cur.count ? cur.revenue / cur.count : 0, p: prev.count ? prev.revenue / prev.count : 0 },
    { title: "Bénéfice net", value: money(profit(cur)), c: profit(cur), p: profit(prev) },
  ]

  return (
    <Card className="bg-card/50">
      <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
        <CardTitle>Revenus et ventes</CardTitle>
        <div className="inline-flex rounded-lg border p-0.5 bg-muted/40">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setMode(t.id)}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors ${mode === t.id ? "bg-background shadow-sm font-medium" : "text-muted-foreground hover:text-foreground"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {kpis.map((k) => (
            <div key={k.title} className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">{k.title}</p>
              <p className="text-lg font-bold mt-1 tabular-nums">{k.value}</p>
              <Delta cur={k.c} prev={k.p} label={tab.prev} />
            </div>
          ))}
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={buckets}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" fontSize={11} interval={mode === "day" ? 2 : 0} />
              <YAxis fontSize={11} width={60} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
              <Tooltip formatter={(v) => money(Number(v))} />
              <Bar dataKey="revenue" name="Revenu" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-muted-foreground text-xs">
                <th className="text-left py-2 font-medium">Période</th>
                <th className="text-right font-medium">Ventes</th>
                <th className="text-right font-medium">Articles</th>
                <th className="text-right font-medium">Revenu</th>
                <th className="text-right font-medium">Dépenses</th>
                <th className="text-right font-medium">Bénéfice net</th>
              </tr>
            </thead>
            <tbody>
              {[...buckets].reverse().map((b) => (
                <tr key={b.key} className="border-b border-border/50">
                  <td className="py-1.5">{b.label}</td>
                  <td className="text-right tabular-nums">{b.count}</td>
                  <td className="text-right tabular-nums">{b.items}</td>
                  <td className="text-right tabular-nums">{money(b.revenue)}</td>
                  <td className="text-right tabular-nums">{money(b.expenses)}</td>
                  <td className={`text-right tabular-nums ${profit(b) < 0 ? "text-red-600" : ""}`}>{money(profit(b))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="py-2">Total affiché</td>
                <td className="text-right tabular-nums">{total.count}</td>
                <td />
                <td className="text-right tabular-nums">{money(total.revenue)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">Bénéfice net = revenu − coût d&apos;achat des produits vendus − dépenses de la période.</p>
      </CardContent>
    </Card>
  )
}
