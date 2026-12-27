"use client"

import { useMemo, useState } from "react"
import { Plus, Trash2, Edit3, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useData, type Job, type JobKind } from "@/lib/store"
import { formatMoney } from "@/lib/money"

const CFG = {
  intervention: {
    statuses: ["Devis", "En cours", "Terminé", "Livré"],
    assetLabel: "Appareil / véhicule / équipement (n° de série, immatriculation)",
    titleLabel: "Objet de l'intervention",
    notesLabel: "Diagnostic et notes",
    amountLabel: "Main-d'œuvre",
    clientLabel: "Client",
  },
  location: {
    statuses: ["Réservé", "Sorti", "Retourné"],
    assetLabel: "Équipement loué",
    titleLabel: "Contrat / objet de la location",
    notesLabel: "État au départ et au retour, notes",
    amountLabel: "Tarif de location total",
    clientLabel: "Client",
  },
} as const

const today = () => new Date().toISOString().slice(0, 10)
const days = (a: string, b: string) => Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000) + 1)

function blank(kind: JobKind): Job {
  return { id: 0, kind, title: "", client: "", asset: "", status: CFG[kind].statuses[0], parts: [], amount: 0, start: today(), end: today(), notes: "", deposit: 0 }
}

/** Interventions / réparations / devis et locations : même écran, statuts et règles différents. */
export function JobsBoard({ kind, title, subtitle }: { kind: JobKind; title: string; subtitle: string }) {
  const { jobs, products, addJob, updateJob, deleteJob, updateProductStock, addInventoryMovement } = useData()
  const cfg = CFG[kind]
  const [editing, setEditing] = useState<Job | null>(null)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState("")
  const [pickId, setPickId] = useState("")
  const [pickQty, setPickQty] = useState(1)

  const list = useMemo(() => jobs.filter((j) => j.kind === kind && (!filter || j.status === filter)).sort((a, b) => b.id - a.id), [jobs, kind, filter])
  const partsTotal = (j: Job) => j.parts.reduce((t, p) => t + p.qty * (products.find((x) => x.id === p.productId)?.selling_price ?? 0), 0)
  const total = (j: Job) => (kind === "intervention" ? j.amount + partsTotal(j) : j.amount)
  const late = (j: Job) => kind === "location" && j.status !== "Retourné" && j.end < today()

  // Location : une même référence ne peut pas être réservée au-delà du stock disponible sur des dates qui se chevauchent
  const overlaps = (j: Job) => {
    const pid = j.parts[0]?.productId
    if (!pid) return false
    const stock = products.find((p) => p.id === pid)?.stock ?? 1
    const busy = jobs.filter((x) => x.kind === "location" && x.id !== j.id && x.status !== "Retourné" && x.parts[0]?.productId === pid && x.start <= j.end && x.end >= j.start)
    return busy.length >= Math.max(1, stock)
  }

  const save = () => {
    if (!editing) return
    if (!editing.title.trim() && !editing.asset.trim()) return setError("Indiquez au moins l'objet ou l'équipement.")
    if (editing.end < editing.start) return setError("La date de fin est avant la date de début.")
    if (kind === "location") {
      if (!editing.parts[0]) return setError("Choisissez l'équipement loué.")
      if (editing.status !== "Retourné" && overlaps(editing)) return setError("Cet équipement est déjà réservé sur ces dates.")
    }
    let item = editing
    // Intervention terminée : les pièces utilisées sortent du stock (une seule fois)
    if (kind === "intervention" && ["Terminé", "Livré"].includes(item.status) && !item.stockApplied) {
      for (const pt of item.parts) {
        updateProductStock(pt.productId, -pt.qty)
        addInventoryMovement({ id: Date.now() + pt.productId, productId: pt.productId, productName: pt.name, type: "out", quantity: pt.qty, date: new Date().toISOString(), reason: `Intervention : ${item.title || item.asset}` })
      }
      item = { ...item, stockApplied: true }
    }
    if (jobs.some((j) => j.id === item.id)) updateJob(item)
    else addJob({ ...item, id: Date.now() })
    setEditing(null); setError("")
  }

  const addPart = () => {
    const p = products.find((x) => String(x.id) === pickId)
    if (!editing || !p) return
    const parts = editing.parts.some((x) => x.productId === p.id)
      ? editing.parts.map((x) => (x.productId === p.id ? { ...x, qty: x.qty + pickQty } : x))
      : [...editing.parts, { productId: p.id, name: p.name, qty: pickQty }]
    const next = { ...editing, parts }
    if (kind === "location" && parts[0]) {
      const rate = Number(products.find((x) => x.id === parts[0].productId)?.attrs?.tarif) || 0
      if (rate && !editing.amount) next.amount = rate * days(editing.start, editing.end)
    }
    setEditing(next); setPickId(""); setPickQty(1)
  }

  const equipement = kind === "location" ? products.filter((p) => (p.kind ?? "general") === "equipement") : products
  const dueMaintenance = kind === "location" ? products.filter((p) => p.kind === "equipement" && p.attrs?.maintenance && p.attrs.maintenance <= today()) : []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
          <p className="text-muted-foreground mt-1">{subtitle}</p>
        </div>
        <Button className="gap-2" onClick={() => { setEditing(blank(kind)); setError("") }}><Plus size={16} />Nouveau</Button>
      </div>

      {dueMaintenance.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 p-3 text-sm">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>Maintenance à faire : {dueMaintenance.map((p) => p.name).join(", ")}</span>
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        {["", ...cfg.statuses].map((s) => (
          <Button key={s || "all"} size="sm" variant={filter === s ? "default" : "outline"} onClick={() => setFilter(s)}>
            {s || "Tous"} {s ? `(${jobs.filter((j) => j.kind === kind && j.status === s).length})` : ""}
          </Button>
        ))}
      </div>

      {list.length === 0 ? (
        <Card className="bg-card/50"><CardContent className="py-10 text-center text-muted-foreground">Aucun enregistrement pour le moment.</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((j) => (
            <Card key={j.id} className="bg-card/50">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{j.title || j.asset}</p>
                    <p className="text-xs text-muted-foreground truncate">{[j.client, j.asset && j.title ? j.asset : ""].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditing({ ...j }); setError("") }}><Edit3 size={14} /></Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => { if (confirm("Supprimer cet enregistrement ?")) deleteJob(j.id) }}><Trash2 size={14} /></Button>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{j.status}</span>
                  {late(j) && <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">En retard</span>}
                  <span className="text-muted-foreground">{j.start}{j.end !== j.start ? ` → ${j.end}` : ""}</span>
                </div>
                {j.parts.length > 0 && <p className="text-xs text-muted-foreground">{j.parts.map((p) => `${p.name} × ${p.qty}`).join(", ")}</p>}
                <div className="flex items-center justify-between pt-1">
                  <span className="font-bold tabular-nums">{formatMoney(total(j), 0)}</span>
                  {kind === "location" && !!j.deposit && <span className="text-xs text-muted-foreground">Caution : {formatMoney(j.deposit, 0)}</span>}
                </div>
                {/* Avancer au statut suivant */}
                {cfg.statuses.indexOf(j.status as never) < cfg.statuses.length - 1 && (
                  <Button size="sm" variant="outline" className="w-full" onClick={() => {
                    const next = cfg.statuses[cfg.statuses.indexOf(j.status as never) + 1]
                    setEditing({ ...j, status: next }); setError("")
                  }}>Passer à « {cfg.statuses[cfg.statuses.indexOf(j.status as never) + 1]} »</Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => { if (!o) { setEditing(null); setError("") } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing && jobs.some((j) => j.id === editing.id) ? "Modifier" : "Nouveau"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3 py-2">
              <Field label={cfg.titleLabel}><Input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></Field>
              <Field label={cfg.clientLabel}><Input value={editing.client} onChange={(e) => setEditing({ ...editing, client: e.target.value })} /></Field>
              {kind === "intervention" && <Field label={cfg.assetLabel}><Input value={editing.asset} onChange={(e) => setEditing({ ...editing, asset: e.target.value })} /></Field>}
              <div className="grid grid-cols-2 gap-3">
                <Field label={kind === "location" ? "Départ" : "Début"}><Input type="date" value={editing.start} onChange={(e) => setEditing({ ...editing, start: e.target.value })} /></Field>
                <Field label={kind === "location" ? "Retour prévu" : "Fin prévue"}><Input type="date" value={editing.end} onChange={(e) => setEditing({ ...editing, end: e.target.value })} /></Field>
              </div>
              <Field label={kind === "location" ? "Équipement" : "Pièces utilisées (retirées du stock à « Terminé »)"}>
                <div className="flex gap-2">
                  <select value={pickId} onChange={(e) => setPickId(e.target.value)} className="flex-1 h-9 px-3 text-sm rounded-md border bg-background/50">
                    <option value="">Choisir…</option>
                    {equipement.map((p) => <option key={p.id} value={p.id}>{p.name} (stock {p.stock})</option>)}
                  </select>
                  <Input type="number" min={1} className="w-20" value={pickQty} onChange={(e) => setPickQty(Math.max(1, Number(e.target.value) || 1))} />
                  <Button type="button" variant="outline" onClick={addPart}>Ajouter</Button>
                </div>
                {editing.parts.length > 0 && (
                  <ul className="mt-2 text-sm space-y-1">
                    {editing.parts.map((p) => (
                      <li key={p.productId} className="flex justify-between border rounded-md px-2 py-1">
                        <span>{p.name} × {p.qty}</span>
                        <button type="button" className="text-red-600" onClick={() => setEditing({ ...editing, parts: editing.parts.filter((x) => x.productId !== p.productId) })}>Retirer</button>
                      </li>
                    ))}
                  </ul>
                )}
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={cfg.amountLabel}><Input type="number" value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: Number(e.target.value) || 0 })} /></Field>
                {kind === "location" && <Field label="Caution"><Input type="number" value={editing.deposit ?? 0} onChange={(e) => setEditing({ ...editing, deposit: Number(e.target.value) || 0 })} /></Field>}
              </div>
              <Field label="Statut">
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="w-full h-9 px-3 text-sm rounded-md border bg-background/50">
                  {cfg.statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label={cfg.notesLabel}>
                <textarea value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} rows={3} className="w-full px-3 py-2 text-sm rounded-md border bg-background/50" />
              </Field>
              {kind === "intervention" && <p className="text-sm text-muted-foreground">Total facturé : <b>{formatMoney(total(editing), 0)}</b> (pièces {formatMoney(partsTotal(editing), 0)} + main-d&apos;œuvre)</p>}
              {error && <p className="text-sm text-red-600">{error}</p>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditing(null); setError("") }}>Annuler</Button>
            <Button onClick={save}>Enregistrer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><label className="text-xs font-medium text-muted-foreground">{label}</label>{children}</div>
}
