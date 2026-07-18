"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { BrowserMultiFormatReader } from "@zxing/library"
import { Scan, Camera, Loader2, X, Smartphone } from "lucide-react"

type ScannerProps = {
  onScan: (code: string) => void
  onError?: (err: string) => void
  placeholder?: string
  autoFocus?: boolean
  listening?: boolean
}

export function ScannerInput({ onScan, placeholder = "Scannez ou tapez un code...", autoFocus = true }: { onScan: (code: string) => void; placeholder?: string; autoFocus?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState("")

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  const handleChange = (val: string) => {
    setValue(val)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && value.trim()) {
      onScan(value.trim())
      setValue("")
    }
  }

  return (
    <div className="relative">
      <Scan className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full h-10 pl-10 pr-4 rounded-xl border bg-background/50 focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
      />
    </div>
  )
}

export function ScannerWebcam({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [status, setStatus] = useState<"initializing" | "scanning" | "found" | "error">("initializing")
  const [errorMsg, setErrorMsg] = useState("")
  const readerRef = useRef<BrowserMultiFormatReader | null>(null)

  useEffect(() => {
    const reader = new BrowserMultiFormatReader()
    readerRef.current = reader

    reader
      .decodeOnceFromVideoDevice(undefined, videoRef.current!)
      .then((result) => {
        setStatus("found")
        const code = result.getText()
        setTimeout(() => {
          onScan(code)
          reader.reset()
        }, 500)
      })
      .catch((err) => {
        setStatus("error")
        setErrorMsg(err?.message || "Erreur d'accès à la caméra")
        reader.reset()
      })

    return () => {
      reader.reset()
    }
  }, [onScan])

  const handleRetry = () => {
    setStatus("initializing")
    const reader = new BrowserMultiFormatReader()
    readerRef.current = reader
    reader
      .decodeOnceFromVideoDevice(undefined, videoRef.current!)
      .then((result) => {
        setStatus("found")
        const code = result.getText()
        setTimeout(() => {
          onScan(code)
          reader.reset()
        }, 500)
      })
      .catch((err) => {
        setStatus("error")
        setErrorMsg(err?.message || "Erreur d'accès à la caméra")
        reader.reset()
      })
  }

  return (
    <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-w-md mx-auto">
      <video ref={videoRef} className="w-full h-full object-cover" />

      {status === "initializing" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white gap-2">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-sm">Initialisation de la caméra...</p>
        </div>
      )}

      {status === "scanning" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-48 h-1 bg-primary/50 rounded-full animate-pulse" />
        </div>
      )}

      {status === "found" && (
        <div className="absolute inset-0 flex items-center justify-center bg-green-500/20">
          <div className="h-16 w-16 rounded-full bg-green-500 flex items-center justify-center">
            <Scan className="h-8 w-8 text-white" />
          </div>
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white gap-2 p-4">
          <p className="text-sm text-center text-red-300">{errorMsg}</p>
          <div className="flex gap-2">
            <button
              onClick={handleRetry}
              className="px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 text-white text-sm font-medium transition-colors"
            >
              Réessayer
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {status === "scanning" && (
        <button
          onClick={() => { readerRef.current?.reset(); onClose() }}
          className="absolute top-2 right-2 h-8 w-8 rounded-full bg-black/50 flex items-center justify-center text-white hover:bg-black/70 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

export function useScanner() {
  const bufferRef = useRef("")
  const lastTimeRef = useRef(0)

  const startListening = useCallback((onScan: (code: string) => void) => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return

      if (e.key === "Enter") {
        const code = bufferRef.current.trim()
        if (code) {
          onScan(code)
          bufferRef.current = ""
        }
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        bufferRef.current += e.key
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  return { startListening }
}
