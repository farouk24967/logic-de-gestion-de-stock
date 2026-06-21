/**
 * Référentiel des médicaments enregistrés en Algérie
 * Chargement dynamique et recherche rapide par nom, DCI ou code
 */

export type MedicamentRef = {
  id: number
  numEnregistrement: string
  code: string
  dci: string
  nomMarque: string
  forme: string
  dosage: string
  conditionnement: string
  liste: string | null
  p1: string | null
  p2: string | null
  laboratoire: string
  pays: string
  dateEnregistrement: string
  type: string
  statut: string
  dureeStabilite: string | null
  prix: string | null
  remboursement: string | null
}

let _cache: MedicamentRef[] | null = null

/**
 * Charge le référentiel depuis le fichier JSON statique.
 * Le résultat est mis en cache pour les appels suivants.
 */
export async function loadMedicaments(): Promise<MedicamentRef[]> {
  if (_cache) return _cache
  try {
    const data = await import("@/data/medicaments-dz.json")
    _cache = data.default as MedicamentRef[]
    return _cache
  } catch (e) {
    console.error("Erreur chargement référentiel médicaments:", e)
    return []
  }
}

/**
 * Recherche dans le référentiel par nom de marque, DCI, code ou laboratoire.
 * Retourne les résultats triés par pertinence (match exact en premier).
 */
export function searchMedicaments(
  query: string,
  data: MedicamentRef[],
  limit = 50
): MedicamentRef[] {
  if (!query || query.trim().length < 2) return data.slice(0, limit)

  const q = query.toLowerCase().trim()
  const terms = q.split(/\s+/)

  const scored = data
    .map((med) => {
      const nomMarque = (med.nomMarque || "").toLowerCase()
      const dci = (med.dci || "").toLowerCase()
      
      const fields = [
        nomMarque,
        dci,
        (med.code || "").toLowerCase(),
        (med.laboratoire || "").toLowerCase(),
        (med.forme || "").toLowerCase(),
        (med.dosage || "").toLowerCase(),
      ]

      let score = 0

      // Exact match on brand name = highest score
      if (nomMarque === q) score += 100
      // Starts with query
      if (nomMarque.startsWith(q)) score += 50
      if (dci.startsWith(q)) score += 40

      // Each term found in any field adds points
      for (const term of terms) {
        for (const field of fields) {
          if (field.includes(term)) {
            score += 10
            break
          }
        }
      }

      return { med, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  return scored.map((s) => s.med)
}

/**
 * Recherche un médicament par son ID
 */
export function findMedicamentById(
  id: number,
  data: MedicamentRef[]
): MedicamentRef | undefined {
  return data.find((m) => m.id === id)
}

/**
 * Retourne les formes uniques (COMP., SIROP, etc.)
 */
export function getFormesUniques(data: MedicamentRef[]): string[] {
  const formes = new Set(data.map((m) => m.forme))
  return Array.from(formes).sort()
}

/**
 * Retourne les DCI uniques
 */
export function getDCIUniques(data: MedicamentRef[]): string[] {
  const dcis = new Set(data.map((m) => m.dci))
  return Array.from(dcis).sort()
}

/**
 * Parse le prix depuis le champ texte (ex: "PCSU 78,90 DA" → 78.90)
 */
export function parsePrix(prixStr: string | null): number | null {
  if (!prixStr) return null
  // Match patterns like "PCSU 78,90 DA" or "FOB 1,21 €"
  const match = prixStr.match(/([\d\s]+[,.][\d]+)/)
  if (!match) return null
  return parseFloat(match[1].replace(/\s/g, "").replace(",", "."))
}
