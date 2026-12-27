"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import {
  Package, LayoutDashboard, Users, ShoppingCart, Settings, Truck,
  Briefcase, FileText, LogOut, Tag, Percent, Bell,
  TrendingDown, Sparkles, UtensilsCrossed, Sofa, Globe, Warehouse,
  Factory, Barcode, BarChart3, Pill, Activity, Receipt, Menu, Database,
  Languages, ShieldCheck, UserPlus, HardDrive, Printer, Wallet, CalendarClock, ClipboardCheck, LifeBuoy, Wrench, CalendarRange
} from "lucide-react"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { useAuth, useData, initStorage, hasModule, useDataReady, featureOn } from "@/lib/store"
import { SyncStatusIndicator } from "@/components/sync-status"
import { PharmaAlertsBanner } from "@/components/pharma-alerts"
import { QuotaWatcher } from "@/components/quota-watcher"
import { useT, useLang, useInitLang } from "@/lib/i18n"

// Pages interdites selon le rôle (la restriction porte sur l'interface ; les données du compte sont partagées par l'équipe)
const BLOCKED: Record<string, string[]> = {
  vendeur: ["/settings", "/database", "/equipe", "/admin", "/employees", "/expenses", "/analytics", "/suppliers"],
  gerant: ["/settings", "/database", "/equipe", "/admin"],
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  useInitLang()
  const t = useT()
  const { lang, setLang } = useLang()
  const { user, logout, restoreSession, loading } = useAuth()
  const data = useData()
  const { products, notifications, loadUserData, markNotificationRead, clearNotifications, settings } = data
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)

  const [storageReady, setStorageReady] = useState(false)

  useEffect(() => {
    initStorage().then(() => {
      setStorageReady(true)
      restoreSession()
    })
  }, [restoreSession])

  const dataReady = useDataReady((s) => s.ready)
  useEffect(() => {
    // Première connexion de chaque compte propriétaire : page de bienvenue (une seule fois, le réglage est ensuite enregistré)
    if (!storageReady || loading || !user || !dataReady) return
    if ((user.role ?? "proprietaire") !== "proprietaire") return
    if (data.settings && data.settings.welcomed !== true && pathname !== "/bienvenue") router.replace("/bienvenue")
  }, [storageReady, loading, user, dataReady, data.settings, pathname, router])

  useEffect(() => {
    if (!storageReady || loading) return
    if (!user) {
      window.location.href = "/login"
    } else {
      loadUserData(user.id)
    }
  }, [user, loading, loadUserData, storageReady])

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false)
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [])

  const role = user?.role ?? "proprietaire"
  const blockedPaths = BLOCKED[role] ?? []
  const forbidden = !!user && (
    blockedPaths.some((b) => pathname === b || pathname.startsWith(b + "/")) ||
    (pathname.startsWith("/admin") && !user.isAdmin) ||
    (pathname.startsWith("/equipe") && role !== "proprietaire")
  )
  useEffect(() => { if (forbidden) router.replace("/") }, [forbidden, router])

  if (!user || forbidden) return null

  const initials = user.username.slice(0, 2).toUpperCase()
  const unread = notifications.filter((n) => !n.read).length
  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= p.min_stock)
  const outOfStock = products.filter((p) => p.stock <= 0)



  const renderNav = () => (
    <>
        <nav className="flex-1 px-4 space-y-1 overflow-y-auto pb-4">
          <p className="px-4 pt-2 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("Vue d'ensemble")}</p>
          <NavItem href="/" icon={<LayoutDashboard size={20} />} label={t("Tableau de Bord")} active={pathname === "/"} />
          <NavItem href="/ai" icon={<Sparkles size={20} />} label={t("Assistant IA")} active={pathname === "/ai"} />
          <NavItem href="/scan" icon={<Barcode size={20} />} label={t("Scan")} active={pathname === "/scan"} />
          <NavItem href="/analytics" icon={<BarChart3 size={20} />} label={t("Analyses")} active={pathname === "/analytics"} />
          <NavItem href="/database" icon={<Database size={20} />} label={t("Base de données")} active={pathname === "/database"} />

          <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("Catalogue")}</p>
          <NavItem href="/products" icon={<Package size={20} />} label={t("Produits")} active={pathname === "/products"} badge={outOfStock.length > 0 ? outOfStock.length.toString() : undefined} />
          <NavItem href="/categories" icon={<Tag size={20} />} label={t("Catégories")} active={pathname === "/categories"} />
          <NavItem href="/inventory" icon={<FileText size={20} />} label={t("Stock")} active={pathname === "/inventory"} badge={lowStock.length > 0 ? lowStock.length.toString() : undefined} />
          {featureOn(settings, "inventaire") && <NavItem href="/inventaire" icon={<ClipboardCheck size={20} />} label={t("Inventaire")} active={pathname === "/inventaire"} />}
          {featureOn(settings, "peremption") && <NavItem href="/peremption" icon={<CalendarClock size={20} />} label={t("Péremption")} active={pathname === "/peremption"} />}
          {featureOn(settings, "etiquettes") && <NavItem href="/etiquettes" icon={<Printer size={20} />} label={t("Étiquettes")} active={pathname === "/etiquettes"} />}

          {hasModule(settings, "restaurant") && (
            <>
              <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("Restaurant")}</p>
              <NavItem href="/menu" icon={<UtensilsCrossed size={20} />} label={t("Menu / Carte")} active={pathname === "/menu"} />
              <NavItem href="/tables" icon={<Sofa size={20} />} label={t("Tables")} active={pathname === "/tables"} />
            </>
          )}

          {hasModule(settings, "ecommerce") && (
            <>
              <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("E-commerce")}</p>
              <NavItem href="/channels" icon={<Globe size={20} />} label={t("Canaux de vente")} active={pathname === "/channels"} />
            </>
          )}

          {hasModule(settings, "logistics") && (
            <>
              <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("Logistique")}</p>
              <NavItem href="/warehouses" icon={<Warehouse size={20} />} label={t("Entrepôts")} active={pathname === "/warehouses"} />
            </>
          )}

          {hasModule(settings, "industrial") && (
            <>
              <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("Industriel")}</p>
              <NavItem href="/industrial" icon={<Factory size={20} />} label={t("Production")} active={pathname === "/industrial"} />
            </>
          )}

          {hasModule(settings, "pharma") && (
            <>
              <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("Pharmacie")}</p>
              <NavItem href="/pharma" icon={<Activity size={20} />} label={t("Tableau de Bord")} active={pathname === "/pharma"} />
              <NavItem href="/pharma/stock" icon={<Pill size={20} />} label={t("Stock Médicaments")} active={pathname === "/pharma/stock"} />
              <NavItem href="/pharma/ventes" icon={<Receipt size={20} />} label={t("Historique Ventes")} active={pathname === "/pharma/ventes"} />
            </>
          )}

          <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("Ventes & Marketing")}</p>
          <NavItem href="/pos" icon={<ShoppingCart size={20} />} label={t("Point de Vente")} active={pathname === "/pos"} />
          <NavItem href="/coupons" icon={<Percent size={20} />} label={t("Coupons")} active={pathname === "/coupons"} />

          <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("Finances")}</p>
          <NavItem href="/expenses" icon={<TrendingDown size={20} />} label={t("Dépenses")} active={pathname === "/expenses"} />
          {settings.extras?.includes("interventions") && <NavItem href="/interventions" icon={<Wrench size={20} />} label={t("Devis & interventions")} active={pathname === "/interventions"} />}
          {settings.extras?.includes("location") && <NavItem href="/location" icon={<CalendarRange size={20} />} label={t("Location")} active={pathname === "/location"} />}
          {featureOn(settings, "credits") && <NavItem href="/credits" icon={<Wallet size={20} />} label={t("Crédits & dettes")} active={pathname === "/credits"} />}

          <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("CRM")}</p>
          <NavItem href="/customers" icon={<Users size={20} />} label={t("Clients")} active={pathname === "/customers"} />
          <NavItem href="/suppliers" icon={<Truck size={20} />} label={t("Fournisseurs")} active={pathname === "/suppliers"} />
          {!blockedPaths.includes("/employees") && <NavItem href="/employees" icon={<Briefcase size={20} />} label={t("Employés")} active={pathname === "/employees"} />}
          {featureOn(settings, "aide") && <NavItem href="/aide" icon={<LifeBuoy size={20} />} label={t("Aide & formation")} active={pathname === "/aide"} />}
          <NavItem href="/stockage" icon={<HardDrive size={20} />} label={t("Stockage")} active={pathname === "/stockage"} />
          {role === "proprietaire" && <NavItem href="/equipe" icon={<UserPlus size={20} />} label={t("Équipe")} active={pathname === "/equipe"} />}
          {user.isAdmin && <NavItem href="/admin" icon={<ShieldCheck size={20} />} label={t("Administration")} active={pathname === "/admin"} />}
        </nav>

        <div className="p-4 mt-auto border-t">
          {!blockedPaths.includes("/settings") && <NavItem href="/settings" icon={<Settings size={20} />} label={t("Paramètres")} active={pathname === "/settings"} />}
        </div>
    </>
  )

  return (
    <div className="flex h-screen w-full bg-muted/20">
      <aside className="w-64 flex-col hidden md:flex border-r bg-background/80 backdrop-blur-xl">
        <div className="p-6 flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <Package className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-bold text-xl tracking-tight">Inventra</span>
        </div>
        {renderNav()}
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 flex items-center justify-between px-4 sm:px-6 border-b bg-background/50 backdrop-blur-sm">
          <div className="flex items-center gap-2 sm:gap-4">
            <Sheet>
              <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" />}>
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle Menu</span>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-72 flex flex-col">
                <div className="p-6 flex items-center gap-3 border-b">
                  <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                    <Package className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <span className="font-bold text-xl tracking-tight">Inventra</span>
                </div>
                {renderNav()}
              </SheetContent>
            </Sheet>
            <h1 className="text-xs sm:text-sm font-medium text-muted-foreground hidden sm:block">
              {new Date().toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setLang(lang === "ar" ? "fr" : "ar")} title={t("Langue")}
              className="cursor-pointer h-9 px-2 rounded-lg flex items-center gap-1 text-xs text-muted-foreground hover:bg-muted transition-colors">
              <Languages size={16} />{lang === "ar" ? "FR" : "عربي"}
            </button>
            {/* Sync Status */}
            <SyncStatusIndicator />
            {/* Scan rapide */}
            <Link href="/scan" className="h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors" title="Scan code-barres">
              <Barcode size={18} />
            </Link>
            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button type="button" onClick={() => setNotifOpen(!notifOpen)} className="cursor-pointer relative h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors">
                <Bell size={18} />
                {unread > 0 && <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">{unread}</span>}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border bg-popover shadow-xl z-50">
                  <div className="flex items-center justify-between p-3 border-b">
                    <span className="text-sm font-medium">Notifications</span>
                    <button type="button" onClick={clearNotifications} className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Tout effacer</button>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-sm text-muted-foreground">Aucune notification</div>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <button key={n.id} type="button" onClick={() => markNotificationRead(n.id)}
                          className={`cursor-pointer w-full text-left p-3 border-b last:border-0 hover:bg-muted/30 transition-colors ${!n.read ? "bg-primary/5" : ""}`}>
                          <p className="text-sm">{n.message}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{new Date(n.date).toLocaleDateString("fr-FR")}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="text-sm text-muted-foreground hidden sm:block">{user.username}</span>
            <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-sm font-medium">{initials}</div>
            <button onClick={() => { logout(); window.location.href = "/login" }}
              className="cursor-pointer h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" title="Déconnexion">
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <QuotaWatcher />
        {hasModule(settings, "pharma") && <PharmaAlertsBanner />}
        <div className="flex-1 overflow-auto p-6">{children}</div>
      </main>
    </div>
  )
}

function NavItem({ href, icon, label, active = false, badge }: { href: string; icon: React.ReactNode; label: string; active?: boolean; badge?: string }) {
  return (
    <Link href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
      active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
    }`}>
      {icon}
      <span className="flex-1">{label}</span>
      {badge && <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-destructive/10 text-destructive">{badge}</span>}
    </Link>
  )
}
