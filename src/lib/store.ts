"use client"

import { create } from "zustand"
import type { ProductKind } from "./product-kinds"
import { supabase, isSupabaseConfigured, fetchUserData, fetchRemoteStamp, saveUserDataToSupabase, startTokenRefresh } from "./supabase"
import { localdbGet, localdbSave, localdbDelete, enqueueSyncRequest, drainSyncQueue } from "./localdb"

declare global {
  interface Window {
    electronStorage?: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      get: (key: string) => Promise<any>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      set: (key: string, data: any) => Promise<boolean>
      remove: (key: string) => Promise<boolean>
      keys: () => Promise<string[]>
    }
  }
}

const isElectron = typeof window !== "undefined" && !!window.electronStorage

async function syncFromFileToLocal(key: string) {
  if (!isElectron) return
  try {
    const data = await window.electronStorage!.get(key)
    if (data !== null) {
      localStorage.setItem(key, JSON.stringify(data))
    }
  } catch {}
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function saveToBoth(key: string, value: any) {
  localStorage.setItem(key, JSON.stringify(value))
  if (isElectron) {
    try {
      await window.electronStorage!.set(key, value)
    } catch {}
  }
}

function removeFromBoth(key: string) {
  localStorage.removeItem(key)
  if (isElectron) {
    window.electronStorage!.remove(key).catch(() => {})
  }
}

function autoBackup(userId: string, data: UserData) {
  try {
    localStorage.setItem(`backup_app_data_${userId}`, JSON.stringify(data))
    localStorage.setItem("backup_timestamp", Date.now().toString())
  } catch {}
}

export function checkForDataLoss(): { lost: boolean; hasBackup: boolean } {
  try {
    const currentUser = localStorage.getItem("app_current_user")
    if (!currentUser) return { lost: false, hasBackup: false }
    const user = JSON.parse(currentUser)
    if (!user?.id) return { lost: false, hasBackup: false }
    const key = `app_data_${user.id}`
    const data = localStorage.getItem(key)
    const backup = localStorage.getItem(`backup_${key}`)
    const lost = !data || data === "{}"
    const hasBackup = !!backup && backup !== "{}"
    if (lost && hasBackup) {
      localStorage.setItem(key, backup)
      return { lost: true, hasBackup: true }
    }
    return { lost, hasBackup }
  } catch {
    return { lost: false, hasBackup: false }
  }
}

export type Role = "proprietaire" | "gerant" | "vendeur"
// id = identifiant du propriétaire des données (partagé avec son équipe) ; authId = identifiant du compte connecté
export type User = { id: string; username: string; authId?: string; role?: Role; isAdmin?: boolean; expireLe?: string | null }

export type Product = {
  _updatedAt?: number;
  id: number; name: string; sku: string; barcode: string; category: string
  cost_price: number; selling_price: number; stock: number; min_stock: number
  image: string; images: string[]; notes: string; tags: string[]
  status: "active" | "draft" | "archived"
  /** Date de péremption (AAAA-MM-JJ) et numéro de lot, optionnels */
  expiry?: string; lot?: string
  /** Type de produit (vêtements, chaussures, aliment, voiture, moto…) et ses informations propres */
  kind?: ProductKind; attrs?: Record<string, string>
}

/** Mouvement de crédit/dette : montant > 0 = on augmente ce qui est dû, < 0 = paiement reçu/effectué */
export type LedgerEntry = { id: number; date: string; amount: number; note: string }

export type Customer = {
  _updatedAt?: number;
  id: number; name: string; email: string; phone: string; address: string
  points: number; orders: number; lastPurchase: string; spent: number
  notes: string
  /** Crédit client : ce que le client nous doit */
  balance?: number; ledger?: LedgerEntry[]
}

export type Supplier = {
  _updatedAt?: number;
  id: number; name: string; contact: string; email: string
  phone: string; address: string; notes: string
  /** Dette fournisseur : ce que nous lui devons */
  balance?: number; ledger?: LedgerEntry[]
}

export type Employee = {
  _updatedAt?: number;
  id: number; name: string; role: string; email: string; phone: string
  salary: number; hireDate: string
}

export type Sale = {
  _updatedAt?: number;
  id: number
  items: { productId: number; name: string; price: number; quantity: number }[]
  total: number; discount: number; paymentMethod: string
  date: string; customerId?: number; couponId?: number
}

export type InventoryMovement = {
  _updatedAt?: number;
  id: number; productId: number; productName: string
  type: "in" | "out"; quantity: number; date: string; reason: string
}

export type Category = {
  _updatedAt?: number;
  id: number; name: string; description: string; color: string
}

export type Expense = {
  _updatedAt?: number;
  id: number; title: string; amount: number; category: string
  date: string; notes: string
}

export type BusinessType = "retail" | "restaurant" | "ecommerce" | "logistics" | "industrial" | "pharma"

export type MenuItem = {
  _updatedAt?: number;
  id: number; name: string; description: string; price: number; cost: number
  category: string; image: string; available: boolean
  ingredients: { productId: number; name: string; quantity: number; unit: string }[]
  prepTime: number; sellCount: number
}

export type Table = {
  _updatedAt?: number;
  id: number; name: string; seats: number; status: "free" | "occupied" | "reserved"
  server: string; orderId?: number
}

export type EcomChannel = {
  _updatedAt?: number;
  id: number; name: string; type: "shopify" | "woocommerce" | "etsy" | "amazon" | "manual"
  url: string; syncStock: boolean; lastSync: string
}

export type ReorderRule = {
  _updatedAt?: number;
  id: number; productId: number; productName: string
  minStock: number; maxStock: number; quantity: number; supplierId?: number
  autoOrder: boolean; active: boolean
}

export type Warehouse = {
  _updatedAt?: number;
  id: number; name: string; location: string; manager: string
  zones: { id: number; name: string; capacity: number; used: number }[]
}

export type Shipment = {
  _updatedAt?: number;
  id: number; reference: string; status: "pending" | "picking" | "packed" | "shipped" | "delivered"
  items: { productId: number; name: string; quantity: number }[]
  origin: string; destination: string; carrier: string; tracking: string
  date: string; estimatedDelivery: string
}

export type SerialBatch = {
  _updatedAt?: number;
  id: number; productId: number; productName: string; type: "serial" | "batch"
  value: string; stock: number; expiryDate: string; manufacturingDate: string
  location: string; status: "active" | "reserved" | "expired" | "shipped"
}

export type BOM = {
  _updatedAt?: number;
  id: number; productId: number; productName: string
  components: { productId: number; name: string; quantity: number; unit: string; cost: number }[]
  totalCost: number; outputQuantity: number; notes: string
}

export type PharmaStock = {
  _updatedAt?: number;
  id: number
  medicamentId: number
  nomMarque: string
  dci: string
  forme: string
  dosage: string
  numLot: string
  dateExpiration: string
  quantite: number
  prixAchat: number
  prixVente: number
  emplacement: string
  fournisseurId?: number
  dateEntree: string
  seuilAlerte: number
}

export type PharmaVente = {
  _updatedAt?: number;
  id: number
  date: string
  items: { stockId: number; nom: string; quantite: number; prixUnitaire: number }[]
  total: number
  ordonnance: boolean
  clientId?: number
}

export type Coupon = {
  _updatedAt?: number;
  id: number; code: string; discount: number; type: "percentage" | "fixed"
  minAmount: number; usageLimit: number; usedCount: number; active: boolean
}

export type Notification = {
  _updatedAt?: number;
  id: number; message: string; type: "info" | "success" | "warning" | "error"
  read: boolean; date: string; link?: string
}

export type StoreSettings = {
  _updatedAt?: number;
  storeName: string; email: string; phone: string; address: string
  currency: string; language: string; logo: string
  facebook: string; instagram: string; tiktok: string; twitter: string
  whatsapp: string
  businessType: BusinessType
  /** Métiers activés (plusieurs possibles : commerce + restaurant + entrepôt…). Absent = seulement businessType. */
  modules?: BusinessType[]
  /** Options activables (absent = activé) */
  features?: Partial<Record<FeatureKey, boolean>>
  /** Le commerçant a choisi ses catégories : plus aucune catégorie n'est créée automatiquement */
  categoriesChosen?: boolean
  /** Page de bienvenue déjà passée (ou ignorée) */
  welcomed?: boolean
  /** Métier choisi à la bienvenue (voir business-presets) et ses modules propres */
  /** Identifiants des métiers choisis, séparés par des virgules (5 à 7 maximum) */
  preset?: string
  extras?: ExtraModule[]
  onboarded: boolean
}

export type FeatureKey = "etiquettes" | "credits" | "peremption" | "inventaire" | "aide"
export const FEATURES: { key: FeatureKey; label: string; desc: string }[] = [
  { key: "etiquettes", label: "Codes-barres et étiquettes", desc: "Génération de codes-barres et impression d'étiquettes" },
  { key: "credits", label: "Crédits clients et dettes fournisseurs", desc: "Suivi de ce que vos clients vous doivent et de ce que vous devez" },
  { key: "peremption", label: "Dates de péremption", desc: "Alertes des produits périmés ou bientôt périmés" },
  { key: "inventaire", label: "Inventaire de stock", desc: "Comptage physique et correction des écarts" },
  { key: "aide", label: "Support et formation", desc: "Guides pas à pas et contact du support" },
]
export const featureOn = (s: Pick<StoreSettings, "features"> | undefined, k: FeatureKey) => s?.features?.[k] !== false

/** Le module de ce métier est-il activé ? (commerce, restaurant, e-commerce, logistique, industriel, pharmacie) */
export function hasModule(s: Pick<StoreSettings, "businessType" | "modules"> | undefined, t: BusinessType): boolean {
  if (!s) return false
  return s.businessType === t || !!s.modules?.includes(t)
}

/** Intervention / réparation / devis, ou location de matériel (même structure, statuts différents) */
export type JobKind = "intervention" | "location"
export type Job = {
  _updatedAt?: number
  id: number; kind: JobKind; title: string; client: string; asset: string
  status: string
  parts: { productId: number; name: string; qty: number }[]
  amount: number; start: string; end: string; notes: string
  /** Caution (location) */
  deposit?: number
  /** Les pièces ont déjà été retirées du stock */
  stockApplied?: boolean
}

export type ExtraModule = "interventions" | "location"

type UserData = {
  lastSync?: number;
  deletedItems: { type: string, id: number, deletedAt: number }[];
  products: Product[]; customers: Customer[]; suppliers: Supplier[]
  employees: Employee[]; sales: Sale[]; inventory: InventoryMovement[]
  categories: Category[]; expenses: Expense[]; coupons: Coupon[]
  notifications: Notification[]; settings: StoreSettings
  nextProductId: number
  jobs: Job[]
  menuItems: MenuItem[]; tables: Table[]
  ecomChannels: EcomChannel[]; reorderRules: ReorderRule[]
  warehouses: Warehouse[]; shipments: Shipment[]
  serialBatches: SerialBatch[]; boms: BOM[]
  pharmaStock: PharmaStock[]; pharmaVentes: PharmaVente[]
}

type AuthState = {
  user: User | null; loading: boolean
  login: (username: string, password: string) => Promise<boolean | string>
  logout: () => void
  restoreSession: () => Promise<void>
  deleteAccount: () => Promise<boolean>
}

type DataState = {
  products: Product[]; customers: Customer[]; suppliers: Supplier[]
  employees: Employee[]; sales: Sale[]; inventory: InventoryMovement[]
  categories: Category[]; expenses: Expense[]; coupons: Coupon[]
  notifications: Notification[]; settings: StoreSettings
  menuItems: MenuItem[]; tables: Table[]
  ecomChannels: EcomChannel[]; reorderRules: ReorderRule[]
  warehouses: Warehouse[]; shipments: Shipment[]
  serialBatches: SerialBatch[]; boms: BOM[]
  jobs: Job[]
  addJob: (j: Job) => void; updateJob: (j: Job) => void; deleteJob: (id: number) => void
  loadUserData: (userId: string) => Promise<void>
  addProduct: (p: Product) => void; updateProduct: (p: Product) => void; deleteProduct: (id: number) => void
  addCustomer: (c: Customer) => void; updateCustomer: (c: Customer) => void; deleteCustomer: (id: number) => void
  addSupplier: (s: Supplier) => void; updateSupplier: (s: Supplier) => void; deleteSupplier: (id: number) => void
  addEmployee: (e: Employee) => void; updateEmployee: (e: Employee) => void; deleteEmployee: (id: number) => void
  addSale: (s: Sale) => void
  addExpense: (e: Expense) => void; deleteExpense: (id: number) => void
  addCoupon: (c: Coupon) => void; updateCoupon: (c: Coupon) => void; deleteCoupon: (id: number) => void
  addCategory: (c: Category) => void; updateCategory: (c: Category) => void; deleteCategory: (id: number) => void
  addNotification: (n: Notification) => void; markNotificationRead: (id: number) => void; clearNotifications: () => void
  addInventoryMovement: (m: InventoryMovement) => void
  updateProductStock: (productId: number, quantity: number) => void
  updateSettings: (s: StoreSettings) => void
  generateSku: (category: string) => string
  generateBarcode: () => string
  getNextProductId: () => number
  addMenuItem: (m: MenuItem) => void; updateMenuItem: (m: MenuItem) => void; deleteMenuItem: (id: number) => void
  addTable: (t: Table) => void; updateTable: (t: Table) => void; deleteTable: (id: number) => void
  addEcomChannel: (c: EcomChannel) => void; updateEcomChannel: (c: EcomChannel) => void; deleteEcomChannel: (id: number) => void
  addReorderRule: (r: ReorderRule) => void; updateReorderRule: (r: ReorderRule) => void; deleteReorderRule: (id: number) => void
  addWarehouse: (w: Warehouse) => void; updateWarehouse: (w: Warehouse) => void; deleteWarehouse: (id: number) => void
  addShipment: (s: Shipment) => void; updateShipment: (s: Shipment) => void; deleteShipment: (id: number) => void
  addSerialBatch: (s: SerialBatch) => void; updateSerialBatch: (s: SerialBatch) => void; deleteSerialBatch: (id: number) => void
  addBOM: (b: BOM) => void; updateBOM: (b: BOM) => void; deleteBOM: (id: number) => void
  pharmaStock: PharmaStock[]; pharmaVentes: PharmaVente[]
  addPharmaStock: (p: PharmaStock) => void; updatePharmaStock: (p: PharmaStock) => void; deletePharmaStock: (id: number) => void
  addPharmaVente: (v: PharmaVente) => void
  updatePharmaStockQuantite: (stockId: number, quantite: number) => void
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: "Mon Magasin", email: "", phone: "", address: "",
  currency: "DZD", language: "fr", logo: "",
  facebook: "", instagram: "", tiktok: "", twitter: "", whatsapp: "",
  businessType: "retail", onboarded: true,
}

const EMPTY_DATA: UserData = {
  lastSync: 0,
  deletedItems: [],
  products: [], customers: [], suppliers: [], employees: [], sales: [],
  inventory: [], categories: [
    { id: 1, name: "Électronique", description: "Appareils électroniques", color: "#6366f1" },
    { id: 2, name: "Vêtements", description: "Habits et accessoires", color: "#ec4899" },
    { id: 3, name: "Alimentation", description: "Produits alimentaires", color: "#22c55e" },
    { id: 4, name: "Accessoires", description: "Accessoires divers", color: "#f59e0b" },
  ], expenses: [], coupons: [], notifications: [],
  settings: { ...DEFAULT_SETTINGS, onboarded: false },
  nextProductId: 1,
  jobs: [],
  menuItems: [], tables: [],
  ecomChannels: [], reorderRules: [],
  warehouses: [], shipments: [],
  serialBatches: [], boms: [],
  pharmaStock: [], pharmaVentes: [],
}

// ─── Helpers de stockage ───────────────────────────────────────────────────────

/** Lire depuis IndexedDB (avec fallback localStorage) */
async function loadUserDataFromStorage(userId: string): Promise<UserData | null> {
  try {
    return await localdbGet(userId)
  } catch {
    try {
      const raw = localStorage.getItem(`app_data_${userId}`)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }
}

/**
 * Sauvegarder dans IndexedDB + localStorage + Supabase (si en ligne).
 * Si hors-ligne, enregistre dans la sync queue pour pousser plus tard.
 */
async function saveUserDataToStorage(userId: string, data: UserData) {
  // 1. Sauvegarder localement (IndexedDB + localStorage)
  await localdbSave(userId, data)
  autoBackup(userId, data)

  // 2. Si en ligne → Supabase immédiatement
  if (isSupabaseConfigured && supabase && typeof navigator !== "undefined" && navigator.onLine) {
    pushSafely(userId, data).catch(() => {})
  } else if (isSupabaseConfigured) {
    // Hors-ligne → enregistrer dans la queue
    enqueueSyncRequest(userId).catch(() => {})
  }
}

function loadCurrentUser(): User | null {
  try {
    const raw = localStorage.getItem("app_current_user")
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

type ProfilResult = { user: User } | { error: string; blocked: boolean }

/** Lit le profil serveur : propriétaire des données, rôle, licence. */
async function buildUser(authId: string, username: string): Promise<ProfilResult> {
  if (!supabase) return { error: "Service non configuré", blocked: false }
  try {
    const { data, error } = await supabase.rpc("mon_profil")
    if (error || !data) return { error: "Impossible de lire le profil. Réessayez.", blocked: false }
    const p = data as { owner_id: string; role: Role; actif: boolean; expire_le: string | null; is_admin: boolean }
    if (!p.actif) {
      return { error: "Votre abonnement est expiré ou suspendu. Contactez l'administrateur.", blocked: true }
    }
    return { user: { id: p.owner_id, username, authId, role: p.role, isAdmin: p.is_admin, expireLe: p.expire_le } }
  } catch {
    return { error: "Serveur injoignable pour le moment. Réessayez dans quelques secondes.", blocked: false }
  }
}

function saveCurrentUser(user: User | null) {
  if (user) saveToBoth("app_current_user", user)
  else removeFromBoth("app_current_user")
}

export async function initStorage() {
  if (isElectron) {
    try {
      const keys = await window.electronStorage!.keys()
      await Promise.all(keys.map(key => syncFromFileToLocal(key)))
    } catch {
      await Promise.all([
        syncFromFileToLocal("app_current_user"),
      ])
    }
  }
  checkForDataLoss()
}

// ─── Sync timer avec debounce ──────────────────────────────────────────────────

let syncTimer: ReturnType<typeof setTimeout> | null = null
function debouncedSyncToSupabase(userId: string, data: UserData) {
  if (!isSupabaseConfigured || !supabase) return
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(() => {
    if (typeof navigator !== "undefined" && navigator.onLine) {
      pushSafely(userId, data).catch(() => {})
    } else {
      enqueueSyncRequest(userId).catch(() => {})
    }
  }, 1000)
}

// Dernière version serveur déjà fusionnée (évite de retélécharger si rien n'a changé)
let lastRemoteStamp: string | null = null

// ─── Merge bidirectionnel local ↔ Supabase ────────────────────────────────────

function mergeUserData(local: UserData, remote: UserData): UserData {
  if (!local) return remote;
  if (!remote) return local;

  const merged = JSON.parse(JSON.stringify(local)) as UserData;
  merged.lastSync = Date.now();

  const allDeleted = [...(local.deletedItems || []), ...(remote.deletedItems || [])];
  const deletedMap = new Map<string, number>();
  for (const d of allDeleted) {
    const key = d.type + '_' + d.id;
    if (!deletedMap.has(key) || deletedMap.get(key)! < d.deletedAt) {
      deletedMap.set(key, d.deletedAt);
    }
  }
  merged.deletedItems = Array.from(deletedMap.entries()).map(([key, deletedAt]) => {
    const [type, idStr] = key.split('_');
    return { type, id: Number(idStr), deletedAt };
  });

  const isDeleted = (type: string, id: number, updatedAt: number) => {
    const key = type + '_' + id;
    if (deletedMap.has(key)) {
      return deletedMap.get(key)! > updatedAt;
    }
    return false;
  };

  const mergeArray = <T extends { id: number, _updatedAt?: number }>(type: string, localArr: T[] = [], remoteArr: T[] = []): T[] => {
    const map = new Map();
    for (const item of remoteArr) {
      if (!isDeleted(type, item.id, item._updatedAt || 0)) {
        map.set(item.id, item);
      }
    }
    for (const item of localArr) {
      const existing = map.get(item.id);
      if (!existing || (item._updatedAt || 0) > (existing._updatedAt || 0)) {
        if (!isDeleted(type, item.id, item._updatedAt || 0)) {
          map.set(item.id, item);
        }
      }
    }
    return Array.from(map.values());
  };

  merged.products = mergeArray('products', local.products, remote.products);
  merged.customers = mergeArray('customers', local.customers, remote.customers);
  merged.suppliers = mergeArray('suppliers', local.suppliers, remote.suppliers);
  merged.employees = mergeArray('employees', local.employees, remote.employees);
  merged.sales = mergeArray('sales', local.sales, remote.sales);
  merged.inventory = mergeArray('inventory', local.inventory, remote.inventory);
  merged.categories = mergeArray('categories', local.categories, remote.categories);
  merged.expenses = mergeArray('expenses', local.expenses, remote.expenses);
  merged.coupons = mergeArray('coupons', local.coupons, remote.coupons);
  merged.jobs = mergeArray('jobs', local.jobs || [], remote.jobs || []);
  merged.notifications = mergeArray('notifications', local.notifications, remote.notifications);
  merged.menuItems = mergeArray('menuItems', local.menuItems, remote.menuItems);
  merged.tables = mergeArray('tables', local.tables, remote.tables);
  merged.ecomChannels = mergeArray('ecomChannels', local.ecomChannels, remote.ecomChannels);
  merged.reorderRules = mergeArray('reorderRules', local.reorderRules, remote.reorderRules);
  merged.warehouses = mergeArray('warehouses', local.warehouses, remote.warehouses);
  merged.shipments = mergeArray('shipments', local.shipments, remote.shipments);
  merged.serialBatches = mergeArray('serialBatches', local.serialBatches, remote.serialBatches);
  merged.boms = mergeArray('boms', local.boms, remote.boms);
  merged.pharmaStock = mergeArray('pharmaStock', local.pharmaStock, remote.pharmaStock);
  merged.pharmaVentes = mergeArray('pharmaVentes', local.pharmaVentes, remote.pharmaVentes);

  if ((remote.settings?._updatedAt || 0) > (local.settings?._updatedAt || 0)) {
    merged.settings = remote.settings;
  }

  return merged;
}

/** Vrai si la version fusionnée contient du neuf par rapport au serveur (à lui renvoyer). */
function differsFromRemote(merged: UserData, remote: UserData): boolean {
  const m = merged as unknown as Record<string, unknown>
  const r = remote as unknown as Record<string, unknown>
  const newest = (a: unknown[]) => a.reduce<number>((mx, x) => Math.max(mx, (x as { _updatedAt?: number })._updatedAt || 0), 0)
  for (const k of Object.keys(m)) {
    const a = m[k]
    if (!Array.isArray(a)) continue
    const b = Array.isArray(r[k]) ? (r[k] as unknown[]) : []
    if (a.length !== b.length || newest(a) !== newest(b)) return true
  }
  return false
}

const sameStamp = (a: string | null | undefined, b: string | null) => !!a && !!b && new Date(a).getTime() === new Date(b).getTime()

let pushChain: Promise<unknown> = Promise.resolve()

/**
 * Envoi SANS écrasement : l'ancien envoi remplaçait tout le fichier serveur par les données locales,
 * donc un appareil pas encore à jour (ex. téléphone vide) effaçait les produits créés sur l'autre.
 * Maintenant : si le serveur a changé depuis notre dernière fusion, on fusionne d'abord, puis on envoie.
 */
function pushSafely(userId: string, data: UserData): Promise<void> {
  const run = async () => {
    if (!isSupabaseConfigured || !supabase) return
    const stamp = await fetchRemoteStamp(userId)
    if (stamp === undefined) throw new Error("serveur injoignable : rien n'est envoyé")
    let toPush = data
    if (stamp !== null && !sameStamp(stamp, lastRemoteStamp)) {
      const remote = await fetchUserData(userId)
      if (!remote) throw new Error("lecture du serveur impossible : rien n'est envoyé")
      toPush = mergeUserData(data, remote)
      await localdbSave(userId, toPush)
      useData.setState({ ...toPush })
    }
    const sent = new Date().toISOString()
    if (await saveUserDataToSupabase(userId, toPush, sent)) lastRemoteStamp = sent
  }
  pushChain = pushChain.then(run, run)
  return pushChain as Promise<void>
}

// ─── Listener online/offline ───────────────────────────────────────────────────

if (typeof window !== 'undefined') {
  let syncing = false
  const syncNow = async () => {
    const { user } = useAuth.getState();
    if (!user || syncing || !isSupabaseConfigured || !navigator.onLine) return;
    syncing = true;
    try {
      // Vider la queue hors-ligne (envoi des changements faits sans connexion)
      const pending = await drainSyncQueue();
      // Ne retélécharger que si l'autre appareil a modifié quelque chose
      const stamp = await fetchRemoteStamp(user.id);
      if (stamp && stamp === lastRemoteStamp && pending.length === 0) return;
      await useData.getState().loadUserData(user.id);
    } finally {
      syncing = false;
    }
  };

  // Retour sur l'application (changement d'onglet, réveil du téléphone) → sync immédiate
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') setTimeout(syncNow, 300);
  });
  window.addEventListener('focus', () => setTimeout(syncNow, 300));

  // Quand on revient en ligne → sync immédiate
  window.addEventListener('online', () => {
    setTimeout(syncNow, 1500);
  });

  // Sync périodique toutes les 15 secondes (seulement si en ligne)
  setInterval(() => {
    if (navigator.onLine) syncNow();
  }, 15000);
}

// ─── Auth Store ────────────────────────────────────────────────────────────────

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  loading: true,
  login: async (rawUsername: string, password: string) => {
    // Connexion uniquement : les comptes sont créés à l'avance dans Supabase Auth
    // (aucune inscription depuis l'application, aucun mot de passe stocké en local).
    const username = rawUsername.trim().toLowerCase()
    if (!isSupabaseConfigured || !supabase) {
      return "Service non configuré : variables NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY manquantes."
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return "Pas de connexion Internet. Connectez-vous à Internet pour vous identifier."
    }
    const email = `${username}@inventra.app`
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        if (/invalid login credentials/i.test(error.message)) return "Nom d'utilisateur ou mot de passe incorrect"
        return error.message || "Identifiants incorrects"
      }
      const { data: sessionData } = await supabase.auth.getSession()
      const authUser = sessionData.session?.user
      if (!authUser) return "Connexion impossible, réessayez."
      const built = await buildUser(authUser.id, username)
      if ("error" in built) {
        await supabase.auth.signOut()
        return built.error
      }
      set({ user: built.user })
      saveCurrentUser(built.user)
      startTokenRefresh()
      return true
    } catch {
      return "Serveur injoignable pour le moment. Réessayez dans quelques secondes."
    }
  },
  logout: () => {
    if (isSupabaseConfigured && supabase) {
      supabase.auth.signOut().catch(() => {})
    }
    set({ user: null })
    saveCurrentUser(null)
  },
  deleteAccount: async () => {
    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.rpc("delete_my_account")
        if (error) return false
      } catch {
        return false
      }
    }
    const { user } = get()
    if (user && (!user.role || user.role === "proprietaire")) await localdbDelete(user.id)
    removeFromBoth("app_current_user")
    set({ user: null, loading: false })
    return true
  },
  restoreSession: async () => {
    if (isSupabaseConfigured && supabase && typeof navigator !== "undefined" && navigator.onLine) {
      try {
        const { data: sessionData } = await supabase.auth.getSession()
        if (sessionData.session?.user) {
          const authUser = sessionData.session.user
          const username = authUser.email?.replace("@inventra.app", "") || "user"
          const built = await buildUser(authUser.id, username)
          if ("user" in built) {
            set({ user: built.user, loading: false })
            saveCurrentUser(built.user)
            startTokenRefresh()
            return
          }
          if (built.blocked) {
            // Licence expirée ou suspendue : on coupe la session
            await supabase.auth.signOut()
            saveCurrentUser(null)
            set({ user: null, loading: false })
            return
          }
          // Erreur réseau : on retombe sur le dernier profil connu ci-dessous
        }
      } catch {}
    }
    const stored = loadCurrentUser()
    if (stored) {
      set({ user: stored, loading: false })
    } else {
      set({ loading: false })
    }
  },
}))

