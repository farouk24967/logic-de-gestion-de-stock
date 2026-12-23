"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, Bell, HardDrive } from "lucide-react"
import { fetchQuota, fmtSize, quotaLevel, Quota, QUOTA_EVENT } from "@/lib/quota"
import { registerSW, getPushState, enablePush, PushState } from "@/lib/push"
import { useT } from "@/lib/i18n"

const DISMISS_KEY = "push_prompt_dismissed"

/** Bandeau d'alerte de stockage + invitation à activer les notifications sur le téléphone. */
export function QuotaWatcher() {
  const t = useT()
  const [q, setQ] = useState<Quota | null>(null)
  const [exceeded, setExceeded] = useState(false)
  const [push, setPush] = useState<PushState>("on")
  const [dismissed, setDismissed] = useState(true)

  const refresh = useCallback(async () => { const r = await fetchQuota(); if (r) { setQ(r); if (r.pourcent < 100) setExceeded(false) } }, [])

  useEffect(() => {
    registerSW()
    getPushState().then(setPush)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement au montage, pas de boucle de rendu
    try { setDismissed(localStorage.getItem(DISMISS_KEY) === "1") } catch {}
    refresh()
    const id = setInterval(refresh, 3 * 60 * 1000)
    const onExceeded = () => { setExceeded(true); refresh() }
    window.addEventListener(QUOTA_EVENT, onExceeded)
    window.addEventListener("online", refresh)
    return () => { clearInterval(id); window.removeEventListener(QUOTA_EVENT, onExceeded); window.removeEventListener("online", refresh) }
  }, [refresh])

  const pct = q?.pourcent ?? 0
  const level = exceeded ? "danger" : quotaLevel(pct)

  return (
    <>
      {q && level !== "ok" && (
        <Link href="/stockage" className={`flex items-center gap-2 px-4 sm:px-6 py-2 text-sm border-b ${level === "danger" ? "bg-destructive/10 text-destructive" : "bg-orange-500/10 text-orange-600"}`}>
          <HardDrive size={16} className="shrink-0" />
          <span className="truncate">
            {exceeded || pct >= 100
              ? `Limite de stockage atteinte (${fmtSize(q.utilise)} / ${fmtSize(q.limite)}) : les nouvelles données ne sont plus enregistrées en ligne. Supprimez des données.`
              : `${t("Stockage")} ${Math.floor(pct)} % (${fmtSize(q.utilise)} / ${fmtSize(q.limite)}) : réduisez ou supprimez des données.`}
          </span>
        </Link>
      )}
      {push === "off" && !dismissed && (
        <div className="flex items-center gap-3 px-4 sm:px-6 py-2 text-sm border-b bg-primary/5">
          <Bell size={16} className="shrink-0 text-primary" />
          <span className="flex-1">Recevez une alerte sur ce téléphone quand votre stockage approche de la limite.</span>
          <button className="font-medium text-primary hover:underline" onClick={async () => { const r = await enablePush(); setPush(await getPushState()); if (!r.ok && r.error) alert(r.error) }}>
            {t("Activer")}
          </button>
          <button className="text-muted-foreground hover:underline" onClick={() => { try { localStorage.setItem(DISMISS_KEY, "1") } catch {}; setDismissed(true) }}>
            {t("Plus tard")}
          </button>
        </div>
      )}
      {exceeded && !q && (
        <div className="flex items-center gap-2 px-4 py-2 text-sm bg-destructive/10 text-destructive border-b"><AlertTriangle size={16} />Limite de stockage atteinte.</div>
      )}
    </>
  )
}
