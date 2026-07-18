const { createClient } = require("@supabase/supabase-js")
const db = require("./database")
const { BrowserWindow } = require("electron")

const SUPABASE_URL = process.env.SUPABASE_URL || ""
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || ""

let supabase = null
let syncInterval = null
let isOnline = false
let isSyncing = false

function initSupabase(url, anonKey) {
  const finalUrl = url || SUPABASE_URL
  const finalKey = anonKey || SUPABASE_ANON_KEY
  if (!finalUrl || !finalKey) {
    console.warn("[Sync] Supabase non configuré — sync désactivée")
    return false
  }
  supabase = createClient(finalUrl, finalKey)
  return true
}

function envoyerEtatConnexion(online) {
  isOnline = online
  BrowserWindow.getAllWindows().forEach((win) => {
    win.webContents.send("connexion:changed", online)
  })
}

async function syncToSupabase() {
  if (!supabase || !isOnline || isSyncing) return { envoyes: 0, erreurs: 0 }

  isSyncing = true
  let envoyes = 0
  let erreurs = 0

  try {
    const actions = ["insert", "update", "delete"]
    for (const action of actions) {
      const produits = db.getProduitsNonSyncByAction(action)
      for (const p of produits) {
        try {
          if (action === "delete") {
            if (p.supabase_id) {
              const { error } = await supabase
                .from("produits")
                .delete()
                .eq("id", p.supabase_id)
              if (error) throw error
            }
            db.marquerSync(p.id, null)
          } else {
            const payload = {
              code: p.code,
              nom: p.nom,
              prix: p.prix,
              categorie: p.categorie,
              stock: p.stock,
              updated_at: new Date().toISOString(),
            }

            if (action === "insert") {
              const { data, error } = await supabase
                .from("produits")
                .insert(payload)
                .select("id")
                .single()
              if (error) throw error
              db.marquerSync(p.id, data.id)
            } else {
              if (!p.supabase_id) {
                const { data, error } = await supabase
                  .from("produits")
                  .insert(payload)
                  .select("id")
                  .single()
                if (error) throw error
                db.marquerSync(p.id, data.id)
              } else {
                const { error } = await supabase
                  .from("produits")
                  .update(payload)
                  .eq("id", p.supabase_id)
                if (error) throw error
                db.marquerSync(p.id, p.supabase_id)
              }
            }
          }
          envoyes++
        } catch (err) {
          erreurs++
          db.ajouterLogSync("produit", "envoi", "erreur",
            `${p.code}: ${err.message}`)
        }
      }
    }

    const ventes = db.getVentesNonSync()
    for (const v of ventes) {
      try {
        const { error } = await supabase.from("ventes").insert({
          produit_code: v.produit_code,
          quantite: v.quantite,
          prix_unitaire: v.prix_unitaire,
          total: v.total,
          mode_paiement: v.mode_paiement,
          date_vente: v.date_vente,
          updated_at: new Date().toISOString(),
        })
        if (error) throw error
        db.marquerVenteSync(v.id)
        envoyes++
      } catch (err) {
        erreurs++
        db.ajouterLogSync("vente", "envoi", "erreur",
          `vente #${v.id}: ${err.message}`)
      }
    }

    if (envoyes > 0) {
      db.ajouterLogSync("sync", "envoi", "succes",
        `${envoyes} elements synchronises (${erreurs} erreurs)`)
    }
  } catch (err) {
    db.ajouterLogSync("sync", "envoi", "erreur", err.message)
  }

  isSyncing = false
  BrowserWindow.getAllWindows().forEach((win) => {
    win.webContents.send("sync:completed", { envoyes, erreurs })
  })

  return { envoyes, erreurs }
}

async function syncFromSupabase() {
  if (!supabase || !isOnline || isSyncing) return { recus: 0, erreurs: 0 }

  let recus = 0
  let erreurs = 0

  try {
    const { data, error } = await supabase
      .from("produits")
      .select("*")
      .order("updated_at", { ascending: false })

    if (error) throw error

    if (data) {
      for (const produit of data) {
        try {
          db.upsertProduitDepuisSupabase({
            supabase_id: produit.id,
            code: produit.code,
            nom: produit.nom,
            prix: produit.prix,
            categorie: produit.categorie,
            stock: produit.stock,
            date_ajout: produit.date_ajout,
          })
          recus++
        } catch (err) {
          erreurs++
        }
      }
    }

    if (recus > 0) {
      db.ajouterLogSync("sync", "reception", "succes",
        `${recus} produits recus de Supabase`)
    }
  } catch (err) {
    db.ajouterLogSync("sync", "reception", "erreur", err.message)
  }

  return { recus, erreurs }
}

async function startAutoSync() {
  if (syncInterval) clearInterval(syncInterval)

  syncInterval = setInterval(async () => {
    if (isOnline) {
      await syncToSupabase()
      await syncFromSupabase()
    }
  }, 30000)

  if (isOnline) {
    await syncToSupabase()
    await syncFromSupabase()
  }
}

function stopAutoSync() {
  if (syncInterval) {
    clearInterval(syncInterval)
    syncInterval = null
  }
}

function connecter(url, anonKey) {
  const ok = initSupabase(url, anonKey)
  if (ok) startAutoSync()
  return ok
}

function deconnecter() {
  stopAutoSync()
  supabase = null
}

function setOnline(online) {
  isOnline = online
  envoyerEtatConnexion(online)
  if (online) {
    syncToSupabase()
    syncFromSupabase()
  }
}

function getEtat() {
  return { isOnline, isSyncing, configure: !!supabase }
}

module.exports = {
  syncToSupabase,
  syncFromSupabase,
  startAutoSync,
  stopAutoSync,
  connecter,
  deconnecter,
  setOnline,
  getEtat,
  envoyerEtatConnexion,
}
