import { KINDS, type ProductKind } from "./product-kinds"
import { combine, presetIds } from "./business-presets"
import type { StoreSettings } from "./store"

/** Types de produit proposés pour ce commerce (tous si aucun métier n'est choisi). Le type déjà utilisé par un produit reste toujours disponible. */
export function allowedKinds(settings: Pick<StoreSettings, "preset"> | undefined, keep?: ProductKind) {
  const ids = presetIds(settings)
  if (ids.length === 0) return KINDS
  const kinds = new Set<ProductKind>(combine(ids).kinds)
  if (keep) kinds.add(keep)
  // l'ordre suit celui des métiers choisis
  const order = combine(ids).kinds
  const list = KINDS.filter((k) => kinds.has(k.kind))
  return list.sort((a, b) => (order.indexOf(a.kind) + 1 || 99) - (order.indexOf(b.kind) + 1 || 99))
}
