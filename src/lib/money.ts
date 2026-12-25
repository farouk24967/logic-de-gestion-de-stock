"use client"

import { useData } from "./store"

export type CurrencyCode = "DZD" | "EUR" | "USD"

export const CURRENCIES: { code: CurrencyCode; label: string; locale: string }[] = [
  { code: "DZD", label: "Dinar algérien (DA)", locale: "fr-DZ" },
  { code: "EUR", label: "Euro (€)", locale: "fr-FR" },
  { code: "USD", label: "Dollar américain ($)", locale: "en-US" },
]

/** Formate un montant dans la devise choisie par la boutique. */
export function formatMoney(n: number, decimals = 2): string {
  const code = (useData.getState().settings?.currency as CurrencyCode) || "DZD"
  const cfg = CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0]
  return n.toLocaleString(cfg.locale, {
    style: "currency",
    currency: cfg.code,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}
