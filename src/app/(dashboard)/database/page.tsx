"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useAuth, useData } from "@/lib/store"
import { localdbSave } from "@/lib/localdb"
import { resetAccountData } from "@/lib/account-reset"
import {
  Package, Users, Truck, Briefcase, ShoppingCart, FileText, Tag,
  TrendingDown, Percent, Bell, Download, Upload, AlertTriangle,
  CheckCircle, UtensilsCrossed, Sofa, Globe, Warehouse, Factory,
  Activity, Server, Hash, RotateCcw
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

const ENTRIES: { key: keyof ReturnType<typeof useData.getState>; label: string; icon: LucideIcon; color: string }[] = [
  { key: "products", label: "Produits", icon: Package, color: "text-blue-500" },
  { key: "categories", label: "Catégories", icon: Tag, color: "text-purple-500" },
  { key: "customers", label: "Clients", icon: Users, color: "text-green-500" },
  { key: "suppliers", label: "Fournisseurs", icon: Truck, color: "text-orange-500" },
  { key: "employees", label: "Employés", icon: Briefcase, color: "text-cyan-500" },
  { key: "sales", label: "Ventes", icon: ShoppingCart, color: "text-emerald-500" },
  { key: "inventory", label: "Mouvements Stock", icon: FileText, color: "text-amber-500" },
  { key: "expenses", label: "Dépenses", icon: TrendingDown, color: "text-red-500" },
  { key: "coupons", label: "Coupons", icon: Percent, color: "text-pink-500" },
  { key: "notifications", label: "Notifications", icon: Bell, color: "text-yellow-500" },
  { key: "menuItems", label: "Menu / Carte", icon: UtensilsCrossed, color: "text-rose-500" },
  { key: "tables", label: "Tables", icon: Sofa, color: "text-violet-500" },
  { key: "ecomChannels", label: "Canaux vente", icon: Globe, color: "text-sky-500" },
  { key: "reorderRules", label: "Règles réappro.", icon: Activity, color: "text-teal-500" },
  { key: "warehouses", label: "Entrepôts", icon: Warehouse, color: "text-stone-500" },
  { key: "shipments", label: "Expéditions", icon: Factory, color: "text-neutral-500" },
  { key: "serialBatches", label: "N° Série / Lots", icon: Hash, color: "text-indigo-500" },
  { key: "boms", label: "Nomenclatures", icon: Server, color: "text-lime-500" },
]

export default function DatabasePage() {
  const { user } = useAuth()
  const data = useData()
  const [importStatus, setImportStatus] = useState<"idle" | "success" | "error">("idle")
  const [importMsg, setImportMsg] = useState("")
  const [expandedSection, setExpandedSection] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetText, setResetText] = useState("")
  const [resetBusy, setResetBusy] = useState(false)
  const [resetMsg, setResetMsg] = useState("")

  const count = (key: string) => {
    const v = (data as unknown as Record<string, unknown>)[key]
    return Array.isArray(v) ? v.length : 0
  }

  const exportAll = () => {
    const exportData: Record<string, unknown> = {
      users: JSON.parse(localStorage.getItem("app_users") || "[]"),
      passwords: JSON.parse(localStorage.getItem("app_passwords") || "{}"),
      currentUser: JSON.parse(localStorage.getItem("app_current_user") || "null"),
    }
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith("app_data_")) {
        try { exportData[k] = JSON.parse(localStorage.getItem(k) || "{}") } catch {}
      }
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `inventra-sauvegarde-${new Date().toISOString().split("T")[0]}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importBackup = () => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".json"
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        try {
          const d = JSON.parse(reader.result as string)
          if (!confirm("Importer cette sauvegarde va REMPLACER toutes les données actuelles. Continuer ?")) return
          if (d.users) localStorage.setItem("app_users", JSON.stringify(d.users))
          if (d.passwords) localStorage.setItem("app_passwords", JSON.stringify(d.passwords))
          if (d.currentUser) localStorage.setItem("app_current_user", JSON.stringify(d.currentUser))
          Object.keys(d).forEach((k) => {
            if (k.startsWith("app_data_")) localStorage.setItem(k, JSON.stringify(d[k]))
          })
          const mine = d[`app_data_${user?.id}`] ?? Object.keys(d).filter((k) => k.startsWith("app_data_")).map((k) => d[k])[0]
          if (user?.id && mine) void localdbSave(user.id, mine)
          setImportStatus("success")
          setImportMsg("Données importées avec succès ! Rechargement...")
          setTimeout(() => window.location.href = "/", 1500)
        } catch {
          setImportStatus("error")
          setImportMsg("Fichier de sauvegarde invalide.")
          setTimeout(() => { setImportStatus("idle"); setImportMsg("") }, 3000)
        }
      }
      reader.readAsText(file)
    }
    input.click()
  }

  const doReset = async () => {
    if (!user || resetText !== "REINITIALISER") return
    setResetBusy(true); setResetMsg("")
    try {
      await resetAccountData(user.id)
      setResetOpen(false); setResetText("")
      setResetMsg("Compte réinitialisé : toutes les données de ce compte ont été effacées, sur cet appareil et sur le serveur.")
    } catch (e) {
      setResetMsg(e instanceof Error ? e.message : "Erreur pendant la réinitialisation.")
    }
    setResetBusy(false)
  }

  const totalItems = ENTRIES.reduce((sum, e) => sum + count(e.key), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Base de Données</h2>
          <p className="text-muted-foreground mt-1">
            {totalItems} entrées au total &middot; {user?.username || "utilisateur"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={importBackup} className="gap-2">
            <Upload size={16} /> Importer
          </Button>
          <Button onClick={exportAll} className="gap-2">
            <Download size={16} /> Exporter tout
          </Button>
        </div>
      </div>

      {importStatus === "success" && (
        <Card className="border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-900/10">
          <CardContent className="flex items-center gap-3 p-4">
            <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
            <p className="text-sm font-medium text-green-700 dark:text-green-300">{importMsg}</p>
          </CardContent>
        </Card>
      )}
      {importStatus === "error" && (
        <Card className="border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-900/10">
          <CardContent className="flex items-center gap-3 p-4">
            <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0" />
            <p className="text-sm text-red-600 dark:text-red-400">{importMsg}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {ENTRIES.map((entry) => {
          const c = count(entry.key)
          return (
            <Card key={entry.key} className="bg-card/50 cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => setExpandedSection(expandedSection === entry.key ? null : entry.key)}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`h-10 w-10 rounded-lg bg-primary/5 flex items-center justify-center ${entry.color}`}>
                  <entry.icon size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground truncate">{entry.label}</p>
                  <p className="text-xl font-bold">{c}</p>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {ENTRIES.map((entry) => {
        const items = (data as unknown as Record<string, unknown>)[entry.key]
        const isArray = Array.isArray(items)
        const isExpanded = expandedSection === entry.key
        if (!isArray) return null
        return (
          <div key={entry.key} className={`transition-all duration-200 ${isExpanded ? "block" : "hidden"}`}>
            <Card className="bg-card/50">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <entry.icon size={18} className={entry.color} />
                    {entry.label} <span className="text-muted-foreground font-normal">({items.length})</span>
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-0 max-h-[400px] overflow-auto">
                {items.length === 0 ? (
                  <p className="text-sm text-muted-foreground p-4">Aucune donnée.</p>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted/50 text-muted-foreground sticky top-0">
                      <tr>
                        {Object.keys(items[0]).slice(0, 6).map((field) => (
                          <th key={field} className="px-4 py-2 font-medium truncate max-w-[150px]">{field}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {(items as Record<string, unknown>[]).slice(0, 50).map((item, idx) => (
                        <tr key={String(item.id ?? idx)} className="hover:bg-muted/30">
                          {Object.keys(items[0]).slice(0, 6).map((field) => (
                            <td key={field} className="px-4 py-2 truncate max-w-[150px]">
                              {typeof item[field] === "object" && item[field] !== null
                                ? JSON.stringify(item[field]).slice(0, 40) + "..."
                                : String(item[field] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                      {items.length > 50 && (
                        <tr><td colSpan={6} className="px-4 py-2 text-center text-muted-foreground">
                          ... et {items.length - 50} de plus
                        </td></tr>
                      )}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </div>
        )
      })}

      <Card className="bg-card/50 border-primary/20">
        <CardContent className="p-6 flex items-center justify-between flex-wrap gap-4">
          <div>
            <h3 className="font-semibold">Sauvegarde complète</h3>
            <p className="text-sm text-muted-foreground">Toutes les données du compte ({totalItems} entrées) + utilisateurs</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={importBackup} className="gap-2">
              <Upload size={16} /> Importer un backup
            </Button>
            <Button onClick={exportAll} className="gap-2">
              <Download size={16} /> Exporter
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card className="border-red-500/50">
        <CardHeader><CardTitle className="text-base text-red-600">Réinitialiser ce compte</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            Efface toutes les données de ce compte (produits, ventes, clients, etc.), sur cet appareil et sur le serveur.
            Le compte et les paramètres de la boutique restent. Cette action est définitive : exportez d&apos;abord une sauvegarde.
            Connexion Internet nécessaire.
          </p>
          {resetMsg && <p className="text-sm">{resetMsg}</p>}
          {!resetOpen ? (
            <Button variant="destructive" className="gap-2" disabled={resetBusy} onClick={() => setResetOpen(true)}><RotateCcw size={16} /> Réinitialiser…</Button>
          ) : (
            <div className="space-y-2">
              <p>Pour confirmer, tapez <b>REINITIALISER</b> :</p>
              <input className="h-9 w-full max-w-xs rounded-md border bg-background px-3 text-sm" value={resetText} onChange={(e) => setResetText(e.target.value)} placeholder="REINITIALISER" />
              <div className="flex gap-2 flex-wrap">
                <Button variant="destructive" disabled={resetBusy || resetText !== "REINITIALISER"} onClick={doReset}>Effacer toutes les données</Button>
                <Button variant="outline" disabled={resetBusy} onClick={() => { setResetOpen(false); setResetText("") }}>Annuler</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
