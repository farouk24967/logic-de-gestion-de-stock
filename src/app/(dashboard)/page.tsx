"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useData } from "@/lib/store"
import { DollarSign, Package, ShoppingCart, TrendingUp, Users, Truck, AlertTriangle, TrendingDown, BarChart3 } from "lucide-react"
import { useMemo } from "react"

function fmtDZD(n: number) {
  return n.toLocaleString("fr-DZ", { style: "currency", currency: "DZD", minimumFractionDigits: 2 })
}

export default function DashboardPage() {
  const { products, customers, sales, suppliers, expenses, inventory } = useData()

  const today = new Date().toISOString().split("T")[0]
  const thisMonth = new Date().getMonth()
  const thisYear = new Date().getFullYear()

  const todaySales = sales.filter((s) => s.date.startsWith(today))
  const monthSales = sales.filter((s) => {
    const d = new Date(s.date)
    return d.getMonth() === thisMonth && d.getFullYear() === thisYear
  })
  const yearSales = sales.filter((s) => new Date(s.date).getFullYear() === thisYear)

  const todayRevenue = todaySales.reduce((s, sale) => s + sale.total, 0)
  const monthRevenue = monthSales.reduce((s, sale) => s + sale.total, 0)
  const yearRevenue = yearSales.reduce((s, sale) => s + sale.total, 0)
  const totalRevenue = sales.reduce((s, sale) => s + sale.total, 0)
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0)
  const totalProfit = totalRevenue - totalExpenses

  const inventoryValue = products.reduce((s, p) => s + p.cost_price * p.stock, 0)
  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= p.min_stock)
  const outOfStock = products.filter((p) => p.stock <= 0)

  const bestSellers = useMemo(() => {
    const map = new Map<number, { name: string; qty: number; revenue: number }>()
    sales.forEach((s) => s.items.forEach((item) => {
      const existing = map.get(item.productId) || { name: item.name, qty: 0, revenue: 0 }
      existing.qty += item.quantity
      existing.revenue += item.price * item.quantity
      map.set(item.productId, existing)
    }))
    return Array.from(map.values()).sort((a, b) => b.qty - a.qty).slice(0, 5)
  }, [sales])

  const weeklySales = useMemo(() => {
    const week: { day: string; total: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = d.toISOString().split("T")[0]
      const total = sales.filter((s) => s.date.startsWith(key)).reduce((s_, sale) => s_ + sale.total, 0)
      week.push({ day: d.toLocaleDateString("fr-FR", { weekday: "short" }), total })
    }
    return week
  }, [sales])

  const maxWeek = Math.max(...weeklySales.map((w) => w.total), 1)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Tableau de Bord</h2>
        <p className="text-muted-foreground mt-1">{new Date().toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
      </div>

      {/* Top metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Revenu Aujourd'hui" value={fmtDZD(todayRevenue)} change={`${todaySales.length} vente(s)`} icon={<DollarSign className="h-4 w-4" />} />
        <MetricCard title="Revenu du Mois" value={fmtDZD(monthRevenue)} change={`${monthSales.length} vente(s)`} icon={<TrendingUp className="h-4 w-4" />} />
        <MetricCard title="Revenu Annuel" value={fmtDZD(yearRevenue)} change={`${yearSales.length} vente(s)`} icon={<BarChart3 className="h-4 w-4" />} />
        <MetricCard title="Bénéfice Net" value={fmtDZD(totalProfit)} change={totalExpenses > 0 ? `Dépenses: ${fmtDZD(totalExpenses)}` : "Aucune dépense"} icon={<TrendingDown className="h-4 w-4" />} />
      </div>

      {/* Second row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <MetricCard title="Produits" value={products.length.toString()} change={`${lowStock.length} faible, ${outOfStock.length} rupture`} icon={<Package className="h-4 w-4" />} />
        <MetricCard title="Ventes" value={sales.length.toString()} change={`${monthSales.length} ce mois`} icon={<ShoppingCart className="h-4 w-4" />} />
        <MetricCard title="Clients" value={customers.length.toString()} change={`${customers.filter((c) => { const d = new Date(c.lastPurchase); const now = new Date(); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() }).length} actifs`} icon={<Users className="h-4 w-4" />} />
        <MetricCard title="Fournisseurs" value={suppliers.length.toString()} change="Tous" icon={<Truck className="h-4 w-4" />} />
        <MetricCard title="Valeur Stock" value={fmtDZD(inventoryValue)} change={`${products.reduce((s, p) => s + p.stock, 0)} unités`} icon={<Package className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        {/* Weekly chart */}
        <Card className="col-span-4 bg-card/50">
          <CardHeader><CardTitle>Revenus Hebdomadaires</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-end justify-between gap-2 h-40">
              {weeklySales.map((w) => (
                <div key={w.day} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs text-muted-foreground">{w.total > 0 ? fmtDZD(w.total).replace(",00 DA", " DA") : ""}</span>
                  <div className="w-full rounded-md bg-primary/20 relative" style={{ height: `${(w.total / maxWeek) * 100}%` }}>
                    <div className="absolute bottom-0 w-full rounded-md bg-primary transition-all" style={{ height: `${(w.total / maxWeek) * 100}%` }} />
                  </div>
                  <span className="text-xs text-muted-foreground">{w.day}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Best sellers & alerts */}
        <Card className="col-span-3 bg-card/50">
          <CardHeader><CardTitle>Meilleures Ventes</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {bestSellers.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune vente pour le moment</p>
            ) : (
              bestSellers.map((item, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-muted-foreground w-5">#{i + 1}</span>
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.qty} vendu(s)</p>
                    </div>
                  </div>
                  <span className="text-sm font-medium">{fmtDZD(item.revenue)}</span>
                </div>
              ))
            )}
            {(lowStock.length > 0 || outOfStock.length > 0) && (
              <div className="border-t pt-3 mt-3 space-y-2">
                {lowStock.slice(0, 3).map((p) => (
                  <div key={p.id} className="flex items-center gap-2 text-sm text-amber-500">
                    <AlertTriangle size={14} />
                    <span>{p.name}: {p.stock} en stock (min: {p.min_stock})</span>
                  </div>
                ))}
                {outOfStock.slice(0, 3).map((p) => (
                  <div key={p.id} className="flex items-center gap-2 text-sm text-red-500">
                    <AlertTriangle size={14} />
                    <span>{p.name}: RUPTURE DE STOCK</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent sales */}
      <Card className="bg-card/50">
        <CardHeader><CardTitle>Ventes Récentes</CardTitle></CardHeader>
        <CardContent className="p-0">
          {sales.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground text-sm">Aucune vente</div>
          ) : (
            <div className="divide-y">
              {[...sales].reverse().slice(0, 8).map((sale) => (
                <div key={sale.id} className="flex items-center justify-between p-3 hover:bg-muted/30">
                  <div>
                    <p className="text-sm font-medium">Vente #{sale.id}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(sale.date).toLocaleDateString("fr-FR")} · {sale.items.length} article(s) · {sale.paymentMethod === "cash" ? "Espèces" : sale.paymentMethod === "card" ? "Carte" : "Mobile"}
                    </p>
                  </div>
                  <span className="font-bold">{fmtDZD(sale.total)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function MetricCard({ title, value, change, icon }: { title: string; value: string; change: string; icon: React.ReactNode }) {
  return (
    <Card className="bg-card/50 backdrop-blur border-border/50 hover:bg-card/80 transition-colors">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{change}</p>
      </CardContent>
    </Card>
  )
}
