"use client"

import { useData } from "./store"
import { combine, PRESETS } from "./business-presets"
import { PRESET_CATEGORIES, normCat } from "./category-presets"

const PALETTE = ["#6366f1", "#ec4899", "#22c55e", "#f59e0b", "#06b6d4", "#8b5cf6", "#14b8a6", "#f97316"]

/** Applique les métiers choisis : modules, options, modules propres, catégories. Ne supprime jamais ce qui est déjà utilisé. */
export function applyPresets(ids: string[], extra: { storeName?: string; currency?: string } = {}) {
  const st = useData.getState()
  const valid = ids.filter((id) => PRESETS.some((p) => p.id === id))
  const plan = combine(valid)
  const empty = st.products.length === 0 && st.sales.length === 0
  const usedCats = new Set(st.products.map((p) => normCat(p.category)))
  const wanted = new Set(plan.categories.map(normCat))
  // Catégories qui ne correspondent plus au métier et qui ne servent à aucun produit : retirées
  for (const c of st.categories) if (!wanted.has(normCat(c.name)) && !usedCats.has(normCat(c.name))) st.deleteCategory(c.id)
  const have = new Set(st.categories.map((c) => normCat(c.name)))
  // eslint-disable-next-line react-hooks/purity -- appelé dans un clic, pas pendant le rendu
  const base = Date.now()
  let n = 0
  for (const cat of plan.categories) {
    if (have.has(normCat(cat))) continue
    const color = PRESET_CATEGORIES.find((p) => normCat(p.name) === normCat(cat))?.color ?? PALETTE[n % PALETTE.length]
    st.addCategory({ id: base + n, name: cat, description: "", color })
    n++
  }
  const cur = useData.getState().settings
  st.updateSettings({
    ...cur,
    storeName: extra.storeName?.trim() || cur.storeName,
    currency: extra.currency || cur.currency,
    preset: valid.join(","),
    modules: plan.modules,
    businessType: plan.modules[0],
    features: plan.features,
    extras: plan.extras,
    categoriesChosen: empty ? true : cur.categoriesChosen,
    welcomed: true,
    onboarded: true,
  })
}
