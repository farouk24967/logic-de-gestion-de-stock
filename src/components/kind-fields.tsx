"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { KINDS, kindDef, type ProductKind } from "@/lib/product-kinds"
import { useData, type Product } from "@/lib/store"
import { allowedKinds } from "@/lib/kind-access"

const selectCls = "w-full h-9 px-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary"

function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  const [custom, setCustom] = useState("")
  const selected = value ? value.split(",").filter(Boolean) : []
  const all = [...options, ...selected.filter((s) => !options.includes(s))]
  const toggle = (o: string) => onChange((selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o]).join(","))
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {all.map((o) => (
          <button key={o} type="button" onClick={() => toggle(o)}
            className={`px-2.5 py-1 text-xs rounded-md border ${selected.includes(o) ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted/60"}`}>{o}</button>
        ))}
      </div>
      <Input className="h-8 w-40" placeholder="Autre… (Entrée)" value={custom} onChange={(e) => setCustom(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && custom.trim()) { e.preventDefault(); if (!selected.includes(custom.trim())) onChange([...selected, custom.trim()].join(",")); setCustom("") } }} />
    </div>
  )
}

/** Choix du type de produit + champs propres à ce type (tailles, pointures, voiture, moto…). */
export function KindFields({ product, onChange }: { product: Product; onChange: (p: Product) => void }) {
  const settings = useData((s) => s.settings)
  const allowed = allowedKinds(settings, product.kind)
  // Type affiché : celui du produit, sinon le premier type du métier choisi
  const current = product.kind ?? allowed[0]?.kind ?? "general"
  const def = kindDef(current)
  const attrs = product.attrs || {}
  const setKind = (kind: ProductKind) => onChange({ ...product, kind })
  const setAttr = (key: string, v: string) => onChange({ ...product, kind: current, attrs: { ...attrs, [key]: v } })

  return (
    <div className="space-y-3 col-span-2">
      <div className="space-y-2">
        <label className="text-sm font-medium">Type de produit</label>
        <div className="flex flex-wrap gap-2">
          {allowed.map((k) => (
            <button key={k.kind} type="button" onClick={() => setKind(k.kind)}
              className={`px-3 py-1.5 text-sm rounded-lg border flex items-center gap-1.5 ${def.kind === k.kind ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50"}`}>
              <span>{k.icon}</span>{k.label}
            </button>
          ))}
        </div>
      </div>

      {def.fields.length > 0 && (
        <div className="grid grid-cols-2 gap-3 rounded-lg border p-3 bg-muted/20">
          {def.fields.map((f) => {
            const value = f.core ? (product[f.core] as string | undefined) || "" : attrs[f.key] || ""
            const set = (v: string) => (f.core ? onChange({ ...product, kind: current, [f.core]: v || undefined }) : setAttr(f.key, v))
            return (
              <div key={f.key} className={`space-y-1.5 ${f.type === "chips" ? "col-span-2" : ""}`}>
                <label className="text-xs font-medium text-muted-foreground">{f.label}</label>
                {f.type === "chips" ? <Chips options={f.options || []} value={value} onChange={set} />
                  : f.type === "select" ? (
                    <select className={selectCls} value={value} onChange={(e) => set(e.target.value)}>
                      <option value="">—</option>
                      {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : <Input type={f.core === "expiry" ? "date" : f.type} value={value} placeholder={f.placeholder} onChange={(e) => set(e.target.value)} />}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
