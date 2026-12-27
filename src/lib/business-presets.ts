import type { BusinessType, FeatureKey, ExtraModule } from "./store"
import type { ProductKind } from "./product-kinds"

export type Preset = {
  id: string
  label: string
  tagline: string
  emoji: string
  modules: BusinessType[]
  /** Options utiles à ce métier (les autres sont masquées, réactivables dans Paramètres) */
  features: FeatureKey[]
  /** Modules propres : réparations/interventions, location */
  extras: ExtraModule[]
  /** Types de produit proposés (le reste n'apparaît pas) */
  kinds: ProductKind[]
  categories: string[]
  /** Ce que le logiciel active pour ce métier (affiché au récapitulatif) */
  highlights: string[]
}

/** Le client choisit entre MIN et MAX métiers (une seule fois, modifiable dans Paramètres). */
export const MIN_PRESETS = 1
export const MAX_PRESETS = 7

export const PRESETS: Preset[] = [
  { id: "informatique", label: "Informatique, téléphonie et TV", tagline: "Téléphones, ordinateurs, TV, audio, accessoires", emoji: "📱", modules: ["retail"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: ["interventions"], kinds: ["electronique", "general"],
    categories: ["Téléphones", "Ordinateurs", "Tablettes", "TV & Audio", "Composants", "Accessoires"],
    highlights: ["Marque, modèle, capacité, couleur et variante", "IMEI / numéro de série et garantie", "Suivi SAV et appareils confiés"] },
  { id: "auto", label: "Pièces automobiles", tagline: "Pièces détachées, accessoires, consommables", emoji: "🚗", modules: ["retail"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: [], kinds: ["piece", "consommable", "general"],
    categories: ["Moteur", "Freinage", "Filtres", "Éclairage", "Batteries", "Huiles & lubrifiants", "Accessoires auto"],
    highlights: ["Références OEM et alternatives", "Compatibilité marque, modèle, année, motorisation", "Recherche par référence ou véhicule"] },
  { id: "meubles", label: "Meubles, électroménager et mobilier de bureau", tagline: "Variantes, livraison, acomptes", emoji: "🛋️", modules: ["retail", "logistics"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: ["interventions"], kinds: ["meuble", "electronique", "general"],
    categories: ["Salons", "Chambres", "Cuisines", "Électroménager", "Mobilier de bureau", "Décoration"],
    highlights: ["Dimensions, matière, couleur, montage", "Commandes, acomptes et reliquats (Crédits)", "Livraisons et stock magasin / entrepôt"] },
  { id: "construction", label: "Matériaux de construction", tagline: "Vente en gros et détail, chantier", emoji: "🧱", modules: ["retail", "logistics"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: [], kinds: ["materiau", "outil", "general"],
    categories: ["Ciment & liants", "Briques & parpaings", "Fer & acier", "Carrelage", "Peinture", "Isolation", "Sanitaire"],
    highlights: ["Unités sac, tonne, m, m², m³, palette", "Conversions et paliers de gros", "Stock par dépôt et livraisons chantier"] },
  { id: "mode", label: "Vêtements, chaussures et sport", tagline: "Tailles, pointures, collections", emoji: "👕", modules: ["retail"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: [], kinds: ["vetements", "chaussures", "general"],
    categories: ["Homme", "Femme", "Enfant", "Chaussures", "Sport", "Accessoires"],
    highlights: ["Tailles, pointures, couleurs, marque, matière", "Pas de dates de péremption ni de produits hors sujet", "Étiquettes code-barres par article"] },
  { id: "beaute", label: "Parfumeries et cosmétiques", tagline: "Marques, formats, lots, testeurs", emoji: "💄", modules: ["retail"],
    features: ["etiquettes", "inventaire", "peremption", "credits", "aide"], extras: [], kinds: ["cosmetique", "general"],
    categories: ["Parfums", "Soins visage", "Maquillage", "Cheveux", "Hygiène & Beauté"],
    highlights: ["Marque, format, teinte, référence", "Lots, dates de péremption et alertes", "Testeurs séparés du stock vendable"] },
  { id: "librairie", label: "Librairies et papeteries", tagline: "ISBN, auteurs, fournitures, rentrée scolaire", emoji: "📚", modules: ["retail"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: [], kinds: ["livre", "papier", "general"],
    categories: ["Livres", "Manuels scolaires", "Fournitures scolaires", "Papeterie & Bureau", "Cadeaux"],
    highlights: ["ISBN, auteur, éditeur, édition", "Fournitures et références multiples", "Recherche par titre, ISBN, auteur"] },
  { id: "grossiste", label: "Grossistes alimentaires et boissons", tagline: "Lots, dates, cartons, palettes", emoji: "🛒", modules: ["retail", "logistics"],
    features: ["peremption", "inventaire", "credits", "etiquettes", "aide"], extras: [], kinds: ["aliment", "general"],
    categories: ["Épicerie sèche", "Boissons", "Produits laitiers", "Conserves", "Huiles & sucres", "Produits d'entretien"],
    highlights: ["Lots, dates de péremption et alertes", "Vente à l'unité, au pack, au carton, à la palette", "Livraisons et stock par dépôt"] },
  { id: "quincaillerie", label: "Quincailleries, électricité et plomberie", tagline: "Très grand catalogue, câbles, raccords", emoji: "🔧", modules: ["retail"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: [], kinds: ["outil", "electrique", "general"],
    categories: ["Outillage", "Visserie & Boulonnerie", "Électricité", "Câbles", "Éclairage", "Plomberie", "Peinture"],
    highlights: ["Références, dimensions, diamètres, matériaux", "Câbles au mètre, en bobine ou en rouleau", "Prix de gros et détail, emplacements"] },
  { id: "ecommerce", label: "Boutiques e-commerce", tagline: "Stock, commandes et retours", emoji: "📦", modules: ["retail", "ecommerce"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: [], kinds: ["vetements", "chaussures", "electronique", "cosmetique", "general"],
    categories: ["Mode", "Électronique", "Maison", "Beauté", "Accessoires"],
    highlights: ["Canaux de vente (site, réseaux, marketplace)", "Règles de réapprovisionnement", "Fiches clients et livraison"] },
  { id: "bijouterie", label: "Bijouteries, horlogeries et optique", tagline: "Articles uniques, valeur, garanties", emoji: "💍", modules: ["retail"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: ["interventions"], kinds: ["bijou", "optique", "general"],
    categories: ["Bagues", "Colliers", "Bracelets", "Montres", "Lunettes", "Lentilles", "Or", "Argent"],
    highlights: ["Métal, poids, pierre, taille, certificat", "Montures et lentilles (correction, péremption)", "Réparations et commandes spéciales"] },
  { id: "atelier", label: "Ateliers de réparation et maintenance", tagline: "Prise en charge, devis, pièces, interventions", emoji: "🛠️", modules: ["retail", "industrial"],
    features: ["etiquettes", "inventaire", "credits", "aide"], extras: ["interventions"], kinds: ["piece", "consommable", "equipement", "general"],
    categories: ["Pièces détachées", "Consommables", "Outillage", "Équipements clients"],
    highlights: ["Fiche de prise en charge : client, appareil, n° de série", "Devis → en cours → terminé → livré", "Pièces retirées du stock, coût et montant facturé"] },
  { id: "medical", label: "Matériel médical et pharmacies", tagline: "Lots, péremption, traçabilité", emoji: "🩺", modules: ["pharma"],
    features: ["peremption", "inventaire", "etiquettes", "aide"], extras: [], kinds: ["medical", "general"],
    categories: ["Consommables médicaux", "Équipements", "Orthopédie", "Pharmacie & Santé", "Hygiène & Beauté"],
    highlights: ["Fabricant, référence, lot, norme, n° d'enregistrement", "Dates de péremption et alertes", "Module pharmacie (médicaments, lots)"] },
  { id: "agricole", label: "Fournitures agricoles et animaleries", tagline: "Semences, aliments, lots, saison", emoji: "🌱", modules: ["retail"],
    features: ["peremption", "inventaire", "credits", "etiquettes", "aide"], extras: [], kinds: ["agricole", "animalerie", "outil", "general"],
    categories: ["Semences", "Engrais", "Phytosanitaires", "Irrigation", "Alimentation animale", "Chiens & chats", "Oiseaux & poissons"],
    highlights: ["Culture, variété, marque, conditionnement", "Lots, dates de validité et alertes", "Catégories par espèce et usage"] },
  { id: "location", label: "Location de matériel", tagline: "Réservations, sorties, retours, maintenance", emoji: "🏗️", modules: ["retail"],
    features: ["inventaire", "credits", "etiquettes", "aide"], extras: ["location"], kinds: ["equipement", "general"],
    categories: ["Outils", "Machines", "Matériel événementiel", "Échafaudages"],
    highlights: ["Équipements avec numéro de série et état", "Réservations sans chevauchement", "Cautions, retards, retours et maintenance"] },
  { id: "commerce", label: "Autre commerce", tagline: "Boutique généraliste", emoji: "🏪", modules: ["retail"],
    features: ["etiquettes", "credits", "inventaire", "aide"], extras: [], kinds: ["general", "vetements", "chaussures", "electronique", "aliment"],
    categories: ["Électronique", "Vêtements", "Alimentation", "Accessoires"],
    highlights: ["Commerce généraliste", "Tout reste modifiable dans Paramètres"] },
]

const ALL_FEATURES: FeatureKey[] = ["etiquettes", "credits", "peremption", "inventaire", "aide"]

/** Combine les métiers choisis : modules, options, modules propres, types de produit et catégories (sans doublon). */
export function combine(ids: string[]) {
  const chosen = ids.map((id) => PRESETS.find((p) => p.id === id)).filter((p): p is Preset => !!p) // dans l'ordre du choix
  const modules = [...new Set(chosen.flatMap((p) => p.modules))] as BusinessType[]
  const on = new Set(chosen.flatMap((p) => p.features))
  const features = Object.fromEntries(ALL_FEATURES.map((f) => [f, on.has(f)])) as Partial<Record<FeatureKey, boolean>>
  const extras = [...new Set(chosen.flatMap((p) => p.extras))] as ExtraModule[]
  const kinds = [...new Set(chosen.flatMap((p) => p.kinds))] as ProductKind[]
  const categories = [...new Set(chosen.flatMap((p) => p.categories))]
  return { modules, features, extras, kinds, categories }
}

export const presetIds = (s: { preset?: string } | undefined): string[] => (s?.preset ? s.preset.split(",").filter(Boolean) : [])
