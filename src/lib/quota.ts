import { supabase } from "./supabase"

export type Quota = { utilise: number; limite: number; pourcent: number }

export const QUOTA_EVENT = "inventra-quota-exceeded"

export async function fetchQuota(): Promise<Quota | null> {
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) return null
  try {
    const { data, error } = await supabase.rpc("mon_stockage")
    if (error || !data) return null
    return data as Quota
  } catch { return null }
}

export function fmtSize(n: number): string {
  if (n < 1024) return `${n} o`
  if (n < 1048576) return `${(n / 1024).toFixed(1)} Ko`
  return `${(n / 1048576).toFixed(2)} Mo`
}

/** Taille JSON d'une valeur, en octets (même mesure que le serveur). */
export function sizeOf(v: unknown): number {
  try { return new TextEncoder().encode(JSON.stringify(v ?? null)).length } catch { return 0 }
}

export function quotaLevel(pct: number): "ok" | "warn" | "danger" {
  return pct >= 95 ? "danger" : pct >= 80 ? "warn" : "ok"
}
