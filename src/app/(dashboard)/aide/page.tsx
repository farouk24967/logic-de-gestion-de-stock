"use client"

import { MessageCircle, Mail, Clock } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SUPPORT } from "@/lib/support"

const GUIDES: { title: string; steps: string[] }[] = [
  { title: "Ajouter un produit", steps: ["Menu Produits → Ajouter, ou bouton Smart Scan.", "Smart Scan : scannez le code-barres ou photographiez le produit, la fiche se préremplit.", "Vérifiez le nom, indiquez le prix et le stock, puis enregistrez."] },
  { title: "Vendre à la caisse", steps: ["Menu Point de Vente.", "Scannez les articles avec la caméra ou cherchez-les par nom.", "Choisissez le paiement, validez, puis téléchargez ou imprimez le bon (PDF/PNG)."] },
  { title: "Imprimer des étiquettes", steps: ["Menu Étiquettes.", "Saisissez le nombre d'étiquettes par produit.", "Cliquez sur « Générer les codes manquants » si besoin, puis Imprimer."] },
  { title: "Suivre un crédit client ou une dette fournisseur", steps: ["Menu Crédits & dettes.", "« Vente à crédit » ajoute au montant dû, « Encaisser » le diminue.", "Cliquez sur le nom pour voir l'historique."] },
  { title: "Faire l'inventaire", steps: ["Menu Inventaire, imprimez la feuille de comptage.", "Saisissez les quantités comptées : les écarts s'affichent.", "Cliquez sur « Appliquer les écarts » pour corriger le stock (un historique est conservé)."] },
  { title: "Suivre les péremptions", steps: ["Menu Péremption.", "Renseignez la date (et le lot) de chaque produit.", "Les produits périmés ou proches de la date sont mis en avant."] },
  { title: "Utiliser sur PC et téléphone", steps: ["Connectez-vous avec le même compte sur les deux appareils.", "Les changements se synchronisent en quelques secondes (internet requis).", "Hors ligne, tout est enregistré puis envoyé au retour du réseau."] },
  { title: "Libérer de l'espace", steps: ["Menu Stockage : voyez votre consommation.", "« Optimiser les images » réduit les anciennes photos.", "Supprimez les produits et images inutiles."] },
]

export default function AidePage() {
  const wa = SUPPORT.whatsapp.replace(/\D/g, "")
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Aide et formation</h1>
        <p className="text-sm text-muted-foreground">Guides pas à pas pour prendre en main Inventra.</p>
      </div>

      <Card className="bg-card/50">
        <CardHeader><CardTitle>Guides</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {GUIDES.map((g) => (
            <details key={g.title} className="rounded-lg border p-3 group">
              <summary className="cursor-pointer font-medium text-sm">{g.title}</summary>
              <ol className="list-decimal pl-5 mt-2 space-y-1 text-sm text-muted-foreground">
                {g.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
            </details>
          ))}
        </CardContent>
      </Card>

      <Card className="bg-card/50">
        <CardHeader><CardTitle>Support</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {wa && <a className="flex items-center gap-2 text-primary hover:underline" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp : +{wa}</a>}
          {SUPPORT.email && <a className="flex items-center gap-2 text-primary hover:underline" href={`mailto:${SUPPORT.email}`}><Mail size={16} />{SUPPORT.email}</a>}
          {SUPPORT.hours && <p className="flex items-center gap-2 text-muted-foreground"><Clock size={16} />{SUPPORT.hours}</p>}
          {!wa && !SUPPORT.email && <p className="text-muted-foreground">Contactez votre administrateur Inventra pour toute question.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
