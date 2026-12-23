/** Réduit une image (max 480 px, JPEG 70 %) : ~20-40 Ko au lieu de plusieurs Mo, pour économiser le quota. */
export async function compressImage(file: Blob, max = 480, quality = 0.7): Promise<string> {
  const bmp = await createImageBitmap(file)
  const ratio = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const w = Math.max(1, Math.round(bmp.width * ratio))
  const h = Math.max(1, Math.round(bmp.height * ratio))
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("canvas indisponible")
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return canvas.toDataURL("image/jpeg", quality)
}

/** Recompresse une image déjà stockée en data URL ; renvoie l'originale si le gain est nul ou en cas d'échec. */
export async function recompressDataUrl(url: string): Promise<string> {
  if (!url.startsWith("data:image/")) return url
  try {
    const blob = await (await fetch(url)).blob()
    const out = await compressImage(blob)
    return out.length < url.length ? out : url
  } catch {
    return url
  }
}
