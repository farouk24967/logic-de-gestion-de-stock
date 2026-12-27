export type ProductKind = "general" | "vetements" | "chaussures" | "aliment" | "electronique" | "voiture" | "moto"
  | "materiau" | "electrique" | "cosmetique" | "optique"
  | "livre" | "bijou" | "outil" | "piece" | "consommable" | "medical" | "agricole" | "animalerie" | "meuble" | "papier" | "equipement"

export type KindField = {
  key: string
  label: string
  type: "text" | "number" | "select" | "chips" | "date"
  options?: string[]
  placeholder?: string
  /** Champ natif du produit (date de péremption, lot) au lieu d'un attribut libre */
  core?: "expiry" | "lot"
}

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"]
const SHOE_SIZES = Array.from({ length: 14 }, (_, i) => String(35 + i)) // 35 → 48
const GENDER = ["Homme", "Femme", "Enfant", "Mixte"]
const CONDITION = ["Neuf", "Occasion"]

export const KINDS: { kind: ProductKind; label: string; icon: string; fields: KindField[] }[] = [
  { kind: "general", label: "Autre", icon: "📦", fields: [] },
  {
    kind: "vetements", label: "Vêtements", icon: "👕",
    fields: [
      { key: "genre", label: "Genre", type: "select", options: GENDER },
      { key: "tailles", label: "Tailles disponibles", type: "chips", options: SIZES },
      { key: "couleurs", label: "Couleurs", type: "text", placeholder: "Noir, Blanc…" },
      { key: "matiere", label: "Matière", type: "text", placeholder: "Coton, Lin…" },
      { key: "marque", label: "Marque", type: "text" },
    ],
  },
  {
    kind: "chaussures", label: "Chaussures", icon: "👟",
    fields: [
      { key: "genre", label: "Genre", type: "select", options: GENDER },
      { key: "pointures", label: "Pointures disponibles", type: "chips", options: SHOE_SIZES },
      { key: "couleurs", label: "Couleurs", type: "text" },
      { key: "matiere", label: "Matière", type: "text", placeholder: "Cuir, Textile…" },
      { key: "marque", label: "Marque", type: "text" },
    ],
  },
  {
    kind: "aliment", label: "Aliment", icon: "🍎",
    fields: [
      { key: "marque", label: "Marque", type: "text" },
      { key: "poids", label: "Poids / volume", type: "text", placeholder: "500 g, 1,5 L…" },
      { key: "conditionnement", label: "Vendu en", type: "select", options: ["Unité", "Pack", "Carton", "Caisse", "Palette"] },
      { key: "par_carton", label: "Unités par carton / pack", type: "number" },
      { key: "conservation", label: "Conservation", type: "select", options: ["Ambiant", "Frais", "Surgelé"] },
      { key: "origine", label: "Origine", type: "text" },
      { key: "expiry", label: "Date de péremption", type: "text", core: "expiry" },
      { key: "lot", label: "N° de lot", type: "text", core: "lot" },
    ],
  },
  {
    kind: "electronique", label: "Électronique", icon: "📱",
    fields: [
      { key: "marque", label: "Marque", type: "text" },
      { key: "modele", label: "Modèle", type: "text" },
      { key: "capacite", label: "Capacité / variante", type: "text", placeholder: "128 Go, 55 pouces…" },
      { key: "couleur", label: "Couleur", type: "text" },
      { key: "serie", label: "N° de série / IMEI", type: "text" },
      { key: "garantie", label: "Garantie (mois)", type: "number" },
      { key: "dateachat", label: "Date d'achat fournisseur", type: "date" },
      { key: "etat", label: "État", type: "select", options: CONDITION },
    ],
  },
  {
    kind: "voiture", label: "Voiture", icon: "🚗",
    fields: [
      { key: "marque", label: "Marque", type: "text", placeholder: "Renault, Toyota…" },
      { key: "modele", label: "Modèle", type: "text" },
      { key: "annee", label: "Année", type: "number" },
      { key: "kilometrage", label: "Kilométrage (km)", type: "number" },
      { key: "carburant", label: "Carburant", type: "select", options: ["Essence", "Diesel", "GPL", "Hybride", "Électrique"] },
      { key: "boite", label: "Boîte", type: "select", options: ["Manuelle", "Automatique"] },
      { key: "puissance", label: "Puissance (ch)", type: "number" },
      { key: "couleur", label: "Couleur", type: "text" },
      { key: "vin", label: "N° de châssis (VIN)", type: "text" },
      { key: "immatriculation", label: "Immatriculation", type: "text" },
      { key: "etat", label: "État", type: "select", options: CONDITION },
    ],
  },
  {
    kind: "moto", label: "Moto", icon: "🏍️",
    fields: [
      { key: "marque", label: "Marque", type: "text", placeholder: "Yamaha, Honda…" },
      { key: "modele", label: "Modèle", type: "text" },
      { key: "type", label: "Type", type: "select", options: ["Scooter", "Route", "Sport", "Cross", "Custom", "Quad"] },
      { key: "annee", label: "Année", type: "number" },
      { key: "cylindree", label: "Cylindrée (cc)", type: "number" },
      { key: "kilometrage", label: "Kilométrage (km)", type: "number" },
      { key: "couleur", label: "Couleur", type: "text" },
      { key: "vin", label: "N° de châssis (VIN)", type: "text" },
      { key: "etat", label: "État", type: "select", options: CONDITION },
    ],
  },
  {
    kind: "materiau", label: "Matériau de construction", icon: "🧱",
    fields: [
      { key: "marque", label: "Marque / fabricant", type: "text" },
      { key: "unite_vente", label: "Unité de vente", type: "select", options: ["Sac", "Pièce", "Tonne", "Mètre", "m²", "m³", "Palette", "Kg"] },
      { key: "unite_achat", label: "Unité d'achat", type: "select", options: ["Sac", "Pièce", "Tonne", "Mètre", "m²", "m³", "Palette", "Kg"] },
      { key: "conversion", label: "Conversion", type: "text", placeholder: "1 palette = 40 sacs" },
      { key: "prix_gros", label: "Prix de gros", type: "number" },
      { key: "palier", label: "Palier de gros (quantité mini)", type: "number" },
      { key: "depot", label: "Dépôt", type: "text" },
    ],
  },
  {
    kind: "electrique", label: "Fourniture électrique", icon: "💡",
    fields: [
      { key: "reference", label: "Référence technique", type: "text" },
      { key: "marque", label: "Marque", type: "text" },
      { key: "section", label: "Section / puissance", type: "text", placeholder: "2,5 mm², 10 W…" },
      { key: "vente", label: "Vendu", type: "select", options: ["Au mètre", "En bobine", "En rouleau", "À la pièce"] },
      { key: "longueur", label: "Longueur bobine (m)", type: "number" },
      { key: "emplacement", label: "Emplacement", type: "text" },
    ],
  },
  {
    kind: "cosmetique", label: "Parfum / cosmétique", icon: "💄",
    fields: [
      { key: "marque", label: "Marque", type: "text" },
      { key: "reference", label: "Référence", type: "text" },
      { key: "format", label: "Format", type: "text", placeholder: "50 ml, 100 ml…" },
      { key: "teinte", label: "Teinte", type: "text" },
      { key: "testeur", label: "Testeur (hors stock vendable)", type: "select", options: ["Non", "Oui"] },
      { key: "lot", label: "N° de lot", type: "text", core: "lot" },
      { key: "expiry", label: "Date de péremption", type: "text", core: "expiry" },
    ],
  },
  {
    kind: "optique", label: "Optique", icon: "👓",
    fields: [
      { key: "type", label: "Type", type: "select", options: ["Monture", "Lunettes de soleil", "Lentilles", "Accessoire"] },
      { key: "marque", label: "Marque", type: "text" },
      { key: "modele", label: "Modèle", type: "text" },
      { key: "couleur", label: "Couleur", type: "text" },
      { key: "taille", label: "Taille", type: "text" },
      { key: "correction", label: "Correction (lentilles)", type: "text" },
      { key: "lot", label: "N° de lot", type: "text", core: "lot" },
      { key: "expiry", label: "Date de péremption (lentilles)", type: "text", core: "expiry" },
    ],
  },
  {
    kind: "livre", label: "Livre", icon: "📖",
    fields: [
      { key: "auteur", label: "Auteur", type: "text" },
      { key: "editeur", label: "Éditeur", type: "text" },
      { key: "isbn", label: "ISBN", type: "text" },
      { key: "langue", label: "Langue", type: "select", options: ["Français", "Arabe", "Anglais", "Autre"] },
      { key: "annee", label: "Année d'édition", type: "number" },
      { key: "format", label: "Format", type: "select", options: ["Poche", "Grand format", "Beau livre", "Manuel scolaire"] },
    ],
  },
  {
    kind: "bijou", label: "Bijou", icon: "💍",
    fields: [
      { key: "type", label: "Type", type: "select", options: ["Bague", "Collier", "Bracelet", "Boucles d'oreilles", "Montre", "Autre"] },
      { key: "reference", label: "Référence", type: "text" },
      { key: "metal", label: "Métal", type: "select", options: ["Or 18 carats", "Or 24 carats", "Or 21 carats", "Argent 925", "Acier", "Plaqué or", "Autre"] },
      { key: "poids", label: "Poids (g)", type: "number" },
      { key: "pierre", label: "Pierre", type: "text", placeholder: "Diamant, Zircon…" },
      { key: "taille", label: "Taille / tour", type: "text" },
      { key: "genre", label: "Genre", type: "select", options: ["Femme", "Homme", "Enfant", "Mixte"] },
      { key: "certificat", label: "N° de certificat / poinçon / série", type: "text" },
      { key: "garantie", label: "Garantie (mois)", type: "number" },
    ],
  },
  {
    kind: "outil", label: "Outil / quincaillerie", icon: "🔧",
    fields: [
      { key: "reference", label: "Référence", type: "text" },
      { key: "marque", label: "Marque", type: "text" },
      { key: "dimension", label: "Dimension", type: "text", placeholder: "M8 × 40, 2 m…" },
      { key: "diametre", label: "Diamètre", type: "text", placeholder: "Ø 20, 1/2″…" },
      { key: "raccord", label: "Type de raccord", type: "text" },
      { key: "unite", label: "Unité de vente", type: "select", options: ["Pièce", "Lot", "Boîte", "Mètre", "Kg"] },
      { key: "matiere", label: "Matière", type: "text", placeholder: "Acier, Inox, PVC…" },
      { key: "usage", label: "Usage", type: "select", options: ["Professionnel", "Bricolage"] },
    ],
  },
  {
    kind: "piece", label: "Pièce détachée", icon: "⚙️",
    fields: [
      { key: "reference", label: "Référence fabricant", type: "text" },
      { key: "oem", label: "Référence OEM (origine)", type: "text" },
      { key: "alternatives", label: "Références alternatives", type: "text", placeholder: "Séparées par des virgules" },
      { key: "marque", label: "Marque / fabricant", type: "text" },
      { key: "compatibilite", label: "Compatible avec (marque, modèle, année, motorisation)", type: "text", placeholder: "Renault Clio 4 · 2013-2019 · 1.5 dCi…" },
      { key: "etat", label: "État", type: "select", options: ["Neuf", "Occasion", "Échange standard"] },
      { key: "emplacement", label: "Emplacement (rayon)", type: "text" },
    ],
  },
  {
    kind: "consommable", label: "Consommable", icon: "🧴",
    fields: [
      { key: "marque", label: "Marque", type: "text" },
      { key: "reference", label: "Référence", type: "text" },
      { key: "unite", label: "Unité", type: "select", options: ["Pièce", "Litre", "Kg", "Carton", "Boîte"] },
      { key: "conditionnement", label: "Conditionnement", type: "text", placeholder: "Bidon 5 L, carton de 12…" },
      { key: "lot", label: "N° de lot", type: "text", core: "lot" },
      { key: "expiry", label: "Date limite d'utilisation", type: "text", core: "expiry" },
    ],
  },
  {
    kind: "medical", label: "Matériel médical", icon: "🩺",
    fields: [
      { key: "fabricant", label: "Fabricant", type: "text" },
      { key: "reference", label: "Référence", type: "text" },
      { key: "lot", label: "N° de lot", type: "text", core: "lot" },
      { key: "expiry", label: "Date de péremption", type: "text", core: "expiry" },
      { key: "norme", label: "Norme / marquage", type: "select", options: ["CE", "ISO 13485", "FDA", "Autre"] },
      { key: "sterile", label: "Stérile", type: "select", options: ["Oui", "Non"] },
      { key: "enregistrement", label: "N° d'enregistrement (traçabilité)", type: "text" },
      { key: "conservation", label: "Conservation", type: "select", options: ["Ambiant", "Frais (2-8 °C)", "Congelé"] },
    ],
  },
  {
    kind: "agricole", label: "Produit agricole", icon: "🌱",
    fields: [
      { key: "famille", label: "Famille", type: "select", options: ["Semences", "Engrais", "Produit phytosanitaire", "Matériel", "Irrigation", "Aliment du bétail"] },
      { key: "variete", label: "Variété", type: "text" },
      { key: "poids", label: "Poids / volume", type: "text", placeholder: "25 kg, 1 L…" },
      { key: "germination", label: "Taux de germination (%)", type: "number" },
      { key: "lot", label: "N° de lot", type: "text", core: "lot" },
      { key: "expiry", label: "Date de validité", type: "text", core: "expiry" },
    ],
  },
  {
    kind: "animalerie", label: "Animalerie", icon: "🐾",
    fields: [
      { key: "espece", label: "Animal", type: "select", options: ["Chien", "Chat", "Oiseau", "Poisson", "Rongeur", "Autre"] },
      { key: "age", label: "Âge", type: "select", options: ["Chiot / Chaton", "Adulte", "Senior", "Tous âges"] },
      { key: "marque", label: "Marque", type: "text" },
      { key: "poids", label: "Poids / contenance", type: "text" },
      { key: "lot", label: "N° de lot", type: "text", core: "lot" },
      { key: "expiry", label: "Date d'expiration", type: "text", core: "expiry" },
    ],
  },
  {
    kind: "meuble", label: "Meuble", icon: "🪑",
    fields: [
      { key: "dimensions", label: "Dimensions (L × l × h)", type: "text" },
      { key: "matiere", label: "Matière", type: "text", placeholder: "Bois, Métal, Verre…" },
      { key: "couleur", label: "Couleur", type: "text" },
      { key: "montage", label: "Montage", type: "select", options: ["Livré monté", "À monter", "Installation incluse"] },
      { key: "garantie", label: "Garantie (mois)", type: "number" },
      { key: "delai", label: "Délai de livraison (jours)", type: "number" },
    ],
  },
  {
    kind: "papier", label: "Papier / encre / matière", icon: "🖨️",
    fields: [
      { key: "famille", label: "Famille", type: "select", options: ["Papier", "Encre / toner", "Plaque", "Reliure / finition", "Matière première"] },
      { key: "format", label: "Format", type: "text", placeholder: "A4, A3, 70×100…" },
      { key: "grammage", label: "Grammage (g/m²)", type: "number" },
      { key: "couleur", label: "Couleur", type: "text" },
      { key: "marque", label: "Marque / fournisseur", type: "text" },
    ],
  },
  {
    kind: "equipement", label: "Équipement / matériel", icon: "🏗️",
    fields: [
      { key: "marque", label: "Marque", type: "text" },
      { key: "modele", label: "Modèle", type: "text" },
      { key: "serie", label: "N° de série", type: "text" },
      { key: "etat", label: "État", type: "select", options: ["Neuf", "Bon", "À réviser", "Hors service"] },
      { key: "tarif", label: "Tarif de location / jour", type: "number" },
      { key: "maintenance", label: "Prochaine maintenance", type: "date" },
    ],
  },
]

