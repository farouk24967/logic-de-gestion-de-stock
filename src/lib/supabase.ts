"use client"

import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""

export const isSupabaseConfigured = !!(supabaseUrl && supabaseAnonKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        // Désactive le refresh automatique du token pour éviter ERR_INTERNET_DISCONNECTED
        autoRefreshToken: false,
        // Persist session dans localStorage
        persistSession: true,
        detectSessionInUrl: false,
      },
      global: {
        // Timeout court pour ne pas bloquer l'app
        fetch: (url, options) => {
          const controller = new AbortController()
          const id = setTimeout(() => controller.abort(), 20000)
          return fetch(url, { ...options, signal: controller.signal }).finally(
            () => clearTimeout(id)
          )
        },
      },
    })
  : null

/** Vérifie si Supabase est utilisable (configuré + en ligne) */
function isOnline(): boolean {
  if (typeof navigator === "undefined") return false
  return navigator.onLine
}

/**
 * Récupère les données d'un utilisateur depuis Supabase.
 * Retourne null si hors-ligne ou erreur réseau.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchUserData(userId: string): Promise<any | null> {
  if (!supabase || !isOnline()) return null
  try {
    const { data, error } = await supabase
      .from("user_data")
      .select("data")
      .eq("user_id", userId)
      .single()
    if (error) return null
    return data?.data ?? null
  } catch {
    return null
  }
}

/**
 * Date de dernière modification côté serveur (requête minuscule).
 * Renvoie null s'il n'y a pas encore de ligne, et undefined en cas d'erreur (hors ligne, session pas prête…).
 */
export async function fetchRemoteStamp(userId: string): Promise<string | null | undefined> {
  if (!supabase || !isOnline()) return undefined
  try {
    const { data, error } = await supabase.from("user_data").select("updated_at").eq("user_id", userId).maybeSingle()
    if (error) return undefined
    return data?.updated_at ?? null
  } catch {
    return undefined
  }
}

/**
 * Sauvegarde les données d'un utilisateur dans Supabase.
 * Ne fait rien si hors-ligne (les données restent dans IndexedDB).
 */
export async function saveUserDataToSupabase(
  userId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any,
  stamp: string = new Date().toISOString()
): Promise<boolean> {
  if (!supabase || !isOnline()) return false
  try {
    const { error } = await supabase.from("user_data").upsert(
      { user_id: userId, data, updated_at: stamp },
      { onConflict: "user_id" }
    )
    if (error && /QUOTA_DEPASSE/.test(error.message || "") && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("inventra-quota-exceeded", { detail: error.message }))
    }
    return !error
  } catch {
    return false
  }
}

/**
 * Démarre le refresh automatique du token seulement quand on est en ligne.
 * À appeler une fois après la restauration de session.
 */
export function startTokenRefresh() {
  if (!supabase) return
  if (typeof window === "undefined") return

  const tryRefresh = async () => {
    if (!isOnline()) return
    try {
      await supabase!.auth.getSession()
    } catch {}
  }

  // Refresh initial
  tryRefresh()

  // Refresh toutes les 10 minutes si en ligne
  setInterval(tryRefresh, 10 * 60 * 1000)

  // Refresh quand la connexion revient
  window.addEventListener("online", tryRefresh)
}
