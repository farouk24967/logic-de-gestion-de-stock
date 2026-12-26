"use client"

import { useMemo, useState } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useData, type Customer, type Supplier, type LedgerEntry } from "@/lib/store"
import { formatMoney } from "@/lib/money"

type Party = Customer | Supplier
type Kind = "clients" | "fournisseurs"

export default function CreditsPage() {
  const { customers, suppliers, updateCustomer, updateSupplier } = useData()
  const [kind, setKind] = useState<Kind>("clients")
  const [open, setOpen] = useState<number | null>(null)
  const [form, setForm] = useState<{ id: number; mode: "add" | "pay" } | null>(null)
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")

  const parties: Party[] = kind === "clients" ? customers : suppliers
  const sorted = useMemo(() => [...parties].sort((a, b) => (b.balance || 0) - (a.balance || 0)), [parties])
  const total = (list: Party[]) => list.reduce((s, p) => s + Math.max(0, p.balance || 0), 0)
  const labels = kind === "clients"
    ? { title: "Crédits clients", due: "Ils vous doivent", add: "Vente à crédit", pay: "Encaisser" }
    : { title: "Dettes fournisseurs", due: "Vous devez", add: "Achat à crédit", pay: "Payer" }

  const submit = (p: Party) => {
    const v = parseFloat(amount.replace(",", "."))
    if (!form || !(v > 0)) return
    const signed = form.mode === "pay" ? -Math.min(v, p.balance || 0) : v
    // eslint-disable-next-line react-hooks/purity -- appelé au clic, pas pendant l'affichage
    const entry: LedgerEntry = { id: Date.now(), date: new Date().toISOString(), amount: signed, note: note.trim() }
    const next = { ...p, balance: Math.max(0, (p.balance || 0) + signed), ledger: [entry, ...(p.ledger || [])] }
    if (kind === "clients") updateCustomer(next as Customer)
    else updateSupplier(next as Supplier)
    setForm(null); setAmount(""); setNote("")
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Crédits et dettes</h1>
        <p className="text-sm text-muted-foreground">Suivez ce que vos clients vous doivent et ce que vous devez à vos fournisseurs.</p>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <Card className="bg-card/50"><CardContent className="pt-5"><p className="text-xs text-muted-foreground">Clients : ils vous doivent</p><p className="text-2xl font-bold text-emerald-600">{formatMoney(total(customers), 0)}</p></CardContent></Card>
        <Card className="bg-card/50"><CardContent className="pt-5"><p className="text-xs text-muted-foreground">Fournisseurs : vous devez</p><p className="text-2xl font-bold text-red-600">{formatMoney(total(suppliers), 0)}</p></CardContent></Card>
      </div>

      <div className="inline-flex rounded-lg border p-0.5 bg-muted/40">
        {(["clients", "fournisseurs"] as Kind[]).map((k) => (
          <button key={k} onClick={() => { setKind(k); setOpen(null); setForm(null) }}
            className={`px-4 py-1.5 text-sm rounded-md ${kind === k ? "bg-background shadow-sm font-medium" : "text-muted-foreground"}`}>
            {k === "clients" ? "Clients" : "Fournisseurs"}
          </button>
        ))}
      </div>

      <Card className="bg-card/50">
        <CardHeader><CardTitle>{labels.title}</CardTitle></CardHeader>
        <CardContent className="divide-y">
          {sorted.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">Aucune fiche. Ajoutez d&apos;abord des {kind} dans la rubrique CRM.</p>}
          {sorted.map((p) => (
            <div key={p.id} className="py-3 space-y-2">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <button className="flex items-center gap-2 text-left" onClick={() => setOpen(open === p.id ? null : p.id)}>
                  {open === p.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  <span className="font-medium">{p.name}</span>
                  {p.phone && <span className="text-xs text-muted-foreground">{p.phone}</span>}
                </button>
                <div className="flex items-center gap-2">
                  <span className={`font-bold tabular-nums ${(p.balance || 0) > 0 ? (kind === "clients" ? "text-emerald-600" : "text-red-600") : "text-muted-foreground"}`}>{formatMoney(p.balance || 0, 0)}</span>
                  <Button size="sm" variant="outline" onClick={() => setForm({ id: p.id, mode: "add" })}>{labels.add}</Button>
                  <Button size="sm" disabled={!(p.balance && p.balance > 0)} onClick={() => setForm({ id: p.id, mode: "pay" })}>{labels.pay}</Button>
                </div>
              </div>
              {form?.id === p.id && (
                <div className="flex gap-2 flex-wrap items-center bg-muted/40 rounded-lg p-2">
                  <Input className="w-32" type="number" min={0} placeholder="Montant" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
                  <Input className="flex-1 min-w-40" placeholder="Note (facultatif)" value={note} onChange={(e) => setNote(e.target.value)} />
                  <Button size="sm" onClick={() => submit(p)}>{form.mode === "pay" ? labels.pay : labels.add}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setForm(null)}>Annuler</Button>
                </div>
              )}
              {open === p.id && (
                <div className="text-sm space-y-1 pl-6">
                  {(p.ledger || []).length === 0 && <p className="text-muted-foreground">Aucun mouvement.</p>}
                  {(p.ledger || []).map((e) => (
                    <div key={e.id} className="flex justify-between gap-3">
                      <span className="text-muted-foreground">{new Date(e.date).toLocaleDateString("fr-FR")} {e.note && `· ${e.note}`}</span>
                      <span className={`tabular-nums ${e.amount < 0 ? "text-emerald-600" : ""}`}>{e.amount > 0 ? "+" : ""}{formatMoney(e.amount, 0)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
