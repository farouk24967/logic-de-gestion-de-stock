"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useData, Employee } from "@/lib/store"
import { Search, Briefcase, Mail, Phone, DollarSign, Plus, Edit3, Trash2 } from "lucide-react"

function fmtDZD(n: number) {
  return n.toLocaleString("fr-DZ", { style: "currency", currency: "DZD", minimumFractionDigits: 0 })
}

const emptyEmployee = () => ({
  id: 0,
  name: "",
  role: "",
  email: "",
  phone: "",
  salary: 0,
  hireDate: new Date().toISOString().split("T")[0],
})

export default function EmployeesPage() {
  const { employees, addEmployee, updateEmployee, deleteEmployee } = useData()
  const [search, setSearch] = useState("")
  const [editing, setEditing] = useState<Employee | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const filtered = employees.filter(
    (e) =>
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.role.toLowerCase().includes(search.toLowerCase())
  )

  const totalSalary = employees.reduce((s, e) => s + e.salary, 0)

  const openAdd = () => {
    setEditing({ ...emptyEmployee(), id: Date.now() })
    setDialogOpen(true)
  }

  const openEdit = (e: Employee) => {
    setEditing({ ...e })
    setDialogOpen(true)
  }

  const save = () => {
    if (!editing) return
    const exists = employees.find((e) => e.id === editing.id)
    if (exists) updateEmployee(editing)
    else addEmployee(editing)
    setDialogOpen(false)
    setEditing(null)
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Employés</h2>
          <p className="text-muted-foreground mt-1">Gérez votre personnel et leurs salaires.</p>
        </div>
        <Button onClick={openAdd} className="gap-2">
          <Plus size={16} /> Ajouter un Employé
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/50 backdrop-blur border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Employés</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{employees.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Masse Salariale</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{fmtDZD(totalSalary)}</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Salaire Moyen</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {employees.length > 0 ? fmtDZD(Math.round(totalSalary / employees.length)) : "0 DA"}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardHeader className="border-b border-border/50 pb-4">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher un employé..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-sm rounded-md border bg-background/50 focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-6 py-3 font-medium">Employé</th>
                  <th className="px-6 py-3 font-medium">Poste</th>
                  <th className="px-6 py-3 font-medium">Contact</th>
                  <th className="px-6 py-3 font-medium text-right">Salaire</th>
                  <th className="px-6 py-3 font-medium">Date d'embauche</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">
                      {employees.length === 0
                        ? "Aucun employé. Ajoutez votre premier employé."
                        : "Aucun résultat trouvé."}
                    </td>
                  </tr>
                ) : (
                  filtered.map((e) => (
                    <tr key={e.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                            {e.name.split(" ").map((n) => n[0]).join("")}
                          </div>
                          <span className="font-medium">{e.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                          <Briefcase className="h-3 w-3" /> {e.role || "N/A"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">
                        <div className="flex flex-col gap-0.5">
                          {e.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{e.email}</span>}
                          {e.phone && <span className="flex items-center gap-1 text-xs"><Phone className="h-3 w-3" />{e.phone}</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right font-bold">{fmtDZD(e.salary)}</td>
                      <td className="px-6 py-4 text-muted-foreground">{e.hireDate || "N/A"}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(e)}>
                            <Edit3 size={14} />
                          </Button>
                          <Button variant="ghost" size="icon-sm" onClick={() => deleteEmployee(e.id)}>
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing && employees.find((e) => e.id === editing.id) ? "Modifier l'Employé" : "Ajouter un Employé"}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2 col-span-2">
                <label className="text-sm font-medium">Nom complet</label>
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nom" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Poste</label>
                <Input value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })} placeholder="Poste" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Salaire (DA)</label>
                <Input type="number" min={0} value={editing.salary || ""} onChange={(e) => setEditing({ ...editing, salary: +e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Email</label>
                <Input value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} placeholder="email@exemple.com" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Téléphone</label>
                <Input value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} placeholder="+213 5X XX XX XX" />
              </div>
              <div className="space-y-2 col-span-2">
                <label className="text-sm font-medium">Date d'embauche</label>
                <Input type="date" value={editing.hireDate} onChange={(e) => setEditing({ ...editing, hireDate: e.target.value })} />
              </div>
            </div>
          )}
          <DialogFooter showCloseButton>
            <Button onClick={save}>
              {employees.find((e) => e.id === editing?.id) ? "Modifier" : "Ajouter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
