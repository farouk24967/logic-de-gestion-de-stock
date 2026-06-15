"use client"

import { useState, useEffect } from "react"
import { useAuth, initStorage } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Package } from "lucide-react"

export default function LoginPage() {
  const [tab, setTab] = useState<"login" | "register">("login")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const { login, register } = useAuth()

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
      setError("Veuillez remplir tous les champs")
      return
    }
    if (tab === "login") {
      const ok = await login(username, password)
      if (ok === true) { window.location.href = "/" }
      else { setError(typeof ok === "string" ? ok : "Nom d'utilisateur ou mot de passe incorrect") }
    } else {
      const ok = await register(username, password)
      if (ok === true) { window.location.href = "/" }
      else { setError(typeof ok === "string" ? ok : "Ce nom d'utilisateur existe déjà") }
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-500/5 via-transparent to-purple-500/5 p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 rounded-xl bg-primary items-center justify-center mx-auto">
            <Package className="h-6 w-6 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Inventra</h1>
          <p className="text-sm text-muted-foreground">
            Logiciel de gestion de stock
          </p>
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <div className="flex mb-6 rounded-lg bg-muted p-1">
            <button
              onClick={() => setTab("login")}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                tab === "login" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              Connexion
            </button>
            <button
              onClick={() => setTab("register")}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                tab === "register" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              Inscription
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Nom d'utilisateur</label>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Entrez votre nom"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Mot de passe</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Entrez votre mot de passe"
              />
            </div>

            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}

            <Button type="submit" className="w-full h-10">
              {tab === "login" ? "Se connecter" : "Créer un compte"}
            </Button>
          </form>
        </div>

        <p className="text-xs text-center text-muted-foreground">
          Chaque utilisateur a ses propres données et son tableau de bord
        </p>
      </div>
    </div>
  )
}
