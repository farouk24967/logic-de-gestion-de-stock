"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth, useData, Table } from "@/lib/store"
import { Plus, Edit3, Trash2, Sofa, Users } from "lucide-react"

const STATUS_COLORS: Record<string, string> = { free: "bg-green-500", occupied: "bg-red-500", reserved: "bg-amber-500" }
const STATUS_LABELS: Record<string, string> = { free: "Libre", occupied: "Occupée", reserved: "Réservée" }

export default function TablesPage() {
  const { user } = useAuth()
  const { tables, addTable, updateTable, deleteTable } = useData()
  const [editing, setEditing] = useState<Table | null>(null)
  const [showForm, setShowForm] = useState(false)

  if (!user) return null

  const openAdd = () => {
    setEditing({ id: Date.now(), name: `Table ${tables.length + 1}`, seats: 4, status: "free", server: "" })
    setShowForm(true)
  }

  const openEdit = (t: Table) => { setEditing({ ...t }); setShowForm(true) }

  const save = () => {
    if (!editing?.name.trim()) return
    const exists = tables.find((t) => t.id === editing.id)
    if (exists) updateTable(editing)
    else addTable(editing)
    setShowForm(false); setEditing(null)
  }

  const toggleStatus = (t: Table) => {
    const next: Record<string, "free" | "occupied" | "reserved"> = { free: "occupied", occupied: "reserved", reserved: "free" }
    updateTable({ ...t, status: next[t.status] })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Sofa className="text-amber-500" size={28} />Tables</h2>
          <p className="text-muted-foreground mt-1">Gérez les tables et leur disponibilité.</p>
        </div>
        <Button onClick={openAdd} className="gap-2"><Plus size={16} />Nouvelle Table</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
        {tables.map((t) => (
          <Card key={t.id} className={`bg-card/50 cursor-pointer hover:ring-1 transition-all ${t.status === "free" ? "hover:ring-green-500" : t.status === "occupied" ? "hover:ring-red-500" : "hover:ring-amber-500"}`} onClick={() => toggleStatus(t)}>
            <CardHeader className="pb-2 flex flex-row items-start justify-between">
              <div className="flex items-center gap-2">
                <div className={`h-3 w-3 rounded-full ${STATUS_COLORS[t.status]}`} />
                <CardTitle className="text-base">{t.name}</CardTitle>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon-sm" onClick={(e) => { e.stopPropagation(); openEdit(t) }}><Edit3 size={14} /></Button>
                <Button variant="ghost" size="icon-sm" onClick={(e) => { e.stopPropagation(); deleteTable(t.id) }}><Trash2 size={14} /></Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-sm text-muted-foreground"><Users size={14} /> {t.seats} places</div>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  t.status === "free" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                  t.status === "occupied" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" :
                  "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                }`}>{STATUS_LABELS[t.status]}</span>
              </div>
              {t.server && <p className="text-xs text-muted-foreground mt-1">Serveur: {t.server}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      {showForm && editing && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle>{tables.find((t) => t.id === editing.id) ? "Modifier" : "Nouvelle"} Table</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2"><label className="text-sm font-medium">Nom</label><Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
              <div className="space-y-2"><label className="text-sm font-medium">Places</label><Input type="number" value={editing.seats || ""} onChange={(e) => setEditing({ ...editing, seats: parseInt(e.target.value) || 1 })} /></div>
              <div className="space-y-2"><label className="text-sm font-medium">Serveur</label><Input value={editing.server} onChange={(e) => setEditing({ ...editing, server: e.target.value })} /></div>
              <div className="space-y-2"><label className="text-sm font-medium">Statut</label>
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as typeof editing.status })}
                  className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  <option value="free">Libre</option><option value="occupied">Occupée</option><option value="reserved">Réservée</option>
                </select>
              </div>
              <div className="flex gap-3"><Button onClick={save}>Enregistrer</Button><Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button></div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
