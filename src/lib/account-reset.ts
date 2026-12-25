"use client"

import { useData } from "./store"
import { localdbGet, localdbSave } from "./localdb"
import { isSupabaseConfigured, supabase, saveUserDataToSupabase } from "./supabase"

type DeletedEntry = { type: string; id: number; deletedAt: number }

/**
 * Réinitialise toutes les données du compte, sur cet appareil ET sur le serveur.
 *
 * Les éléments supprimés sont notés comme « supprimés » (historique de suppression) :
 * ainsi, un autre appareil qui a encore les anciennes données ne les renvoie pas au serveur.
 * Le compte reste utilisable. Les paramètres de la boutique sont conservés.
 */
export async function resetAccountData(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Synchronisation non configurée : réinitialisation impossible.")
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Connexion Internet nécessaire. Sans elle, les anciennes données reviendraient depuis le serveur.")
  }

  const current = ((await localdbGet(userId)) ?? {}) as Record<string, unknown>
  const now = Date.now()
  const deletedItems: DeletedEntry[] = Array.isArray(current.deletedItems)
    ? [...(current.deletedItems as DeletedEntry[])]
    : []
  const next: Record<string, unknown> = { ...current }

  for (const key of Object.keys(current)) {
    const value = current[key]
    if (key === "deletedItems" || !Array.isArray(value)) continue
    for (const item of value as { id?: unknown }[]) {
      if (item && typeof item.id === "number") {
        deletedItems.push({ type: key, id: item.id, deletedAt: now })
      }
    }
    next[key] = []
  }

  next.deletedItems = deletedItems
  next.nextProductId = 1
  next.lastSync = now

  // Le serveur doit accepter d'abord : sinon rien n'est effacé localement.
  const ok = await saveUserDataToSupabase(userId, next, new Date(now).toISOString())
  if (!ok) throw new Error("Le serveur n'a pas accepté la réinitialisation. Rien n'a été effacé.")

  await localdbSave(userId, next)
  useData.setState(next as never)
}
