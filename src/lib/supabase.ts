"use client"

import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""

export const isSupabaseConfigured = !!(supabaseUrl && supabaseAnonKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

export async function fetchUserData(userId: string): Promise<any | null> {
  if (!supabase) return null
  const { data } = await supabase
    .from("user_data")
    .select("data")
    .eq("user_id", userId)
    .single()
  return data?.data ?? null
}

export async function saveUserDataToSupabase(userId: string, data: any) {
  if (!supabase) return
  await supabase.from("user_data").upsert(
    { user_id: userId, data, updated_at: new Date().toISOString() },
    { onConflict: "user_id" }
  )
}
