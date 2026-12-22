"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData } from "@/lib/store"
import { processMessage } from "@/lib/ai"
import { Send, Bot, User, Sparkles, TrendingUp, Package, Users, BarChart3 } from "lucide-react"

type Message = {
  role: "user" | "assistant"
  content: string
  timestamp: number
}

const QUICK_ACTIONS = [
  { label: "Rapport complet", icon: BarChart3 },
  { label: "Analyse ventes", icon: TrendingUp },
  { label: "État du stock", icon: Package },
  { label: "Top clients", icon: Users },
  { label: "Suggestions", icon: Sparkles },
]

export default function AIPage() {
  const { user } = useAuth()
  const data = useData()
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: `👋 Bonjour **${user?.username || "utilisateur"}** ! Je suis votre assistant IA. Posez-moi des questions sur votre commerce ou donnez-moi des instructions.`,
      timestamp: Date.now(),
    },
  ])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (user) data.loadUserData(user.id)
  }, [user])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || loading) return
    const userMsg: Message = { role: "user", content: input.trim(), timestamp: Date.now() }
    setMessages((prev) => [...prev, userMsg])
    setInput("")
    setLoading(true)

    try {
      const ctx = {
        products: data.products,
        customers: data.customers,
        sales: data.sales,
        expenses: data.expenses,
        coupons: data.coupons,
        categories: data.categories,
        inventory: data.inventory,
        suppliers: data.suppliers,
        employees: data.employees,
        storeName: data.settings.storeName,
      }

      const response = await processMessage(userMsg.content, ctx)
      const isAction = response.includes("✅ **Produit ajouté") || response.includes("🗑️ **Produit supprimé") || response.includes("✅ **Code-barres mis à jour")

      if (isAction) {
        if (response.includes("✅ **Produit ajouté")) {
          const nameMatch = userMsg.content.match(/(?:nom[ée]|s'appelle|nomm[ée])\s*[""]?([^""\d,]+)[""]?/i)
          const priceMatch = userMsg.content.match(/(?:prix|vend[ue]?)\s*(?:à|:)?\s*(\d+[\d\s]*)/i)
          const stockMatch = userMsg.content.match(/(?:stock|quantit[ée])\s*(?:de|:)?\s*(\d+)/i)
          const categoryMatch = userMsg.content.match(/(?:cat[ée]gorie|cat[ée]gory)\s*(?:de|:)?\s*["""]?([^""\d,]+)["""]?/i)
          const costMatch = userMsg.content.match(/(?:co[uû]t|prix d'achat|cost)\s*(?:de|:)?\s*(\d+[\d\s]*)/i)

          const name = nameMatch ? nameMatch[1].trim() : "Produit"
          const price = priceMatch ? parseInt(priceMatch[1].replace(/\s/g, "")) : 0
          const stock = stockMatch ? parseInt(stockMatch[1]) : 0
          const category = categoryMatch ? categoryMatch[1].trim() : "Général"
          const cost = costMatch ? parseInt(costMatch[1].replace(/\s/g, "")) : Math.round(price * 0.6)

          data.addProduct({
            id: data.getNextProductId(),
            name, selling_price: price, cost_price: cost, stock,
            category, min_stock: 5,
            sku: data.generateSku(category),
            barcode: data.generateBarcode(),
            image: "", images: [], notes: "", tags: [],
            status: "active",
          })
        }

        if (response.includes("🗑️ **Produit supprimé")) {
          const idMatch = userMsg.content.match(/ID\s*(\d+)/i)
          if (idMatch) data.deleteProduct(parseInt(idMatch[1]))
        }

        if (response.includes("✅ **Code-barres mis à jour")) {
        }
      }

      const aiMsg: Message = { role: "assistant", content: response, timestamp: Date.now() }
      setMessages((prev) => [...prev, aiMsg])
    } catch {
      const aiMsg: Message = {
        role: "assistant",
        content: "❌ Une erreur s'est produite lors de l'analyse. Veuillez réessayer.",
        timestamp: Date.now(),
      }
      setMessages((prev) => [...prev, aiMsg])
    }
    setLoading(false)
  }

  const handleQuickAction = (action: string) => {
    setInput(action)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="text-blue-500" size={28} />
            Assistant IA
          </h2>
          <p className="text-muted-foreground mt-1">
            Analysez, gérez et optimisez votre commerce avec l&apos;intelligence artificielle.
          </p>
        </div>
      </div>

      <div className="flex-1 flex flex-col max-w-4xl mx-auto w-full">
        <Card className="flex-1 flex flex-col overflow-hidden bg-card/50">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "assistant" && (
                  <div className="flex-shrink-0 h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center">
                    <Bot size={16} className="text-blue-600 dark:text-blue-400" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-muted/50 text-foreground border"
                  }`}
                >
                  {msg.content.split("\n").map((line, j) => (
                    <span key={j}>
                      {line.startsWith("|") && line.endsWith("|")
                        ? <span className="font-mono text-xs">{line}</span>
                        : line.startsWith("## ")
                        ? <span className="text-base font-bold block mt-3 mb-1">{line.replace("## ", "")}</span>
                        : line.startsWith("---")
                        ? <hr className="my-2 border-muted" />
                        : line.startsWith("*") && line.endsWith("*")
                        ? <span className="italic text-muted-foreground block">{line.slice(1, -1)}</span>
                        : line.match(/^\*\*(.+)\*\*$/)
                        ? <span className="font-bold block mt-2">{line.replace(/\*\*/g, "")}</span>
                        : line.startsWith("_") && line.endsWith("_")
                        ? <span className="italic text-muted-foreground block">{line.slice(1, -1)}</span>
                        : line.startsWith("- ")
                        ? <span className="block ml-2 text-foreground/90">{line}</span>
                        : line.match(/^\s*\d+\.\s/)
                        ? <span className="block ml-4 text-foreground/90">{line}</span>
                        : line.startsWith("  - ")
                        ? <span className="block ml-6 text-foreground/80">{line}</span>
                        : line.startsWith("  ")
                        ? <span className="block ml-4 text-foreground/80">{line}</span>
                        : line
                      }
                      {j < msg.content.split("\n").length - 1 && <br />}
                    </span>
                  ))}
                </div>
                {msg.role === "user" && (
                  <div className="flex-shrink-0 h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center">
                    <User size={16} className="text-white" />
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex gap-3">
                <div className="flex-shrink-0 h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center">
                  <Bot size={16} className="text-blue-600 dark:text-blue-400" />
                </div>
                <div className="rounded-2xl px-4 py-3 bg-muted/50 border text-sm">
                  <span className="flex gap-1">
                    <span className="animate-bounce">.</span>
                    <span className="animate-bounce" style={{ animationDelay: "0.2s" }}>.</span>
                    <span className="animate-bounce" style={{ animationDelay: "0.4s" }}>.</span>
                  </span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t p-3">
            <div className="flex gap-2 mb-3 overflow-x-auto pb-1">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  onClick={() => handleQuickAction(action.label)}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-muted/70 hover:bg-muted transition-colors whitespace-nowrap text-muted-foreground hover:text-foreground"
                >
                  <action.icon size={12} />
                  {action.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Posez une question ou donnez une instruction..."
                className="flex-1"
                disabled={loading}
              />
              <Button onClick={handleSend} disabled={loading || !input.trim()}>
                <Send size={16} />
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
