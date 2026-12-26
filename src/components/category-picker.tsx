"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { useData } from "@/lib/store"
import { PRESET_CATEGORIES, normCat } from "@/lib/category-presets"

/** Le commerçant coche une fois les catégories dont il a besoin ; seules celles-ci sont ensuite utilisées. */
export function CategoryPicker({ onApplied }: { onApplied?: () => void }) {
  const { categories, products, addCategory, deleteCategory, settings, updateSettings } = useData()
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [msg, setMsg] = useState("")

  const names = (() => {
    const m = new Map<string, string>()
    for (const p of PRESET_CATEGORIES) m.set(normCat(p.name), p.name)
    for (const c of categories) m.set(normCat(c.name), c.name)
    return [...m.entries()]
  })()
  const current = picked ?? new Set(categories.map((c) => normCat(c.name)))
  const toggle = (k: string) => { const n = new Set(current); if (n.has(k)) n.delete(k); else n.add(k); setPicked(n) }

  // Ajoute les cochées, retire les décochées (sauf celles qui ont déjà des produits), puis verrouille le choix
  const apply = () => {
    const kept: string[] = []
    // eslint-disable-next-line react-hooks/purity -- appelé dans un clic, pas pendant le rendu
    const base = Date.now()
    for (const c of categories) {
      if (current.has(normCat(c.name))) continue
      if (products.some((p) => p.category === c.name)) { kept.push(c.name); continue }
      deleteCategory(c.id)
    }
    const have = new Set(categories.map((c) => normCat(c.name)))
    let n = 0
    for (const k of current) {
      if (have.has(k)) continue
      const preset = PRESET_CATEGORIES.find((p) => normCat(p.name) === k)
      if (!preset) continue
      addCategory({ id: base + n++, name: preset.name, description: "", color: preset.color })
    }
    updateSettings({ ...useData.getState().settings, categoriesChosen: true })
    onApplied?.()
    setPicked(null)
    setMsg(kept.length ? `Enregistré. Gardées car utilisées : ${kept.join(", ")}.` : "Enregistré : seules ces catégories seront utilisées.")
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Cochez uniquement les catégories dont vous avez besoin. Le logiciel n&apos;utilisera que celles-ci (vous pouvez toujours en ajouter à la main dans Catégories).{settings.categoriesChosen ? "" : " Pas encore choisi."}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto">
        {names.map(([k, name]) => (
          <label key={k} className="flex items-center gap-2 text-sm p-2 rounded-md border cursor-pointer hover:bg-muted/50">
            <input type="checkbox" checked={current.has(k)} onChange={() => toggle(k)} />
            {name}
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <Button type="button" onClick={apply}>Enregistrer mes catégories</Button>
        {msg && <span className="text-sm text-green-600">{msg}</span>}
      </div>
    </div>
  )
}
