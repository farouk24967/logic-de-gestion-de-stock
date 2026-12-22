"use client"

import { useState, useEffect } from "react"
import { useData, PharmaStock } from "@/lib/store"
import { loadMedicaments, searchMedicaments, MedicamentRef } from "@/lib/medicaments"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { downloadCSV, stamp } from "@/lib/export"
import { useT } from "@/lib/i18n"
import { Search, Plus, AlertTriangle, Edit, Trash2, Pill, Check, Download, XCircle } from "lucide-react"

export default function PharmaStockPage() {
  const t = useT()
  const { pharmaStock, suppliers, addPharmaStock, updatePharmaStockQuantite, deletePharmaStock } = useData()
  const [searchTerm, setSearchTerm] = useState("")
  
  // Ref data
  const [medicamentsRef, setMedicamentsRef] = useState<MedicamentRef[]>([])
  const [loadingRef, setLoadingRef] = useState(true)
  
  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false)
  
  // Add form state
  const [searchRefQuery, setSearchRefQuery] = useState("")
  const [searchResults, setSearchResults] = useState<MedicamentRef[]>([])
  const [selectedMed, setSelectedMed] = useState<MedicamentRef | null>(null)
  const [newStock, setNewStock] = useState<Partial<PharmaStock>>({
    numLot: "", dateExpiration: "", quantite: 0, prixAchat: 0, prixVente: 0, emplacement: "", seuilAlerte: 10
  })

  // Adjust form state
  const [adjustItem, setAdjustItem] = useState<PharmaStock | null>(null)
  const [adjustAmount, setAdjustAmount] = useState(0)

  useEffect(() => {
    loadMedicaments().then(data => {
      setMedicamentsRef(data)
      setLoadingRef(false)
    })
  }, [])

  useEffect(() => {
    if (searchRefQuery.length >= 2) {
      setSearchResults(searchMedicaments(searchRefQuery, medicamentsRef, 5))
    } else {
      setSearchResults([])
    }
  }, [searchRefQuery, medicamentsRef])

  const filteredStock = pharmaStock.filter(item => 
    item.nomMarque.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.dci.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.numLot.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleAddStock = () => {
    if (!selectedMed || !newStock.numLot || !newStock.dateExpiration) return
    
    addPharmaStock({
      id: Date.now(),
      medicamentId: selectedMed.id,
      nomMarque: selectedMed.nomMarque,
      dci: selectedMed.dci,
      forme: selectedMed.forme,
      dosage: selectedMed.dosage,
      numLot: newStock.numLot,
      dateExpiration: newStock.dateExpiration,
      quantite: Number(newStock.quantite) || 0,
      prixAchat: Number(newStock.prixAchat) || 0,
      prixVente: Number(newStock.prixVente) || 0,
      emplacement: newStock.emplacement || "",
      fournisseurId: newStock.fournisseurId,
      dateEntree: new Date().toISOString(),
      seuilAlerte: Number(newStock.seuilAlerte) || 10
    })
    
    setIsAddModalOpen(false)
    setSelectedMed(null)
    setSearchRefQuery("")
    setNewStock({ numLot: "", dateExpiration: "", quantite: 0, prixAchat: 0, prixVente: 0, emplacement: "", seuilAlerte: 10 })
  }

  const handleAdjustStock = () => {
    if (!adjustItem) return
    updatePharmaStockQuantite(adjustItem.id, adjustAmount)
    setIsAdjustModalOpen(false)
    setAdjustItem(null)
    setAdjustAmount(0)
  }

  const getExpirationStatus = (dateStr: string) => {
    const exp = new Date(dateStr)
    const now = new Date()
    const diffTime = exp.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays < 0) return { label: "Expiré", color: "text-destructive bg-destructive/10" }
    if (diffDays <= 90) return { label: `${diffDays} jours`, color: "text-orange-500 bg-orange-500/10" }
    return { label: "OK", color: "text-green-500 bg-green-500/10" }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Stock Médicaments</h2>
          <p className="text-muted-foreground mt-1">Gérez vos lots et surveillez les péremptions.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="gap-2" onClick={() => downloadCSV(`stock-medicaments-${stamp()}`,
            ["Médicament", "DCI", "Forme", "Dosage", "Lot", "Expiration", "Quantité", "Seuil d'alerte", "Prix achat (DA)", "Prix vente (DA)", "Emplacement"],
            pharmaStock.map((s) => [s.nomMarque, s.dci, s.forme, s.dosage, s.numLot, s.dateExpiration, s.quantite, s.seuilAlerte, s.prixAchat, s.prixVente, s.emplacement]))}>
            <Download size={16} /> {t("Exporter Excel")}
          </Button>
          <Button onClick={() => setIsAddModalOpen(true)} className="gap-2">
            <Plus size={16} /> Ajouter au stock
          </Button>
        </div>
      </div>

      <Card className="bg-card/50">
        <CardContent className="p-0">
          <div className="p-4 border-b flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Rechercher marque, DCI, N° lot..."
                className="pl-8 bg-background/50"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="text-sm text-muted-foreground">
              {filteredStock.length} lots trouvés
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
                <tr>
                  <th className="px-4 py-3 font-medium">Médicament (Marque / DCI)</th>
                  <th className="px-4 py-3 font-medium">N° Lot</th>
                  <th className="px-4 py-3 font-medium">Expiration</th>
                  <th className="px-4 py-3 font-medium text-right">Stock</th>
                  <th className="px-4 py-3 font-medium text-right">Prix Vente</th>
                  <th className="px-4 py-3 font-medium text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStock.map((item) => {
                  const status = getExpirationStatus(item.dateExpiration)
                  const isLow = item.quantite <= item.seuilAlerte
                  return (
                    <tr key={item.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{item.nomMarque}</div>
                        <div className="text-xs text-muted-foreground max-w-[250px] truncate" title={item.dci}>{item.dci}</div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">{item.forme} - {item.dosage}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{item.numLot}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium flex items-center w-fit gap-1 ${status.color}`}>
                          {status.label === "Expiré" && <XCircle size={12} />}
                          {status.label.includes("jours") && <AlertTriangle size={12} />}
                          {status.label === "OK" && <Check size={12} />}
                          {status.label}
                        </span>
                        <div className="text-[10px] text-muted-foreground mt-1">
                          {new Date(item.dateExpiration).toLocaleDateString('fr-FR')}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-bold ${isLow ? 'text-orange-500' : ''}`}>{item.quantite}</span>
                        {isLow && <p className="text-[10px] text-orange-500">Seuil: {item.seuilAlerte}</p>}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">{item.prixVente.toLocaleString("fr-FR")} DA</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => { setAdjustItem(item); setIsAdjustModalOpen(true); }}>
                            <Edit size={16} />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => deletePharmaStock(item.id)}>
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filteredStock.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      Aucun lot de médicament trouvé.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Add Stock Modal */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="sm:max-w-[600px] border-border bg-card/95 backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle>Ajouter un lot de médicament</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {!selectedMed ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Rechercher dans le référentiel national</label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Nom de marque, DCI, Code..."
                      className="pl-8"
                      value={searchRefQuery}
                      onChange={(e) => setSearchRefQuery(e.target.value)}
                      disabled={loadingRef}
                    />
                  </div>
                  {loadingRef && <p className="text-xs text-muted-foreground">Chargement du référentiel...</p>}
                </div>
                
                {searchResults.length > 0 && (
                  <div className="border rounded-md divide-y max-h-[300px] overflow-y-auto">
                    {searchResults.map(med => (
                      <div 
                        key={med.id} 
                        className="p-3 hover:bg-muted/50 cursor-pointer transition-colors"
                        onClick={() => setSelectedMed(med)}
                      >
                        <div className="font-medium text-primary">{med.nomMarque}</div>
                        <div className="text-xs text-muted-foreground truncate">{med.dci}</div>
                        <div className="flex gap-2 mt-1 text-[10px]">
                          <span className="bg-muted px-1.5 py-0.5 rounded">{med.forme}</span>
                          <span className="bg-muted px-1.5 py-0.5 rounded">{med.dosage}</span>
                          <span className="text-muted-foreground">{med.laboratoire}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3 border rounded-lg bg-primary/5 relative">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="absolute top-2 right-2 h-6 w-6" 
                    onClick={() => setSelectedMed(null)}
                  >
                    <XCircle size={14} />
                  </Button>
                  <h4 className="font-bold text-primary">{selectedMed.nomMarque}</h4>
                  <p className="text-xs text-muted-foreground">{selectedMed.dci}</p>
                  <p className="text-xs mt-1">{selectedMed.forme} - {selectedMed.dosage}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Numéro de lot *</label>
                    <Input value={newStock.numLot} onChange={e => setNewStock({...newStock, numLot: e.target.value})} placeholder="Ex: L123456" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Date d'expiration *</label>
                    <Input type="date" value={newStock.dateExpiration} onChange={e => setNewStock({...newStock, dateExpiration: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Quantité reçue *</label>
                    <Input type="number" value={newStock.quantite || ""} onChange={e => setNewStock({...newStock, quantite: Number(e.target.value)})} min="1" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Seuil d'alerte</label>
                    <Input type="number" value={newStock.seuilAlerte || ""} onChange={e => setNewStock({...newStock, seuilAlerte: Number(e.target.value)})} min="0" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Prix d'achat unitaire</label>
                    <Input type="number" value={newStock.prixAchat || ""} onChange={e => setNewStock({...newStock, prixAchat: Number(e.target.value)})} min="0" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Prix de vente public *</label>
                    <Input type="number" value={newStock.prixVente || ""} onChange={e => setNewStock({...newStock, prixVente: Number(e.target.value)})} min="0" />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <label className="text-sm font-medium">Emplacement (Rayon/Étagère)</label>
                    <Input value={newStock.emplacement} onChange={e => setNewStock({...newStock, emplacement: e.target.value})} placeholder="Ex: Rayon A, Étagère 3" />
                  </div>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddModalOpen(false)}>Annuler</Button>
            <Button onClick={handleAddStock} disabled={!selectedMed || !newStock.numLot || !newStock.dateExpiration || !newStock.quantite}>Enregistrer le lot</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Adjust Stock Modal */}
      <Dialog open={isAdjustModalOpen} onOpenChange={setIsAdjustModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Ajuster le stock</DialogTitle>
          </DialogHeader>
          {adjustItem && (
            <div className="py-4 space-y-4">
              <div>
                <p className="font-medium">{adjustItem.nomMarque}</p>
                <p className="text-xs text-muted-foreground">Lot: {adjustItem.numLot} • Stock actuel: {adjustItem.quantite}</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Ajustement (+ pour ajouter, - pour retirer)</label>
                <Input type="number" value={adjustAmount || ""} onChange={e => setAdjustAmount(Number(e.target.value))} placeholder="Ex: -5 ou +10" />
              </div>
              <p className="text-sm text-muted-foreground">Nouveau stock final: <span className="font-bold text-foreground">{adjustItem.quantite + adjustAmount}</span></p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAdjustModalOpen(false)}>Annuler</Button>
            <Button onClick={handleAdjustStock} disabled={!adjustAmount}>Appliquer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
