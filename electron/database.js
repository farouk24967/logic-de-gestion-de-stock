const Database = require("better-sqlite3")
const path = require("path")
const { app } = require("electron")

const userDataPath = app.getPath("userData")
const dbPath = path.join(userDataPath, "inventra.db")

let db

function getDB() {
  if (!db) {
    db = new Database(dbPath)
    db.pragma("journal_mode = WAL")
    db.pragma("foreign_keys = ON")
    initTables()
  }
  return db
}

function initTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS produits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supabase_id TEXT,
      code TEXT UNIQUE NOT NULL,
      nom TEXT NOT NULL DEFAULT '',
      prix REAL DEFAULT 0,
      categorie TEXT DEFAULT '',
      stock INTEGER DEFAULT 0,
      date_ajout TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      synced INTEGER DEFAULT 0,
      action TEXT DEFAULT 'insert'
    );

    CREATE TABLE IF NOT EXISTS ventes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supabase_id TEXT,
      produit_code TEXT,
      quantite INTEGER DEFAULT 1,
      prix_unitaire REAL DEFAULT 0,
      total REAL DEFAULT 0,
      mode_paiement TEXT DEFAULT 'cash',
      date_vente TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      synced INTEGER DEFAULT 0,
      action TEXT DEFAULT 'insert'
    );

    CREATE TABLE IF NOT EXISTS logs_sync (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      direction TEXT NOT NULL,
      statut TEXT NOT NULL,
      details TEXT,
      date_sync TEXT DEFAULT (datetime('now'))
    );
  `)
}

function ajouterProduit(produit) {
  const db = getDB()
  const stmt = db.prepare(`
    INSERT INTO produits (code, nom, prix, categorie, stock, date_ajout, updated_at, synced, action)
    VALUES (@code, @nom, @prix, @categorie, @stock, datetime('now'), datetime('now'), 0, 'insert')
  `)
  const result = stmt.run(produit)
  return { id: result.lastInsertRowid, ...produit }
}

function modifierProduit(id, data) {
  const db = getDB()
  const sets = Object.keys(data)
    .filter(k => k !== "id" && k !== "supabase_id")
    .map(k => `${k} = @${k}`)
    .join(", ")
  const stmt = db.prepare(`
    UPDATE produits SET ${sets}, updated_at = datetime('now'), synced = 0, action = 'update'
    WHERE id = @id
  `)
  stmt.run({ id, ...data })
}

function supprimerProduit(id) {
  const db = getDB()
  db.prepare(`
    UPDATE produits SET synced = 0, action = 'delete', updated_at = datetime('now')
    WHERE id = ?
  `).run(id)
}

function getProduitsNonSync() {
  const db = getDB()
  return db.prepare("SELECT * FROM produits WHERE synced = 0").all()
}

function getProduitsNonSyncInsert() {
  const db = getDB()
  return db.prepare("SELECT * FROM produits WHERE synced = 0 AND action = 'insert'").all()
}

function getProduitsNonSyncUpdate() {
  const db = getDB()
  return db.prepare("SELECT * FROM produits WHERE synced = 0 AND action = 'update'").all()
}

function getProduitsNonSyncDelete() {
  const db = getDB()
  return db.prepare("SELECT * FROM produits WHERE synced = 0 AND action = 'delete'").all()
}

function getProduitsNonSyncByAction(action) {
  const db = getDB()
  return db.prepare("SELECT * FROM produits WHERE synced = 0 AND action = ?").all(action)
}

function marquerSync(id, supabaseId) {
  const db = getDB()
  db.prepare(
    "UPDATE produits SET synced = 1, supabase_id = COALESCE(?, supabase_id) WHERE id = ?"
  ).run(supabaseId || null, id)
}

function upsertProduitDepuisSupabase(produit) {
  const db = getDB()
  const existant = db.prepare("SELECT id FROM produits WHERE code = ?").get(produit.code)
  if (existant) {
    db.prepare(`
      UPDATE produits SET nom = @nom, prix = @prix, categorie = @categorie,
        stock = @stock, updated_at = datetime('now'), synced = 1,
        supabase_id = @supabase_id
      WHERE code = @code
    `).run(produit)
  } else {
    db.prepare(`
      INSERT INTO produits (supabase_id, code, nom, prix, categorie, stock, date_ajout, updated_at, synced, action)
      VALUES (@supabase_id, @code, @nom, @prix, @categorie, @stock, @date_ajout, datetime('now'), 1, 'insert')
    `).run(produit)
  }
}

function getAllProduits() {
  const db = getDB()
  return db.prepare("SELECT * FROM produits WHERE action != 'delete' OR synced = 0").all()
}

function ajouterVente(vente) {
  const db = getDB()
  const stmt = db.prepare(`
    INSERT INTO ventes (produit_code, quantite, prix_unitaire, total, mode_paiement, date_vente, updated_at, synced, action)
    VALUES (@produit_code, @quantite, @prix_unitaire, @total, @mode_paiement, datetime('now'), datetime('now'), 0, 'insert')
  `)
  return stmt.run(vente)
}

function getVentesNonSync() {
  const db = getDB()
  return db.prepare("SELECT * FROM ventes WHERE synced = 0").all()
}

function getAllVentes() {
  const db = getDB()
  return db.prepare("SELECT * FROM ventes ORDER BY date_vente DESC").all()
}

function marquerVenteSync(id) {
  const db = getDB()
  db.prepare("UPDATE ventes SET synced = 1 WHERE id = ?").run(id)
}

function ajouterLogSync(type, direction, statut, details) {
  const db = getDB()
  db.prepare(`
    INSERT INTO logs_sync (type, direction, statut, details, date_sync)
    VALUES (?, ?, ?, ?, datetime('now'))
  `).run(type, direction, statut, details || "")
}

function getLogsSync(limit = 50) {
  const db = getDB()
  return db.prepare("SELECT * FROM logs_sync ORDER BY date_sync DESC LIMIT ?").all(limit)
}

function getStats() {
  const db = getDB()
  const total = db.prepare("SELECT COUNT(*) as count FROM produits").get()
  const enAttente = db.prepare("SELECT COUNT(*) as count FROM produits WHERE synced = 0").get()
  const supprimes = db.prepare("SELECT COUNT(*) as count FROM produits WHERE action = 'delete'").get()
  return {
    total: total.count,
    enAttente: enAttente.count,
    supprimes: supprimes.count,
  }
}

module.exports = {
  getDB,
  ajouterProduit,
  modifierProduit,
  supprimerProduit,
  getProduitsNonSync,
  getProduitsNonSyncByAction,
  marquerSync,
  upsertProduitDepuisSupabase,
  getAllProduits,
  ajouterVente,
  getVentesNonSync,
  getAllVentes,
  marquerVenteSync,
  ajouterLogSync,
  getLogsSync,
  getStats,
}
