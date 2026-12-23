"use client"

import { useSyncExternalStore } from "react"
import { isSupabaseConfigured } from "@/lib/supabase"
import { Cloud, CloudOff, Loader2 } from "lucide-react"

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb)
  window.addEventListener("offline", cb)
  return () => {
    window.removeEventListener("online", cb)
    window.removeEventListener("offline", cb)
  }
}

export function SyncStatusIndicator() {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true)
  const syncing = false

  if (!isSupabaseConfigured) return null

  return (
    <div
      className="flex items-center gap-1.5 text-xs text-muted-foreground"
      title={online ? "Connecté à Supabase" : "Hors-ligne"}
    >
      {syncing ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-yellow-500" />
      ) : online ? (
        <Cloud className="h-3.5 w-3.5 text-green-500" />
      ) : (
        <CloudOff className="h-3.5 w-3.5 text-red-400" />
      )}
      <span className="hidden sm:inline">
        {syncing ? "Sync…" : online ? "En ligne" : "Hors-ligne"}
      </span>
    </div>
  )
}
