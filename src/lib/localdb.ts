/**
 * localdb.ts — Couche de persistance locale basée sur IndexedDB
 *
 * Joue le rôle d'une base SQLite dans le navigateur :
 * - Stockage structuré, persistant, sans limite (contrairement à localStorage ~5 Mo)
 * - Synchronisé avec Supabase quand on est en ligne
 * - Fonctionne entièrement hors-ligne
 *
 * Schéma (équivalent SQL) :
 *   TABLE user_data (
 *     user_id TEXT PRIMARY KEY,
 *     data    OBJECT,          -- objet JS natif
 *     updated_at INTEGER       -- timestamp ms
 *   )
 *   TABLE sync_queue (
 *     id         INTEGER PRIMARY KEY AUTOINCREMENT,
 *     user_id    TEXT,
 *     created_at INTEGER
 *   )
 */

const DB_NAME = "inventra_local"
const DB_VERSION = 2

const STORE_DATA = "user_data"
const STORE_QUEUE = "sync_queue"

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)

    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE_DATA)) {
        db.createObjectStore(STORE_DATA, { keyPath: "user_id" })
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, {
          keyPath: "id",
          autoIncrement: true,
        })
      }
    }

    req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result)
    req.onerror = () => reject(req.error)
  })
}

/** Lire les données d'un utilisateur depuis IndexedDB */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function localdbGet(userId: string): Promise<any | null> {
  try {
    const db = await openDB()
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_DATA, "readonly")
      const req = tx.objectStore(STORE_DATA).get(userId)
      req.onsuccess = () => {
        const row = req.result
        if (!row) {
          // Migration automatique depuis localStorage
          try {
            const raw = localStorage.getItem(`app_data_${userId}`)
            if (raw) {
              const parsed = JSON.parse(raw)
              // Sauvegarder dans IndexedDB en arrière-plan
              localdbSave(userId, parsed).catch(() => {})
              resolve(parsed)
              return
            }
          } catch {}
          resolve(null)
          return
        }
        resolve(row.data ?? null)
      }
      req.onerror = () => resolve(null)
    })
  } catch {
    // Fallback localStorage si IndexedDB non disponible
    try {
      const raw = localStorage.getItem(`app_data_${userId}`)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }
}
/** Sauvegarder les données d'un utilisateur dans IndexedDB */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function localdbSave(userId: string, data: any): Promise<void> {
  // Toujours écrire dans localStorage aussi (compatibilité Electron)
  try {
    localStorage.setItem(`app_data_${userId}`, JSON.stringify(data))
  } catch {}

  try {
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DATA, "readwrite")
      const req = tx.objectStore(STORE_DATA).put({
        user_id: userId,
        data: data, // IndexedDB stocke des objets JS natifs directement
        updated_at: Date.now(),
      })
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  } catch {
    // localStorage déjà écrit ci-dessus, on ignore l'erreur IndexedDB
  }
}

/** Supprimer les données d'un utilisateur */
export async function localdbDelete(userId: string): Promise<void> {
  try {
    localStorage.removeItem(`app_data_${userId}`)
  } catch {}
  try {
    const db = await openDB()
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_DATA, "readwrite")
      tx.objectStore(STORE_DATA).delete(userId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
  } catch {}
}

/**
 * Ajouter une entrée dans la queue de sync hors-ligne.
 * Appelé quand une mutation est faite sans connexion.
 */
export async function enqueueSyncRequest(userId: string): Promise<void> {
  try {
    const db = await openDB()
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite")
      tx.objectStore(STORE_QUEUE).put({
        user_id: userId,
        created_at: Date.now(),
      })
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
  } catch {}
}

/**
 * Récupérer la liste des userId en attente de sync, puis vider la queue.
 * Appelé quand la connexion revient.
 */
export async function drainSyncQueue(): Promise<string[]> {
  const userIds: string[] = []
  try {
    const db = await openDB()
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite")
      const store = tx.objectStore(STORE_QUEUE)
      const req = store.getAll()
      req.onsuccess = () => {
        const rows = req.result || []
        const seen = new Set<string>()
        for (const row of rows) {
          if (!seen.has(row.user_id)) {
            seen.add(row.user_id)
            userIds.push(row.user_id)
          }
        }
        store.clear()
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      }
      req.onerror = () => resolve()
    })
  } catch {}
  return userIds
}

/** Vérifie si IndexedDB est disponible dans cet environnement */
export function isIndexedDBAvailable(): boolean {
  return typeof window !== "undefined" && !!window.indexedDB
}
