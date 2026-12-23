"use client"

import { useState, useEffect, useRef, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData } from "@/lib/store"
import { processMessage, type AIAction, type AIResult } from "@/lib/ai"
import { Send, Bot, User, Sparkles, TrendingUp, Package, Users, BarChart3, Wallet } from "lucide-react"

type Message = {
  role: "user" | "assistant"
  content: string
  timestamp: number
}

const QUICK_ACTIONS = [
  { label: "Rapport complet", icon: BarChart3 },
  { label: "Rapport ventes", icon: TrendingUp },
  { label: "État du stock", icon: Package },
  { label: "Top clients", icon: Users },
  { label: "Bilan financier", icon: Wallet },
  { label: "Suggestions", icon: Sparkles },
]

function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|(?<![\w])_[^_]+_(?![\w]))/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{part.slice(1, -1)}</code>
    if (part.startsWith("_") && part.endsWith("_") && part.length > 2) return <em key={i} className="text-muted-foreground">{part.slice(1, -1)}</em>
    return part
  })
}

function Markdown({ text }: { text: string }) {
  const lines = text.split("\n")
  const out: ReactNode[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim().startsWith("|")) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        if (!/^\|[\s|:-]+\|?$/.test(lines[i].trim())) rows.push(lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()))
        i++
      }
      i--
      out.push(
        <table key={i} className="my-2 w-full text-xs border-collapse">
          <thead>
            <tr>{rows[0]?.map((c, k) => <th key={k} className="border-b px-2 py-1 text-left font-semibold">{renderInline(c)}</th>)}</tr>
          </thead>
          <tbody>
            {rows.slice(1).map((r, k) => (
              <tr key={k}>{r.map((c, j) => <td key={j} className={`border-b border-muted px-2 py-1 ${j > 0 ? "text-right tabular-nums" : ""}`}>{renderInline(c)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      )
    } else if (line.startsWith("## ")) {
      out.push(<div key={i} className="text-base font-bold mt-3 mb-1">{renderInline(line.slice(3))}</div>)
    } else if (/^-{3,}$/.test(line.trim())) {
      out.push(<hr key={i} className="my-2 border-muted" />)
    } else if (/^\s*- /.test(line)) {
      out.push(<div key={i} className="ml-2 flex gap-2"><span>•</span><span>{renderInline(line.replace(/^\s*- /, ""))}</span></div>)
    } else if (/^\d+\.\s/.test(line)) {
      out.push(<div key={i} className="ml-2">{renderInline(line)}</div>)
    } else if (line.trim() === "") {
      out.push(<div key={i} className="h-2" />)
    } else {
      out.push(<div key={i}>{renderInline(line)}</div>)
    }
  }
  return <>{out}</>
}

const YES = /^(oui|ouais|o|ok|yes|y|confirme\w*|d'accord|vas-y|valide\w*)\b/i
const NO = /^(non|no|n|annul\w*|stop|laisse)\b/i

export default function AIPage() {
  const { user } = useAuth()
  const data = useData()
  const loadUserData = data.loadUserData
  const [messages, setMessages] = useState<Message[]>(() => [
    {
      role: "assistant",
      content: `👋 Bonjour **${user?.username || "utilisateur"}** ! Je suis votre assistant. Demandez un rapport, une info sur un produit, ou donnez-moi une instruction. Dites « aide » pour la liste complète.`,
      timestamp: Date.now(),
    },
  ])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const pending = useRef<AIResult | null>(null)

  useEffect(() => {
    if (user) loadUserData(user.id)
  }, [user, loadUserData])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const apply = (action: AIAction) => {
    switch (action.type) {
      case "addProduct":
        data.addProduct({ ...action.product, id: data.getNextProductId() })
        break
      case "updateProduct": {
        const p = data.products.find((x) => x.id === action.id)
        if (p) data.updateProduct({ ...p, ...action.patch })
        break
      }
      case "adjustStock": {
        const p = data.products.find((x) => x.id === action.id)
        if (!p) break
        data.updateProductStock(p.id, action.delta)
        data.addInventoryMovement({
          id: data.getNextProductId(),
          productId: p.id,
          productName: p.name,
          type: action.delta > 0 ? "in" : "out",
          quantity: Math.abs(action.delta),
          date: new Date().toISOString(),
          reason: action.reason,
        })
        break
      }
      case "deleteProduct":
        data.deleteProduct(action.id)
        break
    }
  }

  const push = (content: string) => setMessages((prev) => [...prev, { role: "assistant", content, timestamp: Date.now() }])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || loading) return
    setMessages((prev) => [...prev, { role: "user", content: text, timestamp: Date.now() }])
    setInput("")
    setLoading(true)

    try {
      const waiting = pending.current
      if (waiting) {
        pending.current = null
        if (YES.test(text)) {
          if (waiting.action) apply(waiting.action)
          push(waiting.doneText || "✅ C'est fait.")
          return
        }
        if (NO.test(text)) {
          push("👍 Annulé, rien n'a été modifié.")
          return
        }
      }

      const result = await processMessage(text, {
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
      })

      if (result.action && result.confirm) pending.current = result
      else if (result.action) apply(result.action)
      push(result.text)
    } catch (e) {
      console.error(e)
      push("❌ Une erreur s'est produite. Veuillez réessayer.")
    } finally {
      setLoading(false)
    }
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
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed break-words ${
                    msg.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-muted/50 text-foreground border"
                  }`}
                >
                  {msg.role === "user" ? msg.content : <Markdown text={msg.content} />}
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
