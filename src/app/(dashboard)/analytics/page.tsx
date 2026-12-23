"use client"

import { useData } from "@/lib/store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useMemo } from "react"
import { SalesPeriods } from "@/components/sales-periods"
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area,
} from "recharts"

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#A28DFF", "#FF6B6B", "#4ECDC4", "#45B7D1"]

function fmtDZD(n: number) {
  return n.toLocaleString("fr-DZ", { style: "currency", currency: "DZD", minimumFractionDigits: 0 })
}

export default function AnalyticsPage() {
  const { products, sales, inventory, categories, warehouses } = useData()

  // 1. Évolution du stock dans le temps (Line Chart)
  const stockEvolution = useMemo(() => {
    const sorted = [...inventory].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    const map = new Map<string, { date: string; stock: number }>()
    let running = products.reduce((s, p) => s + p.stock, 0)
    const today = new Date().toISOString().split("T")[0]
    map.set(today, { date: new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "short" }), stock: running })
    for (const m of sorted) {
      const key = m.date.split("T")[0]
      running += m.type === "in" ? m.quantity : -m.quantity
      map.set(key, { date: new Date(m.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }), stock: Math.max(0, running) })
    }
    return Array.from(map.values()).slice(-30)
  }, [inventory, products])

  // 2. Entrées vs sorties (Bar Chart - last 7 days)
  const movements7d = useMemo(() => {
    const days: { name: string; entrees: number; sorties: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = d.toISOString().split("T")[0]
      const dayMoves = inventory.filter((m) => m.date.startsWith(key))
      days.push({
        name: d.toLocaleDateString("fr-FR", { weekday: "short" }),
        entrees: dayMoves.filter((m) => m.type === "in").reduce((s, m) => s + m.quantity, 0),
        sorties: dayMoves.filter((m) => m.type === "out").reduce((s, m) => s + m.quantity, 0),
      })
    }
    return days
  }, [inventory])

  // 3. Répartition par catégorie (Pie Chart)
  const categoryDist = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of products) {
      map.set(p.category, (map.get(p.category) || 0) + p.stock)
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }))
  }, [products])

  // 4. Produits les plus vendus (Horizontal Bar)
  const bestSellers = useMemo(() => {
    const map = new Map<string, { name: string; qty: number }>()
    for (const s of sales) {
      for (const item of s.items) {
        const existing = map.get(item.name) || { name: item.name, qty: 0 }
        existing.qty += item.quantity
        map.set(item.name, existing)
      }
    }
    return Array.from(map.values()).sort((a, b) => b.qty - a.qty).slice(0, 10)
  }, [sales])

  // 5. Produits en rupture / stock faible (KPI)
  const outOfStockCount = products.filter((p) => p.stock <= 0).length
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= p.min_stock).length
  const healthyCount = products.filter((p) => p.stock > p.min_stock).length
  const stockKpi = [
    { name: "En rupture", value: outOfStockCount, color: "text-red-500", bg: "bg-red-50 dark:bg-red-950/30" },
    { name: "Stock faible", value: lowStockCount, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-950/30" },
    { name: "Stock sain", value: healthyCount, color: "text-green-500", bg: "bg-green-50 dark:bg-green-950/30" },
  ]
  const totalStock = products.length
  const stockScore = totalStock > 0 ? Math.round((healthyCount / totalStock) * 100) : 0

  // 6. Valeur du stock (Area Chart)
  const stockValue = useMemo(() => {
    const sorted = [...inventory].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    const map = new Map<string, { date: string; value: number }>()
    let currentValue = products.reduce((s, p) => s + p.cost_price * p.stock, 0)
    const today = new Date().toISOString().split("T")[0]
    map.set(today, { date: new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "short" }), value: currentValue })
    for (const m of sorted) {
      const key = m.date.split("T")[0]
      const product = products.find((p) => p.id === m.productId)
      if (product) {
        currentValue += m.type === "in" ? product.cost_price * m.quantity : -product.cost_price * m.quantity
      }
      map.set(key, { date: new Date(m.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }), value: Math.max(0, currentValue) })
    }
    return Array.from(map.values()).slice(-30)
  }, [inventory, products])

  // 7. Stock par entrepôt (Stacked Bar - using warehouse zone utilization)
  const warehouseData = useMemo(() => {
    return warehouses.map((w) => {
      const used = w.zones.reduce((s, z) => s + z.used, 0)
      const capacity = w.zones.reduce((s, z) => s + z.capacity, 0)
      return {
        name: w.name,
        Utilisé: used,
        Disponible: capacity - used,
      }
    })
  }, [warehouses])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Analyses & Statistiques</h2>
        <p className="text-muted-foreground mt-1">Visualisez tous vos indicateurs clés en un coup d&apos;œil</p>
      </div>

      <SalesPeriods />

      {/* 5 - KPI Cards: Produits en rupture ou stock faible */}
      <Card className="bg-card/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="text-xl">⚠️</span> État des stocks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            {stockKpi.map((k) => (
              <div key={k.name} className={`rounded-xl p-4 ${k.bg} border`}>
                <p className="text-sm text-muted-foreground">{k.name}</p>
                <p className={`text-3xl font-bold mt-1 ${k.color}`}>{k.value}</p>
              </div>
            ))}
            <div className="rounded-xl p-4 bg-blue-50 dark:bg-blue-950/30 border">
              <p className="text-sm text-muted-foreground">Score de santé</p>
              <p className="text-3xl font-bold mt-1 text-blue-500">{stockScore}%</p>
              <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${stockScore}%` }} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 1 + 6: Line + Area charts side by side */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="text-xl">📊</span> Évolution du stock
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stockEvolution}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{ borderRadius: "12px", border: "1px solid hsl(var(--border))", background: "hsl(var(--popover))" }}
                    formatter={(value) => [`${Number(value)} unités`, "Stock"]}
                  />
                  <Line type="monotone" dataKey="stock" stroke="#3b82f6" strokeWidth={2} dot={false} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="text-xl">💰</span> Valeur du stock
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stockValue}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{ borderRadius: "12px", border: "1px solid hsl(var(--border))", background: "hsl(var(--popover))" }}
                    formatter={(value) => [fmtDZD(Number(value)), "Valeur"]}
                  />
                  <Area type="monotone" dataKey="value" stroke="#10b981" fill="#10b981" fillOpacity={0.15} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2 + 7: Bar charts side by side */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="text-xl">📈</span> Entrées vs Sorties (7 jours)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={movements7d}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{ borderRadius: "12px", border: "1px solid hsl(var(--border))", background: "hsl(var(--popover))" }}
                  />
                  <Legend />
                  <Bar dataKey="entrees" name="Entrées" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="sorties" name="Sorties" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="text-xl">📦</span> Stock par entrepôt
            </CardTitle>
          </CardHeader>
          <CardContent>
            {warehouseData.length === 0 ? (
              <div className="h-72 flex items-center justify-center text-muted-foreground text-sm">
                Aucun entrepôt configuré
              </div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={warehouseData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <Tooltip
                      contentStyle={{ borderRadius: "12px", border: "1px solid hsl(var(--border))", background: "hsl(var(--popover))" }}
                    />
                    <Legend />
                    <Bar dataKey="Utilisé" name="Utilisé" fill="#3b82f6" stackId="a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Disponible" name="Disponible" fill="#e5e7eb" stackId="a" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 3 + 4: Pie + Horizontal bar side by side */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="text-xl">🥧</span> Répartition par catégorie
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categoryDist.length === 0 ? (
              <div className="h-72 flex items-center justify-center text-muted-foreground text-sm">
                Aucun produit
              </div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryDist}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={3}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                    >
                      {categoryDist.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ borderRadius: "12px", border: "1px solid hsl(var(--border))", background: "hsl(var(--popover))" }}
                      formatter={(value) => [`${Number(value)} unités`, "Quantité"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="text-xl">🏆</span> Produits les plus vendus
            </CardTitle>
          </CardHeader>
          <CardContent>
            {bestSellers.length === 0 ? (
              <div className="h-72 flex items-center justify-center text-muted-foreground text-sm">
                Aucune vente pour le moment
              </div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bestSellers} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis type="number" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={120} className="text-muted-foreground" />
                    <Tooltip
                      contentStyle={{ borderRadius: "12px", border: "1px solid hsl(var(--border))", background: "hsl(var(--popover))" }}
                      formatter={(value) => [`${Number(value)} vendu(s)`, "Quantité"]}
                    />
                    <Bar dataKey="qty" fill="#a78bfa" radius={[0, 4, 4, 0]} label={{ position: "right", fontSize: 11 }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Summary metrics footer */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="bg-card/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total produits</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{products.length}</p></CardContent>
        </Card>
        <Card className="bg-card/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Catégories</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{categories.length}</p></CardContent>
        </Card>
        <Card className="bg-card/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Mouvements de stock</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{inventory.length}</p></CardContent>
        </Card>
        <Card className="bg-card/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Ventes totales</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{sales.length}</p></CardContent>
        </Card>
      </div>
    </div>
  )
}
