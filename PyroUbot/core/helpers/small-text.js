/**
 * Teks KECIL untuk footer / nama model / watermark / credits pada Rich Message.
 *
 * Gaya dipilih lewat .env  RICH_SMALL_TAG  (default: small)
 *   small  → <p><small>teks</small></p>   font kecil (disarankan)
 *   sub    → <p><sub>teks</sub></p>       lebih kecil lagi / turun sedikit
 *   footer → <footer>teks</footer>        footer bawaan Rich
 *   plain  → <p>teks</p>                  tanpa pengecilan
 *
 * Huruf "tebal matematis" (𝐮𝐬𝐞𝐫𝐛𝐨𝐭) di-normalisasi ke huruf biasa supaya benar-benar tampil kecil & tipis
 * (set RICH_KEEP_FANCY_FONT=true kalau ingin mempertahankan font hias).
 */
const STYLE = () => String(process.env.RICH_SMALL_TAG || 'small').trim().toLowerCase()

export function plainFont(text = '') {
  if (/^(1|true|yes|on)$/i.test(String(process.env.RICH_KEEP_FANCY_FONT || ''))) return String(text)
  return String(text).normalize('NFKC')
}

/** innerHtml sudah aman (escape/tg-emoji dilakukan pemanggil). */
export function smallHtml(innerHtml = '', attrs = '') {
  const inner = String(innerHtml || '')
  if (!inner.trim()) return ''
  switch (STYLE()) {
    case 'sub': return `<p${attrs}><sub>${inner}</sub></p>`
    case 'footer': return `<footer${attrs}>${inner}</footer>`
    case 'plain': return `<p${attrs}>${inner}</p>`
    default: return `<p${attrs}><small>${inner}</small></p>`
  }
}
