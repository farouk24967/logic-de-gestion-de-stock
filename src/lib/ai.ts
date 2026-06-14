"use client"

import { Product, Customer, Sale, Expense, Coupon, Category, InventoryMovement, Supplier, Employee } from "@/lib/store"

type AIContext = {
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

function formatDZD(n: number) {
  return new Intl.NumberFormat("fr-DZ", { style: "currency", currency: "DZD", maximumFractionDigits: 0 }).format(n)
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("fr-FR")
}

function daysAgo(d: string) {
  return Math.floor((Date.now() - new Date(d).getTime()) / 86400000)
}

function today() {
  return new Date().toISOString().split("T")[0]
}

function thisMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

function daysInMonth() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
}

function getMonthRange() {
  const d = new Date()
  const start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`
  const end = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(daysInMonth()).padStart(2, "0")}`
  return { start, end }
}

function last7Days() {
  const dates: string[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    dates.push(d.toISOString().split("T")[0])
  }
  return dates
}

function analyzeSalesTrends(ctx: AIContext) {
  const now = new Date()
  const todayStr = today()
  const monthStr = thisMonth()
  const monthRange = getMonthRange()

  const todaySales = ctx.sales.filter((s) => s.date.startsWith(todayStr))
  const monthSales = ctx.sales.filter((s) => s.date >= monthRange.start && s.date <= monthRange.end)

  const todayRevenue = todaySales.reduce((sum, s) => sum + s.total - s.discount, 0)
  const monthRevenue = monthSales.reduce((sum, s) => sum + s.total - s.discount, 0)
  const monthProfit = monthSales.reduce((sum, s) => sum + s.total - s.discount, 0) -
    monthSales.reduce((sum, s) => sum + s.items.reduce((a, i) => {
      const p = ctx.products.find((pr) => pr.id === i.productId)
      return a + (p ? p.cost_price * i.quantity : 0)
    }, 0), 0)

  const totalSales = ctx.sales.length
  const totalRevenue = ctx.sales.reduce((sum, s) => sum + s.total - s.discount, 0)
  const avgOrder = totalSales > 0 ? totalRevenue / totalSales : 0

  const last30 = ctx.sales.filter((s) => daysAgo(s.date) <= 30)
  const last30rev = last30.reduce((sum, s) => sum + s.total - s.discount, 0)

  const days = last7Days()
  const dailyRev = days.map((d) => ({
    date: d,
    revenue: ctx.sales.filter((s) => s.date.startsWith(d)).reduce((sum, s) => sum + s.total - s.discount, 0),
    count: ctx.sales.filter((s) => s.date.startsWith(d)).length,
  }))

  const topProducts = ctx.products
    .map((p) => ({
      name: p.name,
      qty: ctx.sales.reduce((sum, s) => sum + s.items.filter((i) => i.productId === p.id).reduce((a, i) => a + i.quantity, 0), 0),
      rev: ctx.sales.reduce((sum, s) => sum + s.items.filter((i) => i.productId === p.id).reduce((a, i) => a + i.price * i.quantity, 0), 0),
    }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5)

  return { todayRevenue, monthRevenue, monthProfit, totalRevenue, avgOrder, totalSales, todaySales: todaySales.length, monthSales: monthSales.length, last30rev, dailyRev, topProducts }
}

function analyzeInventory(ctx: AIContext) {
  const lowStock = ctx.products.filter((p) => p.stock > 0 && p.stock <= p.min_stock)
  const outOfStock = ctx.products.filter((p) => p.stock <= 0)
  const overstocked = ctx.products.filter((p) => p.stock > p.min_stock * 5 && p.min_stock > 0)
  const totalStockValue = ctx.products.reduce((sum, p) => sum + p.cost_price * p.stock, 0)
  const totalSellingValue = ctx.products.reduce((sum, p) => sum + p.selling_price * p.stock, 0)

  const monthMoves = ctx.inventory.filter((m) => daysAgo(m.date) <= 30)
  const inCount = monthMoves.filter((m) => m.type === "in").reduce((s, m) => s + m.quantity, 0)
  const outCount = monthMoves.filter((m) => m.type === "out").reduce((s, m) => s + m.quantity, 0)

  return { lowStock, outOfStock, overstocked, totalStockValue, totalSellingValue, inCount, outCount, totalProducts: ctx.products.length }
}

function analyzeCustomers(ctx: AIContext) {
  const totalCustomers = ctx.customers.length
  const totalPoints = ctx.customers.reduce((s, c) => s + c.points, 0)
  const topCustomers = [...ctx.customers]
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 5)
  const recentCustomers = ctx.customers.filter((c) => c.lastPurchase && daysAgo(c.lastPurchase) <= 30)
  return { totalCustomers, totalPoints, topCustomers, recentCustomers: recentCustomers.length, avgSpent: totalCustomers > 0 ? ctx.customers.reduce((s, c) => s + c.spent, 0) / totalCustomers : 0 }
}