export const kindDef = (k: ProductKind | undefined) => KINDS.find((x) => x.kind === (k || "general")) ?? KINDS[0]

/** Résumé court des attributs clés d'un produit, pour la liste (ex. « Tailles : S, M, L »). */
export function kindSummary(kind: ProductKind | undefined, attrs: Record<string, string> | undefined): string {
  if (!attrs) return ""
  const pick = (keys: string[]) => keys.map((k) => attrs[k]).filter(Boolean)
  switch (kind) {
    case "vetements": return [attrs.tailles && `Tailles : ${attrs.tailles.split(",").join(", ")}`, attrs.couleurs].filter(Boolean).join(" · ")
    case "chaussures": return [attrs.pointures && `Pointures : ${attrs.pointures.split(",").join(", ")}`, attrs.couleurs].filter(Boolean).join(" · ")
    case "voiture": return [...pick(["marque", "modele", "annee"]), attrs.kilometrage && `${attrs.kilometrage} km`].filter(Boolean).join(" · ")
    case "moto": return [...pick(["marque", "modele", "annee"]), attrs.cylindree && `${attrs.cylindree} cc`].filter(Boolean).join(" · ")
    case "aliment": return pick(["marque", "poids"]).join(" · ")
    case "electronique": return pick(["marque", "modele"]).join(" · ")
    default: return pick(["marque", "reference", "auteur", "metal", "espece", "famille", "dimensions"]).join(" · ")
  }
}
