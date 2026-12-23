import type { PharmaStock } from "./store"

export const SOON_DAYS = 90

export type PharmaAlerts = {
  expired: PharmaStock[]   // lots périmés encore en stock
  soon: PharmaStock[]      // périment dans les 90 jours
  rupture: PharmaStock[]   // quantité à 0
  low: PharmaStock[]       // sous le seuil d'alerte
  total: number
}

export function daysUntil(dateStr: string, now = new Date()): number {
  const d = new Date(dateStr)
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((a - b) / 86400000)
}

export function computePharmaAlerts(stock: PharmaStock[], now = new Date()): PharmaAlerts {
  const expired: PharmaStock[] = [], soon: PharmaStock[] = [], rupture: PharmaStock[] = [], low: PharmaStock[] = []
  for (const s of stock) {
    if (s.quantite <= 0) { rupture.push(s); continue }
    const d = daysUntil(s.dateExpiration, now)
    if (Number.isNaN(d)) continue
    if (d < 0) expired.push(s)
    else if (d <= SOON_DAYS) soon.push(s)
    if (d >= 0 && s.quantite <= s.seuilAlerte) low.push(s)
  }
  soon.sort((a, b) => daysUntil(a.dateExpiration, now) - daysUntil(b.dateExpiration, now))
  return { expired, soon, rupture, low, total: expired.length + soon.length + rupture.length + low.length }
}
