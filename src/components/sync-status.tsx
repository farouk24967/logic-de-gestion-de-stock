"use client"

import { useEffect, useState } from "react"
import { isSupabaseConfigured, supabase } from "@/lib/supabase"
import { Cloud, CloudOff, Loader2 } from "lucide-react"

export function SyncStatusIndicator() {
  const [online, setOnline] = useState(true)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return

    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)
    setOnline(navigator.onLine)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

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
