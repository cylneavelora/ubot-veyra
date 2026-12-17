/**
 * Text → SVG path (vektor). TIDAK memakai font sistem sama sekali.
 *
 * Kenapa: kartu canvas dirender SVG → PNG lewat sharp (librsvg). librsvg mengambil
 * font dari fontconfig server. Di VPS/panel minimal (Pterodactyl, container slim)
 * tidak ada font → semua huruf jadi kotak-kotak (tofu).
 * Solusi: glyph DejaVu Sans (Regular + Bold) sudah dikonversi jadi path dan
 * disimpan di ./glyphs/*.json, jadi teks selalu tampil di server mana pun.
 *
 * Cakupan: Latin (+Extended), Yunani, Cyrillic, simbol umum, Math Alphanumeric
 * (nama stylish 𝓒𝓮𝓵𝓲𝓷𝓮), fullwidth. Emoji & combining mark dibuang (bersih, tanpa kotak).
 */
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

const FONTS = {
  regular: require('./glyphs/regular.json'),
  bold: require('./glyphs/bold.json')
}

// Combining marks, variation selector, ZWJ/ZWNJ, bidi controls → dibuang
const STRIP_RE = /[\u0300-\u036F\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE00-\uFE0F\uFE20-\uFE2F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/gu
// Emoji / piktograf (di luar blok simbol yang ada glyph-nya) → dibuang
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u{E000}-\u{F8FF}]/gu

export function sanitizeText(text = '') {
  return String(text ?? '')
    .normalize('NFC')
    .replace(EMOJI_RE, '')
    .replace(STRIP_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function glyphOf(font, ch) {
  return font.glyphs[ch] || font.glyphs['?'] || null
}

/** Lebar teks (px) pada ukuran `size`. */
export function measureText(text = '', { size = 16, weight = 'regular' } = {}) {
  const font = FONTS[weight] || FONTS.regular
  const k = size / font.upm
  let w = 0
  for (const ch of sanitizeText(text)) {
    const g = glyphOf(font, ch)
    w += (g ? g[0] : font.upm * 0.5) * k
  }
  return w
}

/** Potong teks dengan elipsis agar muat dalam maxWidth px. */
export function fitText(text = '', { size = 16, weight = 'regular', maxWidth = Infinity } = {}) {
  const clean = sanitizeText(text) || '-'
  if (measureText(clean, { size, weight }) <= maxWidth) return clean
  const chars = [...clean]
  while (chars.length > 1) {
    chars.pop()
    const candidate = chars.join('').trimEnd() + '…'
    if (measureText(candidate, { size, weight }) <= maxWidth) return candidate
  }
  return '…'
}

/**
 * Hasilkan elemen SVG <g> berisi teks sebagai path.
 * @param {string} text
 * @param {{x:number,y:number,size?:number,weight?:'regular'|'bold',fill?:string,anchor?:'start'|'middle'|'end',maxWidth?:number,opacity?:number,letterSpacing?:number}} o
 * y = baseline.
 */
export function textPath(text, {
  x = 0, y = 0, size = 16, weight = 'regular', fill = '#fff',
  anchor = 'start', maxWidth = Infinity, opacity = 1, letterSpacing = 0
} = {}) {
  const font = FONTS[weight] || FONTS.regular
  const k = size / font.upm
  const clean = maxWidth === Infinity
    ? (sanitizeText(text) || '-')
    : fitText(text, { size, weight, maxWidth })

  const chars = [...clean]
  let total = 0
  const adv = chars.map((ch) => {
    const g = glyphOf(font, ch)
    const a = (g ? g[0] : font.upm * 0.5) * k + letterSpacing
    total += a
    return a
  })
  let cx = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x

  let d = ''
  chars.forEach((ch, i) => {
    const g = glyphOf(font, ch)
    if (g && g[1]) {
      // glyph di unit font, sumbu Y terbalik → scale(k, -k)
      d += `<path transform="translate(${cx.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})" d="${g[1]}"/>`
    }
    cx += adv[i]
  })
  return `<g fill="${fill}"${opacity !== 1 ? ` fill-opacity="${opacity}"` : ''}>${d}</g>`
}

export default { textPath, measureText, fitText, sanitizeText }
