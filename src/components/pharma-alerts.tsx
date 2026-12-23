"use client"

import Link from "next/link"
import { useMemo } from "react"
import { AlertTriangle, CalendarClock, PackageX, TrendingDown } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useData, PharmaStock } from "@/lib/store"
import { computePharmaAlerts, daysUntil } from "@/lib/alerts"
import { useT } from "@/lib/i18n"

function Group({ icon, title, color, items, detail }: {
  icon: React.ReactNode; title: string; color: string; items: PharmaStock[]; detail: (s: PharmaStock) => string
}) {
  if (items.length === 0) return null
  return (
    <div className="space-y-1.5">
      <div className={`flex items-center gap-2 text-sm font-semibold ${color}`}>
        {icon}<span>{title}</span>
        <span className="ml-auto px-2 py-0.5 rounded-full text-xs bg-current/10">{items.length}</span>
      </div>
      <ul className="space-y-1">
        {items.slice(0, 5).map((s) => (
          <li key={s.id} className="flex justify-between gap-3 text-sm">
            <span className="truncate">{s.nomMarque} <span className="text-muted-foreground">· {s.numLot}</span></span>
            <span className="text-muted-foreground whitespace-nowrap">{detail(s)}</span>
          </li>
        ))}
        {items.length > 5 && <li className="text-xs text-muted-foreground">+ {items.length - 5}</li>}
      </ul>
    </div>
  )
}

export function PharmaAlertsCard() {
  const t = useT()
  const pharmaStock = useData((s) => s.pharmaStock)
  const a = useMemo(() => computePharmaAlerts(pharmaStock), [pharmaStock])
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base"><AlertTriangle size={18} className="text-orange-500" />{t("Alertes stock")}</CardTitle>
        <Link href="/pharma/stock" className="text-sm text-primary hover:underline">{t("Voir le stock")}</Link>
      </CardHeader>
      <CardContent className="space-y-4">
        {a.total === 0 && <p className="text-sm text-muted-foreground">{t("Aucune alerte, tout est en ordre.")}</p>}
        <Group icon={<CalendarClock size={16} />} title={t("Lots expirés")} color="text-destructive" items={a.expired}
          detail={(s) => `${s.quantite} · ${new Date(s.dateExpiration).toLocaleDateString("fr-FR")}`} />
        <Group icon={<CalendarClock size={16} />} title={t("Expirent bientôt (90 jours)")} color="text-orange-500" items={a.soon}
          detail={(s) => `${daysUntil(s.dateExpiration)} ${t("jours")} · ${s.quantite}`} />
        <Group icon={<PackageX size={16} />} title={t("Rupture de stock")} color="text-destructive" items={a.rupture}
          detail={() => "0"} />
        <Group icon={<TrendingDown size={16} />} title={t("Sous le seuil d'alerte")} color="text-yellow-600" items={a.low}
          detail={(s) => `${s.quantite} / ${s.seuilAlerte}`} />
      </CardContent>
    </Card>
  )
}

/** Bandeau compact affiché en haut de toutes les pages pour une pharmacie. */
export function PharmaAlertsBanner() {
  const t = useT()
  const pharmaStock = useData((s) => s.pharmaStock)
  const a = useMemo(() => computePharmaAlerts(pharmaStock), [pharmaStock])
  if (a.total === 0) return null
  const parts: string[] = []
  if (a.expired.length) parts.push(`${a.expired.length} ${t("Lots expirés")}`)
  if (a.soon.length) parts.push(`${a.soon.length} ${t("Expirent bientôt (90 jours)")}`)
  if (a.rupture.length) parts.push(`${a.rupture.length} ${t("Rupture de stock")}`)
  if (a.low.length) parts.push(`${a.low.length} ${t("Sous le seuil d'alerte")}`)
  const critical = a.expired.length > 0 || a.rupture.length > 0
  return (
    <Link href="/pharma" className={`flex items-center gap-2 px-4 sm:px-6 py-2 text-sm border-b ${critical ? "bg-destructive/10 text-destructive" : "bg-orange-500/10 text-orange-600"}`}>
      <AlertTriangle size={16} className="shrink-0" />
      <span className="truncate">{parts.join(" · ")}</span>
    </Link>
  )
}
