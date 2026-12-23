"use client"

import { useState, useEffect } from "react"
import { useAuth, initStorage } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Package, Languages } from "lucide-react"
import { useT, useLang, useInitLang } from "@/lib/i18n"

export default function LoginPage() {
  const [loading, setLoading] = useState(false)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const { login } = useAuth()
  useInitLang()
  const t = useT()
  const { lang, setLang } = useLang()

  useEffect(() => {
    ;(async () => {
      await initStorage()
      const storedUser = localStorage.getItem("app_current_user")
      if (storedUser) {
        try {
          const u = JSON.parse(storedUser)
          if (u && u.id && u.username) {
            window.location.href = "/"
          }
        } catch {}
      }
    })()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (!username.trim() || !password.trim()) {
      setError(t("Veuillez remplir tous les champs"))
      return
    }
    setLoading(true)
    const ok = await login(username, password)
    setLoading(false)
    if (ok === true) { window.location.href = "/" }
    else { setError(typeof ok === "string" ? t(ok) : t("Nom d'utilisateur ou mot de passe incorrect")) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-500/5 via-transparent to-purple-500/5 p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex justify-end">
          <button type="button" onClick={() => setLang(lang === "ar" ? "fr" : "ar")}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <Languages size={16} /> {lang === "ar" ? "Français" : "العربية"}
          </button>
        </div>
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 rounded-xl bg-primary items-center justify-center mx-auto">
            <Package className="h-6 w-6 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Inventra</h1>
          <p className="text-sm text-muted-foreground">
            {t("Logiciel de gestion de stock")}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("Nom d'utilisateur")}</label>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t("Entrez votre nom")}
                autoCapitalize="none"
                autoComplete="username"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("Mot de passe")}</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Entrez votre mot de passe")}
                autoComplete="current-password"
              />
            </div>

            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}

            <Button type="submit" className="w-full h-10" disabled={loading}>
              {loading ? t("Connexion...") : t("Se connecter")}
            </Button>
          </form>
        </div>

        <p className="text-xs text-center text-muted-foreground">
          {t("Accès réservé. Vos identifiants vous ont été fournis.")}
        </p>
      </div>
    </div>
  )
}
