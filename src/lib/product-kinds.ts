export type ProductKind = "general" | "vetements" | "chaussures" | "aliment" | "electronique" | "voiture" | "moto"

export type KindField = {
  key: string
  label: string
  type: "text" | "number" | "select" | "chips"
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
      { key: "serie", label: "N° de série / IMEI", type: "text" },
      { key: "garantie", label: "Garantie (mois)", type: "number" },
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
    default: return ""
  }
}
