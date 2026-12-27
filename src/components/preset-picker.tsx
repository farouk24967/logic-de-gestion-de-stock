"use client"

import { Check } from "lucide-react"
import { PRESETS, MAX_PRESETS } from "@/lib/business-presets"

/** Choix des métiers (1 à 7), partagé par la page de bienvenue et Paramètres. */
export function PresetPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const toggle = (id: string) => {
    if (value.includes(id)) return onChange(value.filter((x) => x !== id))
    if (value.length >= MAX_PRESETS) return
    onChange([...value, id])
  }
  const full = value.length >= MAX_PRESETS
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Choisissez jusqu&apos;à {MAX_PRESETS} métiers : <span className="font-medium text-foreground">{value.length}/{MAX_PRESETS}</span>
        {full && " — maximum atteint, décochez-en un pour changer."}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {PRESETS.map((p) => {
          const on = value.includes(p.id)
          const locked = !on && full
          return (
            <button key={p.id} type="button" onClick={() => toggle(p.id)} disabled={locked}
              className={`relative flex items-center gap-4 p-4 rounded-2xl border text-left transition-all ${on ? "border-primary bg-primary/5 ring-2 ring-primary" : locked ? "opacity-40" : "hover:-translate-y-0.5 hover:shadow-md hover:bg-muted/40"}`}>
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
  )
}
