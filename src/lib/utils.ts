import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import QRCode from "qrcode"
import type { Product } from "./store"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function ean13CheckDigit(digits: string): number {
  let sum = 0
  for (let i = 0; i < 12; i++) {
    sum += parseInt(digits[i]) * (i % 2 === 0 ? 1 : 3)
  }
  return (10 - (sum % 10)) % 10
}

export function generateEAN13(): string {
  const digits = Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join("")
  return digits + ean13CheckDigit(digits)
}

export function isValidEAN13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false
  const check = parseInt(code[12])
  return ean13CheckDigit(code.slice(0, 12)) === check
}

export function productToQRData(product: Product): string {
  return JSON.stringify({
    name: product.name,
    sku: product.sku,
    barcode: product.barcode,
    category: product.category,
    selling_price: product.selling_price,
    cost_price: product.cost_price,
    stock: product.stock,
    min_stock: product.min_stock,
    image: product.image,
  })
}

export async function generateProductQRDataUrl(product: Product, size = 300): Promise<string> {
  return QRCode.toDataURL(productToQRData(product), {
    width: size,
    margin: 2,
    color: { dark: "#1a1a2e", light: "#ffffff" },
  })
}
