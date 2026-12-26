/** Catégories proposées au commerçant (il choisit celles dont il a besoin dans « Choisir mes catégories »). */
export const PRESET_CATEGORIES: { name: string; color: string }[] = [
  { name: "Livres", color: "#a855f7" },
  { name: "Chaussures", color: "#0ea5e9" },
  { name: "Vêtements", color: "#ec4899" },
  { name: "Électroménager", color: "#f97316" },
  { name: "Téléphonie & Informatique", color: "#6366f1" },
  { name: "Électronique", color: "#14b8a6" },
  { name: "Fournitures scolaires", color: "#eab308" },
  { name: "Papeterie & Bureau", color: "#84cc16" },
  { name: "Bébé & Puériculture", color: "#f472b6" },
  { name: "Hygiène & Beauté", color: "#d946ef" },
  { name: "Jouets & Jeux", color: "#f43f5e" },
  { name: "Auto & Moto", color: "#64748b" },
  { name: "Bricolage & Quincaillerie", color: "#78716c" },
  { name: "Sport & Loisirs", color: "#10b981" },
  { name: "Animaux", color: "#a16207" },
  { name: "Pharmacie & Santé", color: "#ef4444" },
  { name: "Maison & Cuisine", color: "#06b6d4" },
  { name: "Alimentation", color: "#22c55e" },
]

export const normCat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase()
