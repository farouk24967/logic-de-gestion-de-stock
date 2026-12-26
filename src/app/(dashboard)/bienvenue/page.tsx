"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ShoppingBag, UtensilsCrossed, Truck, Factory, Pill, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useData, type BusinessType } from "@/lib/store"
import { CURRENCIES } from "@/lib/money"

const METIERS: { type: BusinessType; label: string; icon: typeof Truck; desc: string }[] = [
  { type: "retail", label: "Commerce", icon: ShoppingBag, desc: "Stock, caisse, clients" },
  { type: "restaurant", label: "Restaurant", icon: UtensilsCrossed, desc: "Menu, tables" },
  { type: "ecommerce", label: "E-commerce", icon: ShoppingBag, desc: "Canaux de vente" },
  { type: "logistics", label: "Entrepôt", icon: Truck, desc: "Entrepôts, expéditions" },
  { type: "industrial", label: "Industriel", icon: Factory, desc: "Production, lots" },
  { type: "pharma", label: "Pharmacie", icon: Pill, desc: "Médicaments, lots" },
]

export default function BienvenuePage() {
  const router = useRouter()
  const { settings, updateSettings } = useData()
  const [name, setName] = useState(settings.storeName === "Mon Magasin" ? "" : settings.storeName)
  const [currency, setCurrency] = useState(settings.currency || "DZD")
  const [modules, setModules] = useState<BusinessType[]>(settings.modules?.length ? settings.modules : [settings.businessType])

  const toggle = (t: BusinessType) =>
    setModules((cur) => (cur.includes(t) ? (cur.length > 1 ? cur.filter((x) => x !== t) : cur) : [...cur, t]))

  const start = () => {
    updateSettings({ ...settings, storeName: name.trim() || settings.storeName, currency, modules, businessType: modules[0], onboarded: true })
    router.replace("/")
  }

  return (
    <div className="max-w-2xl mx-auto py-6">
      <Card className="bg-card/50">
        <CardHeader>
          <CardTitle className="text-2xl">Bienvenue sur Inventra 👋</CardTitle>
          <p className="text-sm text-muted-foreground">Trois réglages, 30 secondes. Tout reste modifiable dans Paramètres.</p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="shop">Nom de votre boutique</Label>
            <Input id="shop" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Épicerie du centre" />
          </div>

          <div className="space-y-2">
            <Label>Devise</Label>
            <div className="flex gap-2 flex-wrap">
              {CURRENCIES.map((c) => (
                <Button key={c.code} type="button" variant={currency === c.code ? "default" : "outline"} onClick={() => setCurrency(c.code)}>
                  {c.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Votre activité (vous pouvez en choisir plusieurs)</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {METIERS.map((m) => {
                const on = modules.includes(m.type)
                const Icon = m.icon
                return (
                  <button
                    key={m.type}
                    type="button"
                    onClick={() => toggle(m.type)}
                    className={`flex flex-col items-center gap-1.5 p-4 rounded-xl border text-center transition-all ${on ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50"}`}
                  >
                    <Icon size={20} />
                    <span className="text-sm font-medium">{m.label}</span>
                    <span className="text-[11px] text-muted-foreground">{m.desc}</span>
                    {on && <Check size={14} className="text-primary" />}
                  </button>
                )
              })}
            </div>
          </div>

          <Button className="w-full" size="lg" onClick={start}>Commencer</Button>
        </CardContent>
      </Card>
    </div>
  )
}