function analyzeExpenses(ctx: AIContext) {
  const month = thisMonth()
  const monthExpenses = ctx.expenses.filter((e) => e.date.startsWith(month))
  const monthTotal = monthExpenses.reduce((s, e) => s + e.amount, 0)
  const totalExpenses = ctx.expenses.reduce((s, e) => s + e.amount, 0)

  const byCategory: Record<string, number> = {}
  ctx.expenses.forEach((e) => {
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount
  })

  return { monthTotal, totalExpenses, monthCount: monthExpenses.length, byCategory, totalCount: ctx.expenses.length }
}

function analyzeProfit(ctx: AIContext) {
  const sales = analyzeSalesTrends(ctx)
  const expenses = analyzeExpenses(ctx)
  const grossProfit = sales.monthRevenue - expenses.monthTotal
  const margin = sales.monthRevenue > 0 ? (grossProfit / sales.monthRevenue) * 100 : 0
  return { grossProfit, margin, revenue: sales.monthRevenue, expenses: expenses.monthTotal }
}

function generateBarcode(): string {
  return Array.from({ length: 13 }, () => Math.floor(Math.random() * 10)).join("")
}

function generateSku(category: string): string {
  const prefix = category.slice(0, 3).toUpperCase()
  return `${prefix}-${String(Date.now()).slice(-6)}`
}