/** Mutation sync : lit IndexedDB, applique la mutation, sauvegarde partout */
// Les écritures sont mises en file d'attente : chaque modification repart des données
// déjà enregistrées par la précédente. Sans cela, plusieurs modifications lancées en même temps
// lisent la même copie, et la dernière écriture efface les autres.
let writeQueue: Promise<void> = Promise.resolve()

function withSync(userId: string, mutate: (data: UserData) => void): Promise<void> {
  const run = async () => {
    const rawData = await loadUserDataFromStorage(userId) || JSON.parse(JSON.stringify(EMPTY_DATA))
    const data = { ...JSON.parse(JSON.stringify(EMPTY_DATA)), ...rawData }
    mutate(data)
    await saveUserDataToStorage(userId, data)
  }
  const next = writeQueue.then(run, run)
  writeQueue = next.catch(() => {})
  return next
}

// ─── Data Store ────────────────────────────────────────────────────────────────

export const useData = create<DataState>((set, get) => ({
  products: [], customers: [], suppliers: [], employees: [], sales: [],
  inventory: [], categories: [], expenses: [], coupons: [], notifications: [], jobs: [],
  settings: { ...DEFAULT_SETTINGS },
  menuItems: [], tables: [],
  ecomChannels: [], reorderRules: [],
  warehouses: [], shipments: [],
  serialBatches: [], boms: [],
  pharmaStock: [], pharmaVentes: [],

  loadUserData: async (userId: string) => {
    // 1. Charger depuis IndexedDB (local, instantané)
    const localData = await loadUserDataFromStorage(userId);
    
    // Afficher les données locales immédiatement
    if (localData) {
      const initialized = { ...JSON.parse(JSON.stringify(EMPTY_DATA)), ...localData };
      set({ ...initialized });
    }

    // 2. Si en ligne, récupérer depuis Supabase et merger
    if (isSupabaseConfigured && supabase && typeof navigator !== "undefined" && navigator.onLine) {
      const stamp = await fetchRemoteStamp(userId);
      const remoteData = await fetchUserData(userId);
      if (remoteData) {
        // Relire le stockage local APRÈS le téléchargement : une modification faite pendant l'attente ne doit pas être écrasée.
        const freshLocal = (await loadUserDataFromStorage(userId)) ?? localData;
        lastRemoteStamp = stamp ?? null;
        const merged = freshLocal
          ? mergeUserData(freshLocal, remoteData)
          : { ...JSON.parse(JSON.stringify(EMPTY_DATA)), ...remoteData };

        const initialized = { ...JSON.parse(JSON.stringify(EMPTY_DATA)), ...merged };
        await localdbSave(userId, initialized);
        set({ ...initialized });
        
        // Pousser le merge vers Supabase si les données locales étaient plus récentes
        if (freshLocal && ((freshLocal.lastSync || 0) > (remoteData.lastSync || 0) || differsFromRemote(initialized as UserData, remoteData))) {
          pushSafely(userId, initialized).catch(() => {});
        }
        return;
      }
    }

    // 3. Si pas de données locales → données vides
    if (!localData) {
      const empty = JSON.parse(JSON.stringify(EMPTY_DATA));
      await localdbSave(userId, empty);
      set({ ...empty });
    }
  },

  addProduct: (p: Product) => {
    p._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.products.push(p)
      data.nextProductId = p.id + 1
    })
    set((s) => ({ products: [...s.products, p] }))
  },
  updateProduct: (p: Product) => {
    p._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.products = data.products.map((x) => (x.id === p.id ? p : x))
    })
    set((s) => ({ products: s.products.map((x) => (x.id === p.id ? p : x)) }))
  },
  deleteProduct: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'products', id, deletedAt: Date.now() });
      data.products = data.products.filter((x) => x.id !== id)
    })
    set((s) => ({ products: s.products.filter((x) => x.id !== id) }))
  },

  addCustomer: (c: Customer) => {
    c._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.customers.push(c) })
    set((s) => ({ customers: [...s.customers, c] }))
  },
  updateCustomer: (c: Customer) => {
    c._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.customers = data.customers.map((x) => (x.id === c.id ? c : x))
    })
    set((s) => ({ customers: s.customers.map((x) => (x.id === c.id ? c : x)) }))
  },
  deleteCustomer: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'customers', id, deletedAt: Date.now() });
      data.customers = data.customers.filter((x) => x.id !== id)
    })
    set((s) => ({ customers: s.customers.filter((x) => x.id !== id) }))
  },

  addSupplier: (s: Supplier) => {
    s._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.suppliers.push(s) })
    set((s_) => ({ suppliers: [...s_.suppliers, s] }))
  },
  updateSupplier: (s: Supplier) => {
    s._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.suppliers = data.suppliers.map((x) => (x.id === s.id ? s : x))
    })
    set((s_) => ({ suppliers: s_.suppliers.map((x) => (x.id === s.id ? s : x)) }))
  },
  deleteSupplier: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'suppliers', id, deletedAt: Date.now() });
      data.suppliers = data.suppliers.filter((x) => x.id !== id)
    })
    set((s) => ({ suppliers: s.suppliers.filter((x) => x.id !== id) }))
  },

  addEmployee: (e: Employee) => {
    e._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.employees.push(e) })
    set((s_) => ({ employees: [...s_.employees, e] }))
  },
  updateEmployee: (e: Employee) => {
    e._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.employees = data.employees.map((x) => (x.id === e.id ? e : x))
    })
    set((s_) => ({ employees: s_.employees.map((x) => (x.id === e.id ? e : x)) }))
  },
  deleteEmployee: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'employees', id, deletedAt: Date.now() });
      data.employees = data.employees.filter((x) => x.id !== id)
    })
    set((s) => ({ employees: s.employees.filter((x) => x.id !== id) }))
  },

  addSale: (s: Sale) => {
    s._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.sales.push(s)
      if (s.couponId) {
        data.coupons = data.coupons.map((c) =>
          c.id === s.couponId ? { ...c, usedCount: c.usedCount + 1 } : c
        )
      }
    })
    set((s_) => ({ sales: [...s_.sales, s] }))
  },

  addExpense: (e: Expense) => {
    e._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.expenses.push(e) })
    set((s_) => ({ expenses: [...s_.expenses, e] }))
  },
  deleteExpense: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'expenses', id, deletedAt: Date.now() });
      data.expenses = data.expenses.filter((x) => x.id !== id)
    })
    set((s) => ({ expenses: s.expenses.filter((x) => x.id !== id) }))
  },

  addCoupon: (c: Coupon) => {
    c._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.coupons.push(c) })
    set((s_) => ({ coupons: [...s_.coupons, c] }))
  },
  updateCoupon: (c: Coupon) => {
    c._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.coupons = data.coupons.map((x) => (x.id === c.id ? c : x))
    })
    set((s_) => ({ coupons: s_.coupons.map((x) => (x.id === c.id ? c : x)) }))
  },
  addJob: (j: Job) => {
    j._updatedAt = Date.now()
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.jobs = [...(data.jobs || []), j] })
    set((s_) => ({ jobs: [...s_.jobs, j] }))
  },
  updateJob: (j: Job) => {
    j._updatedAt = Date.now()
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.jobs = (data.jobs || []).map((x) => (x.id === j.id ? j : x)) })
    set((s_) => ({ jobs: s_.jobs.map((x) => (x.id === j.id ? j : x)) }))
  },
  deleteJob: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || []
      data.deletedItems.push({ type: 'jobs', id, deletedAt: Date.now() })
      data.jobs = (data.jobs || []).filter((x) => x.id !== id)
    })
    set((s) => ({ jobs: s.jobs.filter((x) => x.id !== id) }))
  },
  deleteCoupon: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'coupons', id, deletedAt: Date.now() });
      data.coupons = data.coupons.filter((x) => x.id !== id)
    })
    set((s) => ({ coupons: s.coupons.filter((x) => x.id !== id) }))
  },

  addCategory: (c: Category) => {
    c._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.categories.push(c) })
    set((s_) => ({ categories: [...s_.categories, c] }))
  },
  updateCategory: (c: Category) => {
    c._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.categories = data.categories.map((x) => (x.id === c.id ? c : x))
    })
    set((s_) => ({ categories: s_.categories.map((x) => (x.id === c.id ? c : x)) }))
  },
  deleteCategory: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'categories', id, deletedAt: Date.now() });
      data.categories = data.categories.filter((x) => x.id !== id)
    })
    set((s) => ({ categories: s.categories.filter((x) => x.id !== id) }))
  },

  addNotification: (n: Notification) => {
    n._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.notifications.unshift(n) })
    set((s_) => ({ notifications: [n, ...s_.notifications] }))
  },
  markNotificationRead: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.notifications = data.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      )
    })
    set((s_) => ({
      notifications: s_.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }))
  },
  clearNotifications: () => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.notifications = [] })
    set({ notifications: [] })
  },

  addInventoryMovement: (m: InventoryMovement) => {
    m._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.inventory.push(m) })
    set((s_) => ({ inventory: [...s_.inventory, m] }))
  },

  updateProductStock: (productId: number, quantity: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.products = data.products.map((p) =>
        p.id === productId ? { ...p, stock: p.stock + quantity } : p
      )
    })
    set((s) => ({
      products: s.products.map((p) =>
        p.id === productId ? { ...p, stock: p.stock + quantity } : p
      ),
    }))
  },

  updateSettings: (s: StoreSettings) => {
    s._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.settings = s })
    set({ settings: s })
  },

  generateSku: (category: string) => {
    const prefix = category.slice(0, 3).toUpperCase()
    const num = String(Date.now()).slice(-6)
    return `${prefix}-${num}`
  },

  generateBarcode: () => {
    const nums = Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join("")
    return nums
  },

  getNextProductId: () => {
    return Date.now() + Math.floor(Math.random() * 10000);
  },

  addMenuItem: (m: MenuItem) => {
    m._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.menuItems.push(m) })
    set((s) => ({ menuItems: [...s.menuItems, m] }))
  },
  updateMenuItem: (m: MenuItem) => {
    m._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.menuItems = data.menuItems.map((x) => (x.id === m.id ? m : x))
    })
    set((s) => ({ menuItems: s.menuItems.map((x) => (x.id === m.id ? m : x)) }))
  },
  deleteMenuItem: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'menuItems', id, deletedAt: Date.now() });
      data.menuItems = data.menuItems.filter((x) => x.id !== id)
    })
    set((s) => ({ menuItems: s.menuItems.filter((x) => x.id !== id) }))
  },

  addTable: (t: Table) => {
    t._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.tables.push(t) })
    set((s) => ({ tables: [...s.tables, t] }))
  },
  updateTable: (t: Table) => {
    t._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.tables = data.tables.map((x) => (x.id === t.id ? t : x))
    })
    set((s) => ({ tables: s.tables.map((x) => (x.id === t.id ? t : x)) }))
  },
  deleteTable: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'tables', id, deletedAt: Date.now() });
      data.tables = data.tables.filter((x) => x.id !== id)
    })
    set((s) => ({ tables: s.tables.filter((x) => x.id !== id) }))
  },

  addEcomChannel: (c: EcomChannel) => {
    c._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.ecomChannels.push(c) })
    set((s) => ({ ecomChannels: [...s.ecomChannels, c] }))
  },
  updateEcomChannel: (c: EcomChannel) => {
    c._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.ecomChannels = data.ecomChannels.map((x) => (x.id === c.id ? c : x))
    })
    set((s) => ({ ecomChannels: s.ecomChannels.map((x) => (x.id === c.id ? c : x)) }))
  },
  deleteEcomChannel: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'ecomChannels', id, deletedAt: Date.now() });
      data.ecomChannels = data.ecomChannels.filter((x) => x.id !== id)
    })
    set((s) => ({ ecomChannels: s.ecomChannels.filter((x) => x.id !== id) }))
  },

  addReorderRule: (r: ReorderRule) => {
    r._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.reorderRules.push(r) })
    set((s) => ({ reorderRules: [...s.reorderRules, r] }))
  },
  updateReorderRule: (r: ReorderRule) => {
    r._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.reorderRules = data.reorderRules.map((x) => (x.id === r.id ? r : x))
    })
    set((s) => ({ reorderRules: s.reorderRules.map((x) => (x.id === r.id ? r : x)) }))
  },
  deleteReorderRule: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'reorderRules', id, deletedAt: Date.now() });
      data.reorderRules = data.reorderRules.filter((x) => x.id !== id)
    })
    set((s) => ({ reorderRules: s.reorderRules.filter((x) => x.id !== id) }))
  },

  addWarehouse: (w: Warehouse) => {
    w._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.warehouses.push(w) })
    set((s) => ({ warehouses: [...s.warehouses, w] }))
  },
  updateWarehouse: (w: Warehouse) => {
    w._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.warehouses = data.warehouses.map((x) => (x.id === w.id ? w : x))
    })
    set((s) => ({ warehouses: s.warehouses.map((x) => (x.id === w.id ? w : x)) }))
  },
  deleteWarehouse: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'warehouses', id, deletedAt: Date.now() });
      data.warehouses = data.warehouses.filter((x) => x.id !== id)
    })
    set((s) => ({ warehouses: s.warehouses.filter((x) => x.id !== id) }))
  },

  addShipment: (s: Shipment) => {
    s._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.shipments.push(s) })
    set((s_) => ({ shipments: [...s_.shipments, s] }))
  },
  updateShipment: (s: Shipment) => {
    s._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.shipments = data.shipments.map((x) => (x.id === s.id ? s : x))
    })
    set((s_) => ({ shipments: s_.shipments.map((x) => (x.id === s.id ? s : x)) }))
  },
  deleteShipment: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'shipments', id, deletedAt: Date.now() });
      data.shipments = data.shipments.filter((x) => x.id !== id)
    })
    set((s) => ({ shipments: s.shipments.filter((x) => x.id !== id) }))
  },

  addSerialBatch: (s: SerialBatch) => {
    s._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.serialBatches.push(s) })
    set((s_) => ({ serialBatches: [...s_.serialBatches, s] }))
  },
  updateSerialBatch: (s: SerialBatch) => {
    s._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.serialBatches = data.serialBatches.map((x) => (x.id === s.id ? s : x))
    })
    set((s_) => ({ serialBatches: s_.serialBatches.map((x) => (x.id === s.id ? s : x)) }))
  },
  deleteSerialBatch: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'serialBatches', id, deletedAt: Date.now() });
      data.serialBatches = data.serialBatches.filter((x) => x.id !== id)
    })
    set((s) => ({ serialBatches: s.serialBatches.filter((x) => x.id !== id) }))
  },

  addBOM: (b: BOM) => {
    b._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.boms.push(b) })
    set((s_) => ({ boms: [...s_.boms, b] }))
  },
  updateBOM: (b: BOM) => {
    b._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.boms = data.boms.map((x) => (x.id === b.id ? b : x))
    })
    set((s_) => ({ boms: s_.boms.map((x) => (x.id === b.id ? b : x)) }))
  },
  deleteBOM: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'boms', id, deletedAt: Date.now() });
      data.boms = data.boms.filter((x) => x.id !== id)
    })
    set((s) => ({ boms: s.boms.filter((x) => x.id !== id) }))
  },

  addPharmaStock: (p: PharmaStock) => {
    p._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.pharmaStock.push(p) })
    set((s) => ({ pharmaStock: [...s.pharmaStock, p] }))
  },
  updatePharmaStock: (p: PharmaStock) => {
    p._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.pharmaStock = data.pharmaStock.map((x) => (x.id === p.id ? p : x))
    })
    set((s) => ({ pharmaStock: s.pharmaStock.map((x) => (x.id === p.id ? p : x)) }))
  },
  deletePharmaStock: (id: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.deletedItems = data.deletedItems || [];
      data.deletedItems.push({ type: 'pharmaStock', id, deletedAt: Date.now() });
      data.pharmaStock = data.pharmaStock.filter((x) => x.id !== id)
    })
    set((s) => ({ pharmaStock: s.pharmaStock.filter((x) => x.id !== id) }))
  },
  updatePharmaStockQuantite: (stockId: number, quantite: number) => {
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => {
      data.pharmaStock = data.pharmaStock.map((p) =>
        p.id === stockId ? { ...p, quantite: p.quantite + quantite } : p
      )
    })
    set((s) => ({
      pharmaStock: s.pharmaStock.map((p) =>
        p.id === stockId ? { ...p, quantite: p.quantite + quantite } : p
      )
    }))
  },

  addPharmaVente: (v: PharmaVente) => {
    v._updatedAt = Date.now();
    const { user } = useAuth.getState()
    if (!user) return
    withSync(user.id, (data) => { data.pharmaVentes.push(v) })
    set((s) => ({ pharmaVentes: [...s.pharmaVentes, v] }))
  },
}))

/** Vrai quand les données du compte sont chargées (local + serveur) : évite d'agir sur l'état vide initial. */
export const useDataReady = create<{ ready: boolean }>(() => ({ ready: false }))
{
  const original = useData.getState().loadUserData
  useData.setState({
    loadUserData: async (userId: string) => {
      useDataReady.setState({ ready: false })
      try {
        await original(userId)
      } finally {
        useDataReady.setState({ ready: true })
      }
    },
  })
}
