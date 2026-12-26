import type { BusinessType, FeatureKey } from "./store"

export type Preset = {
  id: string
  label: string
  tagline: string
  emoji: string
  modules: BusinessType[]
  /** Options utiles à ce métier (les autres sont masquées, réactivables dans Paramètres) */
  features: FeatureKey[]
  categories: string[]
}

export const PRESETS: Preset[] = [
  { id: "librairie", label: "Librairies et papeteries", tagline: "Références, achats, ventes", emoji: "📚", modules: ["retail"], features: ["etiquettes", "inventaire", "credits", "aide"],
    categories: ["Livres", "Papeterie & Bureau", "Fournitures scolaires", "Jouets & Jeux", "Cadeaux"] },
  { id: "quincaillerie", label: "Quincailleries", tagline: "Très grand catalogue et références", emoji: "🔧", modules: ["retail"], features: ["etiquettes", "inventaire", "credits", "aide"],
    categories: ["Outillage", "Visserie & Boulonnerie", "Électricité", "Plomberie", "Peinture", "Bricolage & Quincaillerie"] },
  { id: "bijouterie", label: "Bijouteries", tagline: "Articles uniques, références et valeur", emoji: "💍", modules: ["retail"], features: ["etiquettes", "inventaire", "credits", "aide"],
    categories: ["Bagues", "Colliers", "Bracelets", "Boucles d'oreilles", "Montres", "Or", "Argent"] },
  { id: "sport", label: "Magasins de sport", tagline: "Tailles, modèles, équipement", emoji: "⚽", modules: ["retail"], features: ["etiquettes", "inventaire", "aide"],
    categories: ["Vêtements", "Chaussures", "Équipement", "Fitness", "Camping", "Sport & Loisirs"] },
  { id: "grossiste", label: "Grossistes alimentaires", tagline: "Lots, dates, fournisseurs", emoji: "🛒", modules: ["retail", "logistics"], features: ["peremption", "inventaire", "credits", "etiquettes", "aide"],
    categories: ["Alimentation", "Boissons", "Produits laitiers", "Épicerie sèche", "Conserves", "Produits d'entretien"] },
  { id: "laboratoire", label: "Laboratoires et ateliers", tagline: "Consommables, pièces et matériel", emoji: "🔬", modules: ["industrial"], features: ["peremption", "inventaire", "etiquettes", "aide"],
    categories: ["Consommables", "Pièces", "Matériel", "Réactifs", "Outillage"] },
  { id: "maintenance", label: "Entreprises de maintenance", tagline: "Pièces détachées et consommables", emoji: "🛠️", modules: ["industrial", "logistics"], features: ["inventaire", "etiquettes", "credits", "aide"],
    categories: ["Pièces détachées", "Consommables", "Outillage", "Lubrifiants", "Filtres"] },
  { id: "ecommerce", label: "Boutiques e-commerce", tagline: "Stock, commandes et retours", emoji: "📦", modules: ["retail", "ecommerce"], features: ["etiquettes", "inventaire", "aide"],
    categories: ["Mode", "Électronique", "Maison & Cuisine", "Hygiène & Beauté", "Accessoires"] },
  { id: "distribution", label: "Agences de distribution", tagline: "Clients, produits, tarifs et livraisons", emoji: "🚚", modules: ["logistics", "retail"], features: ["credits", "inventaire", "etiquettes", "aide"],
    categories: ["Produits", "Emballages", "Consignes", "Promotions"] },
  { id: "restaurant", label: "Restaurants et cafés", tagline: "Menu, tables, ingrédients", emoji: "🍽️", modules: ["restaurant"], features: ["peremption", "inventaire", "aide"],
    categories: ["Plats", "Boissons", "Desserts", "Ingrédients"] },
  { id: "pharmacie", label: "Pharmacies", tagline: "Médicaments, lots, péremption", emoji: "💊", modules: ["pharma"], features: ["peremption", "inventaire", "etiquettes", "aide"],
    categories: ["Pharmacie & Santé", "Hygiène & Beauté", "Bébé & Puériculture"] },
  { id: "commerce", label: "Autre commerce", tagline: "Boutique généraliste", emoji: "🏪", modules: ["retail"], features: ["etiquettes", "credits", "peremption", "inventaire", "aide"],
    categories: ["Électronique", "Vêtements", "Alimentation", "Accessoires"] },
]

const ALL_FEATURES: FeatureKey[] = ["etiquettes", "credits", "peremption", "inventaire", "aide"]

/** Combine les métiers choisis : modules, options utiles et catégories (sans doublon). */
export function combine(ids: string[]) {
  const chosen = PRESETS.filter((p) => ids.includes(p.id))
  const modules = [...new Set(chosen.flatMap((p) => p.modules))] as BusinessType[]
  const on = new Set(chosen.flatMap((p) => p.features))
  const features = Object.fromEntries(ALL_FEATURES.map((f) => [f, on.has(f)])) as Partial<Record<FeatureKey, boolean>>
  const categories = [...new Set(chosen.flatMap((p) => p.categories))]
  return { modules, features, categories }
}
