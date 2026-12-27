"use client"

import { useState, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PresetPicker } from "@/components/preset-picker"
import { applyPresets } from "@/lib/apply-preset"
import { presetIds } from "@/lib/business-presets"
import { CategoryPicker } from "@/components/category-picker"
import { useAuth, useData, StoreSettings, FEATURES, featureOn } from "@/lib/store"
import { Package, User, Camera, Globe, Mail, ExternalLink, MessageCircle, Share2, Trash2, Save, Download, Upload, UtensilsCrossed, ShoppingBag, Truck, Factory, Check, Pill } from "lucide-react"

export default function SettingsPage() {
  const { user, logout, deleteAccount } = useAuth()
  const { settings, updateSettings } = useData()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<StoreSettings>({ ...settings })
  const [jobs, setJobs] = useState<string[]>(presetIds(settings))
  const [saved, setSaved] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [profilePic, setProfilePic] = useState("")

  const handleSave = () => {
    updateSettings(form)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const url = reader.result as string
      setForm({ ...form, logo: url })
    }
    reader.readAsDataURL(file)
  }

  const handleProfilePic = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setProfilePic(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handleDeleteAccount = async () => {
    if (!user) return
    const ok = await deleteAccount()
    localStorage.removeItem(`app_data_${user.id}`)
    localStorage.removeItem(`backup_app_data_${user.id}`)
    localStorage.removeItem("app_current_user")
    if (ok) window.location.href = "/login"
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Paramètres</h2>
          <p className="text-muted-foreground mt-1">Gérez votre magasin, profil et préférences.</p>
        </div>
        <Button onClick={handleSave} className="gap-2">
          <Save size={16} /> {saved ? "Enregistré !" : "Enregistrer"}
        </Button>
      </div>

      <div className="grid gap-6">
        {/* Profile Section */}
        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><User className="h-5 w-5 text-primary" />Profil Utilisateur</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-6">
              <div className="relative">
                <div className="h-20 w-20 rounded-full bg-primary/20 flex items-center justify-center text-2xl font-bold text-primary overflow-hidden">
                  {profilePic ? (
                    <img src={profilePic} alt="" className="h-full w-full object-cover" />
                  ) : (
                    user?.username.slice(0, 2).toUpperCase()
                  )}
                </div>
                <button onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-0 right-0 h-7 w-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                  <Camera size={12} />
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleProfilePic} className="hidden" />
              </div>
              <div>
                <p className="font-medium text-lg">{user?.username}</p>
                <p className="text-sm text-muted-foreground">ID: {user?.id}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Store Info */}
        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Package className="h-5 w-5 text-primary" />Informations du Magasin</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-xl border bg-muted flex items-center justify-center overflow-hidden">
                {form.logo ? (
                  <img src={form.logo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Package className="h-6 w-6 text-muted-foreground" />
                )}
              </div>
              <Button variant="outline" size="sm" onClick={() => {
                const input = document.createElement("input")
                input.type = "file"
                input.accept = "image/*"
                input.onchange = (e) => {
                  const file = (e.target as HTMLInputElement).files?.[0]
                  if (file) {
                    const reader = new FileReader()
                    reader.onload = () => setForm({ ...form, logo: reader.result as string })
                    reader.readAsDataURL(file)
                  }
                }
                input.click()
              }}>Changer le logo</Button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Nom du magasin</label>
                <Input value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Email</label>
                <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="contact@magasin.com" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Téléphone</label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+213 5X XX XX XX" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Adresse</label>
                <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Adresse du magasin" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Langue</label>
                <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  <option value="fr">Français</option>
                  <option value="ar">العربية</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Devise</label>
                <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  <option value="DZD">Dinar Algérien (DA)</option>
                  <option value="EUR">Euro (€)</option>
                  <option value="USD">Dollar ($)</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Business Type */}
        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Check className="h-5 w-5 text-primary" />Options du logiciel</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground mb-2">Activez ou masquez des fonctions. Vos données ne sont jamais supprimées en désactivant une option.</p>
            {FEATURES.map((f) => {
              const on = featureOn(form, f.key)
              return (
                <button key={f.key} type="button" onClick={() => setForm({ ...form, features: { ...form.features, [f.key]: !on } })}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border text-left hover:bg-muted/50">
                  <span>
                    <span className="block text-sm font-medium">{f.label}</span>
                    <span className="block text-xs text-muted-foreground">{f.desc}</span>
                  </span>
                  <span className={`shrink-0 h-6 w-11 rounded-full p-0.5 transition-colors ${on ? "bg-primary" : "bg-muted"}`}>
                    <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${on ? "translate-x-5" : ""}`} />
                  </span>
                </button>
              )
            })}
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Package className="h-5 w-5 text-primary" />Mon commerce</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Les métiers choisis décident des types de produits, des champs, des options et des modules affichés. Vos produits ne sont jamais supprimés.</p>
            <PresetPicker value={jobs} onChange={setJobs} />
            <Button type="button" onClick={() => { applyPresets(jobs); setForm((f) => ({ ...f, ...useData.getState().settings })) }} disabled={jobs.length === 0}>Appliquer ces métiers</Button>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Package className="h-5 w-5 text-primary" />Mes catégories</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryPicker onApplied={() => setForm((f) => ({ ...f, categoriesChosen: true }))} />
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Package className="h-5 w-5 text-primary" />Type d&apos;activité</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">Activez un ou plusieurs métiers : leurs modules apparaissent dans tout le logiciel (menu, restaurant, entrepôts, pharmacie…).</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { type: "retail" as const, label: "Commerce", icon: ShoppingBag, desc: "Stock classique, POS" },
                { type: "restaurant" as const, label: "Restaurant", icon: UtensilsCrossed, desc: "Menu, Tables" },
                { type: "ecommerce" as const, label: "E-commerce", icon: ShoppingBag, desc: "Canaux, Réappro" },
                { type: "logistics" as const, label: "Logistique", icon: Truck, desc: "Entrepôts, Expéditions" },
                { type: "industrial" as const, label: "Industriel", icon: Factory, desc: "BOM, Lots & Séries" },
                { type: "pharma" as const, label: "Pharmacie", icon: Pill, desc: "Médicaments, Lots" },
              ].map((bt) => {
                const Icon = bt.icon
                const active = form.modules?.length ? form.modules : [form.businessType]
                const selected = active.includes(bt.type)
                return (
                  <button key={bt.type} type="button" onClick={() => {
                    const next = selected ? active.filter((x) => x !== bt.type) : [...active, bt.type]
                    if (next.length === 0) return // au moins un métier
                    setForm({ ...form, modules: next, businessType: next[0] })
                  }}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border text-center transition-all cursor-pointer ${
                      selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50"
                    }`}>
                    <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                      selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}>
                      <Icon size={20} />
                    </div>
                    <span className="text-sm font-medium">{bt.label}</span>
                    <span className="text-[11px] text-muted-foreground">{bt.desc}</span>
                    {selected && <Check size={14} className="text-primary" />}
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Social Media */}
        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Globe className="h-5 w-5 text-primary" />Réseaux Sociaux & Contact</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><ExternalLink size={14} /> Facebook</label>
                    <Input value={form.facebook} onChange={(e) => setForm({ ...form, facebook: e.target.value })} placeholder="https://facebook.com/..." />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><Share2 size={14} /> Instagram</label>
                    <Input value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} placeholder="https://instagram.com/..." />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><ExternalLink size={14} /> Twitter / X</label>
                    <Input value={form.twitter} onChange={(e) => setForm({ ...form, twitter: e.target.value })} placeholder="https://twitter.com/..." />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><Globe size={14} /> TikTok</label>
                    <Input value={form.tiktok} onChange={(e) => setForm({ ...form, tiktok: e.target.value })} placeholder="https://tiktok.com/..." />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><MessageCircle size={14} /> WhatsApp</label>
                    <Input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder="+213 5X XX XX XX" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><Mail size={14} /> Email contact</label>
                    <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="email@exemple.com" />
                  </div>
            </div>
          </CardContent>
        </Card>

        {/* Backup */}
        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Download className="h-5 w-5 text-primary" />Sauvegarde & Restauration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Exportez vos données pour les sauvegarder ou importez une sauvegarde existante.</p>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" className="gap-2" onClick={() => {
                const data = {
                  users: JSON.parse(localStorage.getItem("app_users") || "[]"),
                  passwords: JSON.parse(localStorage.getItem("app_passwords") || "{}"),
                  currentUser: JSON.parse(localStorage.getItem("app_current_user") || "null"),
                }
                const userKeys: string[] = []
                for (let i = 0; i < localStorage.length; i++) {
                  const k = localStorage.key(i)
                  if (k?.startsWith("app_data_")) userKeys.push(k)
                }
                userKeys.forEach((k) => {
                  try { (data as unknown as Record<string, unknown>)[k] = JSON.parse(localStorage.getItem(k) || "{}") } catch {}
                })
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
                const url = URL.createObjectURL(blob)
                const a = document.createElement("a")
                a.href = url
                a.download = `inventra-backup-${new Date().toISOString().split("T")[0]}.json`
                a.click()
                URL.revokeObjectURL(url)
              }}>
                <Download size={16} /> Exporter (JSON)
              </Button>
              <Button variant="outline" className="gap-2" onClick={() => {
                const input = document.createElement("input")
                input.type = "file"
                input.accept = ".json"
                input.onchange = (e) => {
                  const file = (e.target as HTMLInputElement).files?.[0]
                  if (!file) return
                  const reader = new FileReader()
                  reader.onload = () => {
                    try {
                      const data = JSON.parse(reader.result as string)
                      if (!confirm("Importer cette sauvegarde va REMPLACER toutes les données actuelles. Continuer ?")) return
                      if (data.users) localStorage.setItem("app_users", JSON.stringify(data.users))
                      if (data.passwords) localStorage.setItem("app_passwords", JSON.stringify(data.passwords))
                      if (data.currentUser) localStorage.setItem("app_current_user", JSON.stringify(data.currentUser))
                      Object.keys(data).forEach((k) => {
                        if (k.startsWith("app_data_")) localStorage.setItem(k, JSON.stringify(data[k]))
                      })
                      alert("✅ Données importées avec succès ! Redémarrage recommandé.")
                      window.location.href = "/"
                    } catch {
                      alert("❌ Fichier de sauvegarde invalide.")
                    }
                  }
                  reader.readAsText(file)
                }
                input.click()
              }}>
                <Upload size={16} /> Importer (JSON)
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="bg-card/50 border-destructive/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive"><Trash2 className="h-5 w-5" />Zone de Danger</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">Supprimer votre compte efface toutes vos données. Action irréversible.</p>
            {!showDeleteConfirm ? (
              <Button variant="destructive" onClick={() => setShowDeleteConfirm(true)}>Supprimer mon compte</Button>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-destructive">Êtes-vous sûr ?</span>
                <Button variant="destructive" onClick={handleDeleteAccount}>Confirmer</Button>
                <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Annuler</Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
