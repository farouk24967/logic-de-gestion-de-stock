"use client"

import { useEffect, useId, useRef, useState } from "react"
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode"
import { Loader2, X, CameraOff, RefreshCw } from "lucide-react"

const FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
]

type Props = {
  /** Appelé avec le texte décodé. */
  onScan: (code: string) => void
  /** Appelé quand l'utilisateur ferme le scanner. */
  onClose?: () => void
  /**
   * false (défaut) : un seul scan, puis plus aucun appel (le parent ferme le scanner).
   * true : la caméra reste ouverte et chaque scan est transmis (caisse).
   */
  continuous?: boolean
  /** En mode continu, délai avant d'accepter à nouveau le même code. */
  cooldownMs?: number
  className?: string
}

function describeError(err: unknown): string {
  const name = (err as { name?: string })?.name ?? ""
  const message = (err as { message?: string })?.message ?? String(err ?? "")
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "La caméra n'est accessible qu'en HTTPS (ou sur localhost)."
  }
  if (name === "NotAllowedError" || /permission|denied/i.test(message)) {
    return "Accès à la caméra refusé. Autorisez la caméra dans votre navigateur puis réessayez."
  }
  if (name === "NotFoundError" || /no camera|not found|requested device/i.test(message)) {
    return "Aucune caméra détectée sur cet appareil."
  }
  if (name === "NotReadableError") {
    return "La caméra est utilisée par une autre application."
  }
  return message || "Impossible de démarrer la caméra."
}

export function CameraScanner({ onScan, onClose, continuous = false, cooldownMs = 1500, className = "" }: Props) {
  const elementId = `camera-scanner-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting")
  const [errorMsg, setErrorMsg] = useState("")
  const [attempt, setAttempt] = useState(0)

  // Toujours appeler la dernière version des callbacks sans redémarrer la caméra.
  const onScanRef = useRef(onScan)
  const cooldownRef = useRef(cooldownMs)
  useEffect(() => {
    onScanRef.current = onScan
    cooldownRef.current = cooldownMs
  })

  useEffect(() => {
    let cancelled = false
    let handled = false
    let last = { code: "", at: 0 }

    const scanner = new Html5Qrcode(elementId, {
      verbose: false,
      formatsToSupport: FORMATS,
      useBarCodeDetectorIfSupported: true,
    })

    const config = {
      fps: 10,
      // Zone large : lit aussi bien les QR codes que les codes-barres.
      qrbox: (w: number, h: number) => {
        const width = Math.max(150, Math.floor(w * 0.85))
        const height = Math.max(100, Math.min(Math.floor(h * 0.7), Math.floor(width * 0.65)))
        return { width, height }
      },
    }

    const onDecode = (text: string) => {
      const code = text.trim()
      if (!code || cancelled) return
      if (continuous) {
        const now = Date.now()
        if (code === last.code && now - last.at < cooldownRef.current) return
        last = { code, at: now }
        onScanRef.current(code)
      } else {
        if (handled) return
        handled = true
        onScanRef.current(code)
      }
    }

    const stop = async () => {
      try { if (scanner.isScanning) await scanner.stop() } catch { /* déjà arrêté */ }
      try { scanner.clear() } catch { /* élément déjà retiré */ }
    }

    const startPromise = (async () => {
      try {
        try {
          await scanner.start({ facingMode: "environment" }, config, onDecode, () => {})
        } catch (first) {
          // Pas de caméra arrière (ordinateur) : on prend la première caméra disponible.
          const cameras = await Html5Qrcode.getCameras().catch(() => [])
          if (cameras.length === 0) throw first
          await scanner.start(cameras[0].id, config, onDecode, () => {})
        }
        if (!cancelled) setStatus("scanning")
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(describeError(err))
          setStatus("error")
        }
      }
    })()

    return () => {
      cancelled = true
      void startPromise.then(stop)
    }
  }, [elementId, continuous, attempt])

  const retry = () => {
    setStatus("starting")
    setErrorMsg("")
    setAttempt((n) => n + 1)
  }

  return (
    <div className={`relative rounded-xl overflow-hidden bg-black ${className}`}>
      <div id={elementId} className="w-full min-h-[220px]" />

      {status === "starting" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-white">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-sm">Démarrage de la caméra…</p>
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 p-4 text-white">
          <CameraOff className="h-8 w-8 text-red-300" />
          <p className="text-center text-sm text-red-200">{errorMsg}</p>
          <div className="flex gap-2">
            <button onClick={retry} className="flex items-center gap-1 rounded-lg bg-white/20 px-4 py-2 text-sm font-medium hover:bg-white/30">
              <RefreshCw className="h-4 w-4" />Réessayer
            </button>
            {onClose && (
              <button onClick={onClose} className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium hover:bg-white/20">Fermer</button>
            )}
          </div>
        </div>
      )}

      {status === "scanning" && (
        <p className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-xs text-white/80 drop-shadow">
          Placez le QR code ou le code-barres dans le cadre
        </p>
      )}

      {onClose && status !== "error" && (
        <button
          onClick={onClose}
          aria-label="Fermer la caméra"
          className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
