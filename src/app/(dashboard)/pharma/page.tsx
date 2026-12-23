"use client"

import { useData } from "@/lib/store"
import { PharmaAlertsCard } from "@/components/pharma-alerts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Pill, AlertTriangle, XCircle, DollarSign, TrendingUp, ShoppingCart } from "lucide-react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis, PieChart, Pie, Cell } from "recharts"

export default function PharmaDashboard() {
  const { pharmaStock, pharmaVentes } = useData()

  // Calculs KPI
  const totalStock = pharmaStock.length
  
  const now = new Date()
  const ninetyDaysFromNow = new Date()
  ninetyDaysFromNow.setDate(now.getDate() + 90)
  
  const expiingSoon = pharmaStock.filter(p => {
    const expDate = new Date(p.dateExpiration)
    return expDate > now && expDate <= ninetyDaysFromNow
  }).length
  
  const expired = pharmaStock.filter(p => new Date(p.dateExpiration) < now).length
  
  const stockValue = pharmaStock.reduce((acc, p) => acc + (p.quantite * p.prixVente), 0)
  
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  
  const todaySales = pharmaVentes
    .filter(v => new Date(v.date) >= todayStart)
    .reduce((acc, v) => acc + v.total, 0)

  // Données pour le graphique Ventes (30 derniers jours)
  const salesData = []
  for (let i = 29; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().split('T')[0]
    
    const dayTotal = pharmaVentes
      .filter(v => v.date.startsWith(dateStr))
      .reduce((sum, v) => sum + v.total, 0)
      
    salesData.push({
      date: d.toLocaleDateString("fr-FR", { day: '2-digit', month: '2-digit' }),
      total: dayTotal
    })
  }

  // Données pour le graphique Top Ventes
  const productSales: Record<string, number> = {}
  pharmaVentes.forEach(v => {
    v.items.forEach(item => {
      productSales[item.nom] = (productSales[item.nom] || 0) + item.quantite
    })
  })
  
  const topProducts = Object.entries(productSales)
    .map(([name, count]) => ({ name: name.substring(0, 15) + (name.length > 15 ? '...' : ''), ventes: count }))
    .sort((a, b) => b.ventes - a.ventes)
    .slice(0, 5)

  // Données pour Formes
  const formeDataCount: Record<string, number> = {}
  pharmaStock.forEach(p => {
    const f = p.forme || 'Autre'
    formeDataCount[f] = (formeDataCount[f] || 0) + p.quantite
  })
  
  const formeData = Object.entries(formeDataCount)
    .map(([name, value]) => ({ name: name.split(' ')[0], value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 4)
    
  const COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6']

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Tableau de bord Pharmacie</h2>
        <p className="text-muted-foreground mt-1">Vue d&apos;ensemble de votre stock de médicaments et des ventes.</p>
      </div>

      <PharmaAlertsCard />

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
        <Card className="bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Réf. en stock</CardTitle>
            <Pill className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStock}</div>
          </CardContent>
        </Card>
        
        <Card className="bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Proche Exp.</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-500">{expiingSoon}</div>
            <p className="text-xs text-muted-foreground">&lt; 90 jours</p>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Expirés</CardTitle>
            <XCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{expired}</div>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Valeur Stock</CardTitle>
            <DollarSign className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stockValue.toLocaleString("fr-FR")} DA</div>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Ventes (J)</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">{todaySales.toLocaleString("fr-FR")} DA</div>
          </CardContent>
        </Card>
        
        <Card className="bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Tickets (J)</CardTitle>
            <ShoppingCart className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pharmaVentes.filter(v => new Date(v.date) >= todayStart).length}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 bg-card/50">
          <CardHeader>
            <CardTitle>Ventes (30 jours)</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesData}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#88888833" />
                <XAxis dataKey="date" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value} DA`} />
                <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Area type="monotone" dataKey="total" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorTotal)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="col-span-3 bg-card/50">
          <CardHeader>
            <CardTitle>Top Médicaments</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            {topProducts.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical" margin={{ top: 0, right: 0, left: 40, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#88888833" />
                  <XAxis type="number" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis dataKey="name" type="category" stroke="#888888" fontSize={10} tickLine={false} axisLine={false} />
                  <RechartsTooltip cursor={{fill: '#88888811'}} contentStyle={{ borderRadius: '8px', border: 'none' }} />
                  <Bar dataKey="ventes" fill="#ec4899" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                Aucune vente enregistrée
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="col-span-1 bg-card/50">
          <CardHeader>
            <CardTitle>Répartition par Forme</CardTitle>
          </CardHeader>
          <CardContent className="h-[250px]">
            {formeData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={formeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {formeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                Aucun stock
              </div>
            )}
            {formeData.length > 0 && (
              <div className="flex justify-center gap-4 flex-wrap mt-2">
                {formeData.map((entry, index) => (
                  <div key={entry.name} className="flex items-center gap-1.5 text-xs">
                    <div className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                    <span className="text-muted-foreground">{entry.name}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