function parseCommand(text: string, ctx: AIContext): { action: string; data: any } | null {
  const lower = text.toLowerCase()

  const addMatch = lower.match(/ajoute?\s*(?:un|une|le|la|)?\s*(produit|article)/i)
  if (addMatch) {
    const nameMatch = text.match(/(?:nom|appel[ée]|s'appelle|nomm[ée])\s*["""]?([^""\d,]+)["""]?/i)
    const priceMatch = text.match(/(?:prix|vend[ue]?)\s*(?:à|:)?\s*(\d+[\d\s]*)/i)
    const stockMatch = text.match(/(?:stock|quantit[ée])\s*(?:de|:)?\s*(\d+)/i)
    const categoryMatch = text.match(/(?:cat[ée]gorie|cat[ée]gory)\s*(?:de|:)?\s*["""]?([^""\d,]+)["""]?/i)
    const costMatch = text.match(/(?:co[uû]t|prix d'achat|cost)\s*(?:de|:)?\s*(\d+[\d\s]*)/i)

    const name = nameMatch ? nameMatch[1].trim() : ""
    const price = priceMatch ? parseInt(priceMatch[1].replace(/\s/g, "")) : 0
    const stock = stockMatch ? parseInt(stockMatch[1]) : 0
    const category = categoryMatch ? categoryMatch[1].trim() : "Général"
    const cost = costMatch ? parseInt(costMatch[1].replace(/\s/g, "")) : Math.round(price * 0.6)

    if (name && price > 0) {
      return {
        action: "addProduct",
        data: {
          name, selling_price: price, cost_price: cost, stock,
          category, sku: generateSku(category), barcode: generateBarcode(),
          image: "", images: [], notes: "", tags: [],
          status: "active" as const, min_stock: 5,
        },
      }
    }
  }

  const deleteMatch = lower.match(/supprime?\s*(?:le|la|l'|un|une)?\s*(produit|article)\s*(?:num[ée]ro|id|n[°]?)?\s*(\d+)/i)
  if (deleteMatch) {
    const id = parseInt(deleteMatch[2])
    const product = ctx.products.find((p) => p.id === id)
    if (product) {
      return { action: "deleteProduct", data: { id } }
    }
    return { action: "error", data: { message: `Produit avec ID ${id} introuvable.` } }
  }

  const deleteNameMatch = lower.match(/supprime?\s*(?:le|la|l'|un|une)?\s*(produit|article)\s*["""]?([^""\d,]+)["""]?/i)
  if (deleteNameMatch) {
    const name = deleteNameMatch[2].trim().toLowerCase()
    const product = ctx.products.find((p) => p.name.toLowerCase() === name || p.name.toLowerCase().includes(name))
    if (product) {
      return { action: "deleteProduct", data: { id: product.id } }
    }
    return { action: "error", data: { message: `Produit "${deleteNameMatch[2].trim()}" introuvable.` } }
  }

  const barcodeMatch = lower.match(/(?:g[ée]n[èe]re?|cr[ée]e?|fait?)\s*(?:un|le)?\s*(?:code[- ]?barre?|barcode|code\s*barre?)\s*(?:pour|du|de)?\s*["""]?([^""\d,]+)["""]?/i)
  if (barcodeMatch) {
    const name = barcodeMatch[1].trim().toLowerCase()
    const product = ctx.products.find((p) => p.name.toLowerCase() === name || p.name.toLowerCase().includes(name))
    if (product) {
      const barcode = generateBarcode()
      return { action: "updateBarcode", data: { productId: product.id, barcode } }
    }
    return { action: "barcode", data: { barcode: generateBarcode(), message: "Code-barres généré (aucun produit correspondant trouvé)" } }
  }

  return null
}

function generateInsight(ctx: AIContext): string {
  const sales = analyzeSalesTrends(ctx)
  const inv = analyzeInventory(ctx)
  const cust = analyzeCustomers(ctx)
  const exp = analyzeExpenses(ctx)
  const profit = analyzeProfit(ctx)
  const totalLines: string[] = []

  totalLines.push(`📊 **Rapport complet - ${ctx.storeName || "Mon Magasin"}**`)
  totalLines.push(`_Généré le ${new Date().toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}_\n`)

  totalLines.push("## 📈 Ventes")
  totalLines.push(`- **Aujourd'hui** : ${sales.todayRevenue > 0 ? formatDZD(sales.todayRevenue) : "Aucune vente"} (${sales.todaySales} commande${sales.todaySales > 1 ? "s" : ""})`)
  totalLines.push(`- **Ce mois-ci** : ${formatDZD(sales.monthRevenue)} (${sales.monthSales} commandes)`)
  totalLines.push(`- **Total général** : ${formatDZD(sales.totalRevenue)} (${sales.totalSales} commandes)`)
  totalLines.push(`- **Panier moyen** : ${formatDZD(Math.round(sales.avgOrder))}`)
  totalLines.push(`- **Revenus 30 derniers jours** : ${formatDZD(sales.last30rev)}`)
  if (sales.topProducts.length > 0) {
    totalLines.push(`\n**Top 5 produits :**`)
    sales.topProducts.forEach((p, i) => {
      totalLines.push(`  ${i + 1}. **${p.name}** — ${p.qty} vendus (${formatDZD(p.rev)})`)
    })
  }

  totalLines.push("\n## 💰 Finances")
  totalLines.push(`- **Bénéfice brut du mois** : ${formatDZD(profit.grossProfit)}`)
  totalLines.push(`- **Marge bénéficiaire** : ${profit.margin.toFixed(1)}%`)
  totalLines.push(`- **Dépenses du mois** : ${formatDZD(exp.monthTotal)} (${exp.monthCount} dépenses)`)
  if (Object.keys(exp.byCategory).length > 0) {
    totalLines.push(`\n**Répartition des dépenses :**`)
    Object.entries(exp.byCategory)
      .sort((a, b) => b[1] - a[1])
      .forEach(([cat, amt]) => {
        totalLines.push(`  - ${cat} : ${formatDZD(amt)}`)
      })
  }

  totalLines.push("\n## 📦 Stock")
  totalLines.push(`- **Total produits** : ${inv.totalProducts}`)
  totalLines.push(`- **Valeur stock (coût)** : ${formatDZD(inv.totalStockValue)}`)
  totalLines.push(`- **Valeur stock (vente)** : ${formatDZD(inv.totalSellingValue)}`)
  totalLines.push(`- **Mouvements du mois** : ${inv.inCount} entrées / ${inv.outCount} sorties`)
  if (inv.outOfStock.length > 0) {
    totalLines.push(`\n⚠️ **Rupture de stock (${inv.outOfStock.length}) :** ${inv.outOfStock.map((p) => p.name).join(", ")}`)
  }
  if (inv.lowStock.length > 0) {
    totalLines.push(`⚠️ **Stock faible (${inv.lowStock.length}) :** ${inv.lowStock.map((p) => `${p.name} (${p.stock}/${p.min_stock})`).join(", ")}`)
  }

  totalLines.push("\n## 👥 Clients")
  totalLines.push(`- **Total clients** : ${cust.totalCustomers}`)
  totalLines.push(`- **Clients actifs (30j)** : ${cust.recentCustomers}`)
  totalLines.push(`- **Points fidélité distribués** : ${cust.totalPoints}`)
  totalLines.push(`- **Dépense moyenne/client** : ${formatDZD(Math.round(cust.avgSpent))}`)
  if (cust.topCustomers.length > 0) {
    totalLines.push(`\n**Top clients :**`)
    cust.topCustomers.forEach((c, i) => {
      totalLines.push(`  ${i + 1}. **${c.name}** — ${formatDZD(c.spent)} (${c.orders} commandes)`)
    })
  }

  totalLines.push("\n---")
  totalLines.push("💡 *Conseils :*")
  const tips: string[] = []
  if (inv.outOfStock.length > 0) tips.push(`- Réapprovisionnez les produits en rupture de stock`)
  if (inv.lowStock.length > 0) tips.push(`- Commandez les stocks faibles (${inv.lowStock.length} produits)`)
  if (profit.margin < 20) tips.push(`- Votre marge bénéficiaire est faible (${profit.margin.toFixed(1)}%). Essayez de réduire les coûts ou d'augmenter les prix.`)
  if (cust.recentCustomers < cust.totalCustomers * 0.3) tips.push(`- Seulement ${cust.recentCustomers} clients ont acheté récemment. Lancez une campagne de fidélisation.`)
  if (sales.monthSales < 10) tips.push(`- Les ventes sont faibles ce mois-ci. Envisagez des promotions.`)
  totalLines.push(tips.join("\n") || "- Tout va bien ! Continuez comme ça. 👍")

  return totalLines.join("\n")
}

function generateReport(ctx: AIContext, type: string): string {
  switch (type) {
    case "ventes": {
      const sales = analyzeSalesTrends(ctx)
      const lines: string[] = []
      lines.push(`📈 **Rapport des Ventes**\n`)
      lines.push(`| Période | Revenu | Commandes |`)
      lines.push(`|---|---|---|`)
      lines.push(`| Aujourd'hui | ${formatDZD(sales.todayRevenue)} | ${sales.todaySales} |`)
      lines.push(`| Ce mois | ${formatDZD(sales.monthRevenue)} | ${sales.monthSales} |`)
      lines.push(`| Total | ${formatDZD(sales.totalRevenue)} | ${sales.totalSales} |`)
      lines.push(`\n**Panier moyen :** ${formatDZD(Math.round(sales.avgOrder))}`)

      if (sales.dailyRev.length > 0) {
        lines.push(`\n**Derniers 7 jours :**`)
        sales.dailyRev.forEach((d) => {
          lines.push(`- ${formatDate(d.date)} : ${formatDZD(d.revenue)} (${d.count} vente${d.count > 1 ? "s" : ""})`)
        })
      }

      if (sales.topProducts.length > 0) {
        lines.push(`\n**Top 5 produits les plus vendus :**`)
        sales.topProducts.forEach((p, i) => {
          lines.push(`  ${i + 1}. ${p.name} — ${p.qty} vendus = ${formatDZD(p.rev)}`)
        })
      }
      return lines.join("\n")
    }

    case "stock":
    case "inventaire": {
      const inv = analyzeInventory(ctx)
      const lines: string[] = []
      lines.push(`📦 **Rapport d'Inventaire**\n`)
      lines.push(`- **Total produits** : ${inv.totalProducts}`)
      lines.push(`- **Valeur stock (prix de revient)** : ${formatDZD(inv.totalStockValue)}`)
      lines.push(`- **Valeur stock (prix de vente)** : ${formatDZD(inv.totalSellingValue)}`)
      lines.push(`- **Mouvements (30j)** : ${inv.inCount} entrées / ${inv.outCount} sorties`)

      if (inv.outOfStock.length > 0) {
        lines.push(`\n🔴 **Produits en rupture (${inv.outOfStock.length}) :**`)
        inv.outOfStock.forEach((p) => lines.push(`  - ${p.name} (SKU: ${p.sku})`))
      }
      if (inv.lowStock.length > 0) {
        lines.push(`\n🟡 **Stock faible (${inv.lowStock.length}) :**`)
        inv.lowStock.forEach((p) => lines.push(`  - ${p.name} : ${p.stock}/${p.min_stock}`))
      }
      if (inv.overstocked.length > 0) {
        lines.push(`\n🟢 **Surstockés (${inv.overstocked.length}) :**`)
        inv.overstocked.slice(0, 5).forEach((p) => lines.push(`  - ${p.name} : ${p.stock} unités`))
      }
      return lines.join("\n")
    }

    case "clients":
    case "client": {
      const cust = analyzeCustomers(ctx)
      const lines: string[] = []
      lines.push(`👥 **Rapport Clients**\n`)
      lines.push(`- **Total clients** : ${cust.totalCustomers}`)
      lines.push(`- **Clients actifs (30j)** : ${cust.recentCustomers}`)
      lines.push(`- **Points fidélité distribués** : ${cust.totalPoints}`)
      lines.push(`- **Dépense moyenne/client** : ${formatDZD(Math.round(cust.avgSpent))}`)
      if (cust.topCustomers.length > 0) {
        lines.push(`\n**Top clients :**`)
        cust.topCustomers.forEach((c, i) => {
          lines.push(`  ${i + 1}. **${c.name}** — ${formatDZD(c.spent)} (${c.orders} commandes, ${c.points} pts)`)
        })
      }
      return lines.join("\n")
    }

    case "depenses":
    case "dépenses":
    case "expenses": {
      const exp = analyzeExpenses(ctx)
      const lines: string[] = []
      lines.push(`💰 **Rapport des Dépenses**\n`)
      lines.push(`- **Dépenses du mois** : ${formatDZD(exp.monthTotal)} (${exp.monthCount} écritures)`)
      lines.push(`- **Total des dépenses** : ${formatDZD(exp.totalExpenses)} (${exp.totalCount} écritures)`)
      if (Object.keys(exp.byCategory).length > 0) {
        lines.push(`\n**Par catégorie :**`)
        Object.entries(exp.byCategory)
          .sort((a, b) => b[1] - a[1])
          .forEach(([cat, amt]) => {
            const pct = exp.totalExpenses > 0 ? ((amt / exp.totalExpenses) * 100).toFixed(1) : "0"
            lines.push(`  - **${cat}** : ${formatDZD(amt)} (${pct}%)`)
          })
      }
      return lines.join("\n")
    }

    default:
      return generateInsight(ctx)
  }
}

export async function processMessage(message: string, ctx: AIContext): Promise<string> {
  const lower = message.toLowerCase().trim()

  const rapportMatch = lower.match(/rapport\s+(?:sur|de\s*la?\s*|complet\s*)?(ventes?|stock|inventaire|client|clients|d[eé]penses?|finances?|complet)?/i)
  if (rapportMatch) {
    const type = (rapportMatch[1] || "complet").toLowerCase().trim()
    return generateReport(ctx, type)
  }

  const command = parseCommand(message, ctx)
  if (command) {
    if (command.action === "addProduct") {
      const p = command.data as Product
      return `✅ **Produit ajouté avec succès !**\n\n**${p.name}**\n- Prix vente : ${formatDZD(p.selling_price)}\n- Prix revient : ${formatDZD(p.cost_price)}\n- Stock initial : ${p.stock}\n- Catégorie : ${p.category}\n- SKU : \`${p.sku}\`\n- Code-barres : \`${p.barcode}\`\n\n_Le produit a été enregistré dans votre inventaire._`
    }
    if (command.action === "deleteProduct") {
      return `🗑️ **Produit supprimé** (ID: ${command.data.id})`
    }
    if (command.action === "updateBarcode") {
      return `✅ **Code-barres mis à jour !**\n\nProduit ID ${command.data.productId}\nNouveau code-barres : \`${command.data.barcode}\``
    }
    if (command.action === "barcode") {
      return `🔳 **Code-barres généré :** \`${command.data.barcode}\`\n${command.data.message || ""}`
    }
    if (command.action === "error") {
      return `❌ ${command.data.message}`
    }
  }

  if (lower.includes("suggestion") || lower.includes("conseil") || lower.includes("idée") || lower.includes("améliorer")) {
    const inv = analyzeInventory(ctx)
    const sales = analyzeSalesTrends(ctx)
    const cust = analyzeCustomers(ctx)
    const profit = analyzeProfit(ctx)
    const tips: string[] = ["💡 **Suggestions pour améliorer votre commerce :**\n"]
    if (inv.outOfStock.length > 0) tips.push(`🔴 Réapprovisionnez : ${inv.outOfStock.map((p) => p.name).join(", ")}`)
    if (inv.lowStock.length > 0) tips.push(`🟡 Commandez les stocks faibles : ${inv.lowStock.slice(0, 3).map((p) => p.name).join(", ")}`)
    if (profit.margin < 20) tips.push(`📈 Augmentez vos prix ou réduisez les coûts (marge actuelle: ${profit.margin.toFixed(1)}%)`)
    if (cust.recentCustomers < 3) tips.push(`👥 Lancez une campagne pour attirer plus de clients`)
    if (sales.monthSales < 5) tips.push(`🏷️ Faites des promotions pour booster les ventes`)
    if (ctx.coupons.length === 0) tips.push(`🎫 Créez des coupons de réduction pour fidéliser`)
    tips.push("\n💬 Dites-moi ce que vous voulez faire, je suis là pour vous aider !")
    return tips.join("\n")
  }

  if (lower.includes("bonjour") || lower.includes("salut") || lower.includes("hello") || lower.includes("bonsoir")) {
    const sales = analyzeSalesTrends(ctx)
    const inv = analyzeInventory(ctx)
    return `👋 Bonjour ! Bienvenue dans votre assistant IA.\n\n**Aperçu rapide aujourd'hui :**\n- 💰 Revenu du jour : ${formatDZD(sales.todayRevenue)}\n- 📦 Produits en stock : ${inv.totalProducts}\n- ⚠️ Ruptures : ${inv.outOfStock.length}\n- 🟡 Stocks faibles : ${inv.lowStock.length}\n\n_Je peux analyser vos données, générer des rapports, ajouter/supprimer des produits, créer des codes-barres et plus encore._`
  }

  if (lower.includes("affiche") || lower.includes("montre") || lower.includes("combien") || lower.includes("stat")) {
    return generateInsight(ctx)
  }

  if (lower.includes("barcode") || lower.includes("code barre") || lower.includes("code-barre") || lower.includes("codebarre")) {
    return `🔳 **Génération de code-barres**\n\nPour générer un code-barres, dites :\n- *"Génère un code-barres pour [nom du produit]"*`
  }

  if (lower.includes("produit") || lower.includes("article")) {
    if (lower.includes("ajoute") || lower.includes("ajout") || lower.includes("créer") || lower.includes("crée")) {
      return `📝 **Ajouter un produit**\n\nDites par exemple :\n*"Ajoute un produit nommé 'Chemise', prix 2500, stock 20, catégorie Vêtements"*`
    }
    if (lower.includes("supprime") || lower.includes("supprimer") || lower.includes("efface") || lower.includes("effacer")) {
      return `🗑️ **Supprimer un produit**\n\nDites par exemple :\n*"Supprime le produit ID 5"* ou *"Supprime le produit 'Nom du produit'"*`
    }
  }

  return `🤖 **Assistant IA - ${ctx.storeName || "Inventra"}**\n\nVoici ce que je peux faire pour vous :\n\n` +
    `📊 **Analyses & Rapports**\n` +
    `  - "Analyse complète" ou "Rapport complet"\n` +
    `  - "Rapport ventes", "Rapport stock", "Rapport clients"\n` +
    `  - "Suggestions" ou "Conseils pour améliorer"\n\n` +
    `📝 **Gestion des produits**\n` +
    `  - "Ajoute un produit nommé 'X', prix Y, stock Z"\n` +
    `  - "Supprime le produit ID 5"\n` +
    `  - "Génère un code-barres pour [produit]"\n\n` +
    `💬 *Posez-moi une question ou donnez-moi une instruction !*`
}
