/**
 * Kartu "Info User" (SVG → PNG via sharp).
 *
 * SEMUA teks dirender sebagai path vektor (lihat text-path.js), jadi hasilnya
 * tidak pernah kotak-kotak walau server tidak punya font apa pun.
 * Data yang tampil = data asli akun (dikirim dari modules/id.js), bukan placeholder.
 */
import sharp from 'sharp'
import { textPath, measureText, fitText, sanitizeText } from './text-path.js'

const W = 1000
const H = 600

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function initial(name) {
  const clean = sanitizeText(name)
  // Ambil huruf/angka pertama (nama stylish sering diawali simbol seperti "=" atau "<")
  const first = [...clean].find((ch) => /[\p{L}\p{N}]/u.test(ch))
  return first ? first.toUpperCase() : '?'
}

function buildAvatar({ cx, cy, r, avatarDataUri, name }) {
  const ring = `
    <circle cx="${cx}" cy="${cy}" r="${r + 10}" fill="none" stroke="url(#ringGrad)" stroke-width="5"/>
    <circle cx="${cx}" cy="${cy}" r="${r + 20}" fill="none" stroke="#ff4d5a" stroke-opacity="0.25" stroke-width="2"/>`
  if (avatarDataUri) {
    return `
    <clipPath id="avClip"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#1a0509"/>
    <image href="${avatarDataUri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}"
      clip-path="url(#avClip)" preserveAspectRatio="xMidYMid slice"/>${ring}`
  }
  return `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#avFall)"/>${ring}
    ${textPath(initial(name), { x: cx, y: cy + 38, size: 110, weight: 'bold', fill: '#ffd9dc', anchor: 'middle' })}`
}

function buildGrid(fields, { x, y, colW, rowH, cols = 2 }) {
  const list = (Array.isArray(fields) ? fields : []).slice(0, 12)
  let out = ''
  list.forEach((f, i) => {
    const c = i % cols
    const r = Math.floor(i / cols)
    const gx = x + c * colW
    const gy = y + r * rowH
    const label = String(f.label || f.key || '').toUpperCase()
    const value = f.value ?? f.val ?? '-'
    out += `
    <circle cx="${gx + 6}" cy="${gy - 5}" r="4" fill="#ff4d5a"/>
    ${textPath(label, { x: gx + 22, y: gy, size: 14, weight: 'bold', fill: '#ff9aa2', maxWidth: colW - 40, letterSpacing: 1.2 })}
    ${textPath(value, { x: gx + 22, y: gy + 30, size: 23, weight: 'bold', fill: '#ffffff', maxWidth: colW - 40 })}`
  })
  return out
}

export function buildIdCardSvg(opts = {}) {
  const name = sanitizeText(opts.name) || 'User'
  const username = opts.username && opts.username !== '-' ? String(opts.username) : ''
  const fields = Array.isArray(opts.fields) ? opts.fields : []
  const idText = String(opts.idText || '').trim()
  const brand = sanitizeText(opts.brand || 'Celine Veyra')

  const avCx = 205
  const avCy = 285
  const avR = 100

  const grid = buildGrid(fields, { x: 395, y: 178, colW: 290, rowH: 68, cols: 2 })
  const avatar = buildAvatar({ cx: avCx, cy: avCy, r: avR, avatarDataUri: opts.avatarDataUri || null, name })

  const barText = idText ? `ID  ${idText}` : 'INFO USER'

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#14040a"/>
      <stop offset="50%" stop-color="#3a0b13"/>
      <stop offset="100%" stop-color="#1b050b"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.2" cy="0.5" r="0.6">
      <stop offset="0%" stop-color="#ff2f45" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#ff2f45" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffb3b9"/>
      <stop offset="100%" stop-color="#ff4d5a"/>
    </linearGradient>
    <linearGradient id="bar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#e24b53"/>
      <stop offset="100%" stop-color="#a81d2c"/>
    </linearGradient>
    <linearGradient id="avFall" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#8a1a28"/>
      <stop offset="100%" stop-color="#2a0a10"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#070204"/>
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="30" fill="url(#bg)"/>
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="30" fill="url(#glow)"/>
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="30" fill="none" stroke="#ff3b4d" stroke-width="4"/>
  <rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="22" fill="none" stroke="#ff3b4d" stroke-opacity="0.45" stroke-width="2"/>

  ${textPath('INFO USER', { x: 62, y: 84, size: 24, weight: 'bold', fill: '#ffffff', letterSpacing: 3 })}
  ${textPath(brand.toUpperCase(), { x: W - 62, y: 84, size: 14, weight: 'bold', fill: '#ff9aa2', anchor: 'end', letterSpacing: 2 })}
  <line x1="62" y1="104" x2="${W - 62}" y2="104" stroke="#ff4d5a" stroke-width="2"/>
  <circle cx="62" cy="104" r="5" fill="#ff4d5a"/>
  <circle cx="${W - 62}" cy="104" r="5" fill="#ff4d5a"/>
  <line x1="62" y1="104" x2="170" y2="104" stroke="#ff4d5a" stroke-width="5"/>

  ${avatar}
  ${textPath(name, { x: avCx, y: 438, size: 26, weight: 'bold', fill: '#ffffff', anchor: 'middle', maxWidth: 330 })}
  ${username ? textPath(username, { x: avCx, y: 468, size: 18, weight: 'regular', fill: '#ff9aa2', anchor: 'middle', maxWidth: 330 }) : ''}

  <line x1="360" y1="140" x2="360" y2="470" stroke="#ff4d5a" stroke-opacity="0.3" stroke-width="2"/>
  ${grid}

  <rect x="62" y="500" width="${W - 124}" height="56" rx="28" fill="url(#bar)"/>
  <rect x="62" y="500" width="${W - 124}" height="56" rx="28" fill="none" stroke="#ffb3b9" stroke-opacity="0.5" stroke-width="2"/>
  ${textPath(fitText(barText, { size: 26, weight: 'bold', maxWidth: W - 200 }), { x: W / 2, y: 538, size: 26, weight: 'bold', fill: '#ffffff', anchor: 'middle', letterSpacing: 1 })}
</svg>`
}

export async function renderIdCard(opts = {}) {
  let avatarDataUri = opts.avatarDataUri || null
  if (!avatarDataUri && opts.avatarBuf?.length) {
    try {
      // Perkecil dulu supaya SVG tidak raksasa & format apa pun (webp/png/jpg) aman.
      const small = await sharp(Buffer.from(opts.avatarBuf))
        .rotate()
        .resize(420, 420, { fit: 'cover' })
        .jpeg({ quality: 88 })
        .toBuffer()
      avatarDataUri = `data:image/jpeg;base64,${small.toString('base64')}`
    } catch {
      avatarDataUri = null
    }
  }
  const svg = buildIdCardSvg({ ...opts, avatarDataUri })
  return sharp(Buffer.from(svg), { density: 144 })
    .png({ compressionLevel: 6 })
    .toBuffer()
}

export default { buildIdCardSvg, renderIdCard }
