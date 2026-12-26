"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, ArrowRight, ArrowLeft, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth, useData } from "@/lib/store"
import { CURRENCIES } from "@/lib/money"
import { PRESETS, combine } from "@/lib/business-presets"
import { PRESET_CATEGORIES, normCat } from "@/lib/category-presets"

const PALETTE = ["#6366f1", "#ec4899", "#22c55e", "#f59e0b", "#06b6d4", "#8b5cf6", "#14b8a6", "#f97316"]

export default function BienvenuePage() {
  const router = useRouter()
  const { user } = useAuth()
  const { settings, updateSettings, categories, addCategory, deleteCategory, products, sales } = useData()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(settings.storeName === "Mon Magasin" ? "" : settings.storeName)
  const [currency, setCurrency] = useState(settings.currency || "DZD")
  const [ids, setIds] = useState<string[]>([])
  const toggle = (id: string) => setIds((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const plan = combine(ids)

  const skip = () => {
    updateSettings({ ...settings, welcomed: true })
    router.replace("/")
  }

  const start = () => {
    if (ids.length === 0) return skip()
    // eslint-disable-next-line react-hooks/purity -- appelé dans un clic, pas pendant le rendu
    const base = Date.now()
    const have = new Set(categories.map((c) => normCat(c.name)))
    let n = 0
    for (const cat of plan.categories) {
      if (have.has(normCat(cat))) continue
      const color = PRESET_CATEGORIES.find((p) => normCat(p.name) === normCat(cat))?.color ?? PALETTE[n % PALETTE.length]
      addCategory({ id: base + n, name: cat, description: "", color })
      n++
    }
    const empty = products.length === 0 && sales.length === 0
    // compte neuf : on retire les catégories d'exemple qui ne correspondent pas au métier choisi
    if (empty) for (const c of categories) if (!plan.categories.some((x) => normCat(x) === normCat(c.name))) deleteCategory(c.id)
    updateSettings({
      ...settings,
      storeName: name.trim() || settings.storeName,
      currency,
      modules: plan.modules,
      businessType: plan.modules[0],
      features: plan.features,
      // compte neuf : seules ces catégories seront utilisées ; compte existant : on ajoute sans rien retirer
      categoriesChosen: empty ? true : settings.categoriesChosen,
      welcomed: true,
      onboarded: true,
    })
    router.replace("/")
  }

  const hello = user?.username ? ` ${user.username}` : ""

  return (
    <div className="max-w-3xl mx-auto py-4">
      <div className="rounded-3xl overflow-hidden border bg-card/50 shadow-sm">
        <div className="relative px-6 sm:px-10 py-8 text-white bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500">
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10" />
          <div className="absolute right-16 bottom-[-3rem] h-32 w-32 rounded-full bg-white/10" />
          <p className="text-sm/6 opacity-90 flex items-center gap-1.5"><Sparkles size={14} />Inventra</p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-1">Bienvenue{hello} 👋</h1>
          <p className="mt-2 text-white/90 max-w-lg">Nous sommes heureux de vous accueillir. Dites-nous quel commerce vous exercez : on prépare tout pour vous, en 30 secondes.</p>
          <div className="mt-5 flex gap-2">
            {[0, 1, 2].map((i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-10 bg-white" : i < step ? "w-6 bg-white/80" : "w-6 bg-white/30"}`} />)}
          </div>
        </div>

        <div className="p-6 sm:p-10 space-y-6">
          {step === 0 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="shop" className="text-base">Comment s&apos;appelle votre commerce ?</Label>
                <Input id="shop" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Librairie Ennour" className="h-11" />
              </div>
              <div className="space-y-2">
                <Label className="text-base">Votre devise</Label>
                <div className="flex gap-2 flex-wrap">
                  {CURRENCIES.map((c) => (
                    <Button key={c.code} type="button" variant={currency === c.code ? "default" : "outline"} onClick={() => setCurrency(c.code)}>{c.label}</Button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <Label className="text-base">Quel est votre type de commerce ? <span className="text-muted-foreground font-normal">(un ou plusieurs)</span></Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PRESETS.map((p) => {
                  const on = ids.includes(p.id)
                  return (
                    <button key={p.id} type="button" onClick={() => toggle(p.id)}
                      className={`relative flex items-center gap-4 p-4 rounded-2xl border text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${on ? "border-primary bg-primary/5 ring-2 ring-primary" : "hover:bg-muted/40"}`}>
                      <span className="text-3xl shrink-0">{p.emoji}</span>
                      <span className="min-w-0">
                        <span className="block font-semibold leading-tight">{p.label}</span>
                        <span className="block text-xs text-muted-foreground mt-0.5">{p.tagline}</span>
                      </span>
                      {on && <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center"><Check size={12} /></span>}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Tout est prêt{name.trim() ? `, ${name.trim()}` : ""} ✨</h2>
              {ids.length === 0 ? (
                <p className="text-muted-foreground">Vous n&apos;avez choisi aucun type de commerce : le logiciel restera tel quel, et vous pourrez tout régler plus tard dans Paramètres.</p>
              ) : (
                <>
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Votre activité</p>
                    <div className="flex flex-wrap gap-2">
                      {PRESETS.filter((p) => ids.includes(p.id)).map((p) => <span key={p.id} className="px-3 py-1 rounded-full bg-primary/10 text-sm">{p.emoji} {p.label}</span>)}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Vos catégories de produits (modifiables dans Paramètres → Mes catégories)</p>
                    <div className="flex flex-wrap gap-2">
                      {plan.categories.map((c) => <span key={c} className="px-3 py-1 rounded-full border text-sm">{c}</span>)}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">Seules les fonctions utiles à votre commerce sont affichées dans le menu ; vous pouvez en activer d&apos;autres à tout moment dans Paramètres.</p>
                </>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div>
              {step > 0
                ? <Button variant="ghost" onClick={() => setStep(step - 1)} className="gap-1"><ArrowLeft size={16} />Retour</Button>
                : <Button variant="ghost" onClick={skip} className="text-muted-foreground">Passer</Button>}
            </div>
            {step < 2
              ? <Button size="lg" onClick={() => setStep(step + 1)} className="gap-1">Continuer<ArrowRight size={16} /></Button>
              : <Button size="lg" onClick={start} className="gap-1">Commencer<ArrowRight size={16} /></Button>}
          </div>
        </div>
      </div>
    </div>
  )
}
