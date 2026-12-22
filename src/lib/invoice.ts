import type { StoreSettings } from "./store"

export type InvoiceItem = { name: string; price: number; quantity: number }
export type InvoiceData = {
  numero: string
  date: Date
  items: InvoiceItem[]
  total: number // total payé, après réduction
  paymentMethod?: string
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string))

const money = (n: number) => n.toLocaleString("fr-DZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " DA"

const PAY: Record<string, string> = { cash: "Espèces", card: "Carte", mobile: "Mobile" }

/** Ouvre une facture A4 prête à imprimer. Dans la fenêtre d'impression, choisir « Enregistrer au format PDF ». */
export function printInvoice(data: InvoiceData, settings: Partial<StoreSettings>, ar = false) {
  const w = window.open("", "_blank")
  if (!w) { alert("Autorisez les fenêtres pop-up pour imprimer la facture."); return }
  const sub = data.items.reduce((s, i) => s + i.price * i.quantity, 0)
  const remise = Math.max(0, sub - data.total)
  const L = ar
    ? { f: "فاتورة", d: "التاريخ", des: "البيان", q: "الكمية", pu: "سعر الوحدة", m: "المبلغ", st: "المجموع الفرعي", r: "التخفيض", t: "المجموع", p: "طريقة الدفع", th: "شكرًا لثقتكم." }
    : { f: "Facture", d: "Date", des: "Désignation", q: "Qté", pu: "Prix unitaire", m: "Montant", st: "Sous-total", r: "Réduction", t: "Total", p: "Mode de paiement", th: "Merci pour votre confiance." }
  const pay = data.paymentMethod ? PAY[data.paymentMethod] ?? data.paymentMethod : ""
  const logo = settings.logo && /^(data:image\/|https:\/\/)/.test(settings.logo) ? settings.logo : ""
  w.document.write(`<!DOCTYPE html><html lang="${ar ? "ar" : "fr"}" dir="${ar ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${L.f} ${esc(data.numero)}</title>
<style>
@page { size: A4; margin: 15mm; }
* { box-sizing: border-box; }
body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 13px; margin: 0; }
.top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 20px; }
.top img { max-height: 60px; max-width: 120px; margin-bottom: 6px; }
h1 { margin: 0; font-size: 26px; letter-spacing: 1px; text-transform: uppercase; }
.store { font-size: 18px; font-weight: bold; }
.muted { color: #555; font-size: 12px; line-height: 1.5; }
.meta { text-align: ${ar ? "left" : "right"}; }
table { width: 100%; border-collapse: collapse; margin-top: 8px; }
th { background: #f0f0f0; text-align: ${ar ? "right" : "left"}; padding: 8px; border-bottom: 1px solid #999; font-size: 12px; }
td { padding: 8px; border-bottom: 1px solid #e3e3e3; }
.n { text-align: ${ar ? "left" : "right"}; white-space: nowrap; }
.tot { margin-top: 16px; margin-${ar ? "right" : "left"}: auto; width: 260px; }
.tot div { display: flex; justify-content: space-between; padding: 4px 0; }
.tot .g { font-size: 16px; font-weight: bold; border-top: 2px solid #111; margin-top: 6px; padding-top: 8px; }
.foot { margin-top: 40px; text-align: center; color: #555; font-size: 12px; }
</style></head><body>
<div class="top">
  <div>
    ${logo ? `<img src="${esc(logo)}" alt="">` : ""}
    <div class="store">${esc(settings.storeName || "Mon Magasin")}</div>
    <div class="muted">${[settings.address, settings.phone, settings.email].filter(Boolean).map(esc).join("<br>")}</div>
  </div>
  <div class="meta">
    <h1>${L.f}</h1>
    <div class="muted">N° ${esc(data.numero)}<br>${L.d} : ${data.date.toLocaleDateString(ar ? "ar-DZ" : "fr-FR")}${pay ? `<br>${L.p} : ${esc(pay)}` : ""}</div>
  </div>
</div>
<table>
  <thead><tr><th>${L.des}</th><th class="n">${L.q}</th><th class="n">${L.pu}</th><th class="n">${L.m}</th></tr></thead>
  <tbody>
    ${data.items.map((i) => `<tr><td>${esc(i.name)}</td><td class="n">${esc(i.quantity)}</td><td class="n">${money(i.price)}</td><td class="n">${money(i.price * i.quantity)}</td></tr>`).join("")}
  </tbody>
</table>
<div class="tot">
  <div><span>${L.st}</span><span>${money(sub)}</span></div>
  ${remise > 0.004 ? `<div><span>${L.r}</span><span>-${money(remise)}</span></div>` : ""}
  <div class="g"><span>${L.t}</span><span>${money(data.total)}</span></div>
</div>
<div class="foot">${L.th}</div>
<script>window.onload=function(){window.print()}<\/script>
</body></html>`)
  w.document.close()
}
