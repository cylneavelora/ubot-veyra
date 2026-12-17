/**
 * QRIS EMV helpers (Celine Veyra style)
 * - parse TLV, CRC16-CCITT, static -> dynamic nominal
 * - local QR decode via sharp + jsQR (same as Celine Veyra v260)
 */
import sharp from 'sharp'
import jsQR from 'jsqr'

export function crc16ccitt(str) {
  let crc = 0xffff
  const s = String(str || '')
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xffff
      else crc = (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function parseTlv(payload) {
  const out = []
  let i = 0
  const s = String(payload || '')
  while (i + 4 <= s.length) {
    const id = s.substr(i, 2)
    const len = parseInt(s.substr(i + 2, 2), 10)
    if (!Number.isFinite(len) || len < 0 || i + 4 + len > s.length) break
    const value = s.substr(i + 4, len)
    out.push({ id, len, value })
    i += 4 + len
  }
  return out
}

export function buildTlv(tags) {
  return tags
    .map((t) => {
      const v = String(t.value)
      const len = String(v.length).padStart(2, '0')
      return t.id + len + v
    })
    .join('')
}

function softFormatMerchant(name) {
  // Tampilkan nama seperti di stiker QRIS (bukan ID terminal mentah).
  // Tag 59 sering "BrynMarket6" sementara cetakan foto: "Bryn Market".
  let s = String(name || '').trim().replace(/\s+/g, ' ')
  if (!s) return s
  // Sudah ada spasi → anggap sudah rapi
  if (/\s/.test(s)) return s
  // CamelCase + angka: BrynMarket6 → Bryn Market 6
  s = s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d+)/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
  // Buang token angka di akhir (sering kode terminal / suffix NMID), biar mirip cetakan
  // "Bryn Market 6" → "Bryn Market"
  s = s.replace(/\s+\d+$/g, '').trim()
  return s || String(name || '').trim()
}

export function extractMerchantName(staticQris) {
  const tags = parseTlv(staticQris)
  // Tag 59 = Merchant Name (EMVCo resmi) — HANYA ini yang dipakai sebagai nama toko
  const t59 = tags.find((t) => t.id === '59')
  if (t59 && t59.value && String(t59.value).trim()) {
    return softFormatMerchant(t59.value)
  }
  // Fallback ketat: sub-tag nama di Merchant Account Information
  // Jangan ambil yang mirip ID terminal / reverse domain / murni angka
  for (const mid of ['26', '27', '28', '29', '30', '31', '32', '33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47', '48', '49', '50', '51']) {
    const t = tags.find((x) => x.id === mid)
    if (!t) continue
    const sub = parseTlv(t.value)
    for (const sid of ['01', '00', '02']) {
      const name = sub.find((s) => s.id === sid)
      if (!name || !name.value) continue
      const v = String(name.value).trim().replace(/\s+/g, ' ')
      if (v.length < 3) continue
      if (/^id\./i.test(v) || /^com\./i.test(v) || /^www\./i.test(v)) continue
      if (/^\d+$/.test(v)) continue
      if (/^[A-Z0-9]{8,}$/.test(v) && /\d/.test(v)) continue // ID acquirer
      return softFormatMerchant(v)
    }
  }
  return 'Merchant'
}

export function validateQrisStatic(raw) {
  const s = String(raw || '').trim().replace(/\s+/g, '')
  if (!s) return { ok: false, error: 'QRIS kosong.' }
  if (!/^000201/.test(s)) return { ok: false, error: 'Bukan QRIS EMV (harus diawali 000201).' }
  if (s.length < 40) return { ok: false, error: 'Payload QRIS terlalu pendek.' }
  if (!/6304[0-9A-Fa-f]{4}$/.test(s)) return { ok: false, error: 'CRC QRIS tidak valid (tag 63).' }
  const body = s.slice(0, -4)
  const expected = crc16ccitt(body)
  const got = s.slice(-4).toUpperCase()
  if (expected !== got) {
    // Soft: beberapa generator DANA/bank longgar — tetap terima tapi merchant wajib dari payload
    console.warn('[QRIS] CRC mismatch expected=' + expected + ' got=' + got)
  }
  // Wajib punya tag 59 (merchant name) atau minimal account info
  const tags = parseTlv(s)
  const has59 = tags.some((t) => t.id === '59' && t.value && String(t.value).trim())
  const hasMAI = tags.some((t) => Number(t.id) >= 26 && Number(t.id) <= 51)
  if (!has59 && !hasMAI) {
    return { ok: false, error: 'QRIS tidak memuat nama merchant (tag 59) / account info. Pakai QRIS resmi dari DANA Bisnis / merchant.' }
  }
  const upper = s.toUpperCase()
  const looksId =
    upper.includes('ID.CO.QRIS') ||
    upper.includes('ID.DANA') ||
    upper.includes('ID.OVO') ||
    upper.includes('ID.GOPAY') ||
    upper.includes('ID.SHOPEE') ||
    upper.includes('COM.GOJEK') ||
    /ID\d{13,}/.test(upper) ||
    upper.includes('QRIS')
  if (!looksId) {
    return {
      ok: false,
      error: 'QRIS tidak dikenali sebagai QRIS Indonesia resmi (DANA/GoPay/dll). Pakai QRIS DANA Bisnis / resmi.',
    }
  }
  const isDana = upper.includes('ID.DANA')
  return { ok: true, payload: s, isDana, merchantName: extractMerchantName(s) }
}

export function toDynamicQris(staticQris, amount) {
  const amt = Math.floor(Number(amount))
  if (!Number.isFinite(amt) || amt < 1) throw new Error('Nominal minimal 1.')
  if (amt > 999999999) throw new Error('Nominal terlalu besar.')

  let tags = parseTlv(String(staticQris).trim())
  if (!tags.length) throw new Error('Gagal parse QRIS.')

  // Nama merchant rapi (BrynMarket6 → Bryn Market) ditulis ulang ke tag 59
  // supaya aplikasi bayar (DANA dll) menampilkan nama yang sama dengan cetakan QR.
  const niceMerchant = softFormatMerchant(
    (tags.find((t) => t.id === '59')?.value) || extractMerchantName(String(staticQris)) || ''
  )

  tags = tags.map((t) => {
    if (t.id === '01') return { id: '01', value: '12' }
    if (t.id === '59' && niceMerchant) {
      return { id: '59', value: String(niceMerchant).slice(0, 25) }
    }
    return t
  })
  // Pastikan tag 59 ada
  if (niceMerchant && !tags.some((t) => t.id === '59')) {
    tags.push({ id: '59', value: String(niceMerchant).slice(0, 25) })
  }
  tags = tags.filter((t) => t.id !== '54' && t.id !== '63')
  tags.push({ id: '54', value: String(amt) })

  const body = buildTlv(tags) + '6304'
  return body + crc16ccitt(body)
}

export function formatRp(n) {
  const num = Math.floor(Number(n) || 0)
  return 'Rp ' + String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** Parse "1k", "5.000", "5000", "5rb", "1jt" */
export function parseAmountToken(raw) {
  let s = String(raw || '').trim().toLowerCase().replace(/\s+/g, '')
  if (!s) return null
  s = s.replace(/rp\.?/g, '').replace(/,/g, '')
  let mult = 1
  if (/juta|jt$/.test(s)) {
    mult = 1_000_000
    s = s.replace(/juta|jt$/g, '')
  } else if (/rb|ribu|k$/.test(s)) {
    mult = 1_000
    s = s.replace(/rb|ribu|k$/g, '')
  }
  s = s.replace(/\./g, '')
  const n = Number(s)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.floor(n * mult)
}

export async function generateQrPngBuffer(payload, sizePx) {
  const text = String(payload || '')
  // Pola Celine Veyra v260:
  //   QRIS_SIZE        = sisi QR murni (px), default 220
  //   QRIS_CANVAS_SIZE = sisi kanvas akhir (px), default 480
  //   QRIS_PAD         = jika >= 50 dianggap canvas size (kompat user yang set PAD=400)
  //   QRIS_MARGIN      = quiet zone api.qrserver
  const envSize = Number(process.env.QRIS_SIZE)
  const envCanvas = Number(process.env.QRIS_CANVAS_SIZE)
  const envPad = Number(process.env.QRIS_PAD)
  const envMargin = Number(process.env.QRIS_MARGIN)

  let qrSize = Number(sizePx)
  if (!Number.isFinite(qrSize) || qrSize < 80) {
    qrSize = Number.isFinite(envSize) && envSize > 0 ? envSize : 220
  }
  qrSize = Math.max(80, Math.min(400, Math.floor(qrSize)))

  let canvas = 480
  if (Number.isFinite(envCanvas) && envCanvas >= 120) {
    canvas = envCanvas
  } else if (Number.isFinite(envPad) && envPad >= 50) {
    // user set QRIS_PAD=400 → anggap canvas
    canvas = envPad
  } else if (Number.isFinite(envPad) && envPad > 0 && envPad < 50) {
    // pad persen kecil → canvas = qr + padding
    const padPx = Math.round(qrSize * (envPad / 100))
    canvas = qrSize + padPx * 2
  } else {
    canvas = Math.max(qrSize + 40, 480)
  }
  canvas = Math.max(qrSize + 20, Math.min(800, Math.floor(canvas)))

  const margin = Math.max(0, Math.min(50, Number.isFinite(envMargin) ? envMargin : 12))

  const url =
    `https://api.qrserver.com/v1/create-qr-code/?size=${qrSize}x${qrSize}&margin=${margin}&ecc=M&data=` +
    encodeURIComponent(text)
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error('Gagal generate QR image: HTTP ' + res.status)
  const ab = await res.arrayBuffer()
  let buf = Buffer.from(ab)

  // Composite ke kanvas putih (pola Celine) supaya size di Telegram stabil
  try {
    const left = Math.floor((canvas - qrSize) / 2)
    const top = Math.floor((canvas - qrSize) / 2)
    buf = await sharp({
      create: { width: canvas, height: canvas, channels: 3, background: { r: 255, g: 255, b: 255 } }
    })
      .composite([{ input: await sharp(buf).resize(qrSize, qrSize).png().toBuffer(), left, top }])
      .png()
      .toBuffer()
  } catch (e) {
    console.warn('[QRIS] canvas composite fail, raw QR:', e?.message || e)
  }
  console.log(`[QRIS] generated qrSize=${qrSize} canvas=${canvas} margin=${margin} bytes=${buf.length}`)
  return buf
}

/**
 * Baca QR dari buffer gambar — 100% lokal (sharp + jsQR), sama pola Celine Veyra v260.
 * Throws jika tidak ketemu QR valid.
 */
export async function readQrFromImageBuffer(buf) {
  if (!buf || !Buffer.isBuffer(buf) || buf.length < 50) {
    throw new Error('Buffer gambar kosong / tidak valid.')
  }
  const { data, info } = await sharp(buf)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const decoded = jsQR(new Uint8ClampedArray(data), info.width, info.height)
  if (!decoded || !decoded.data) {
    throw new Error(
      'Gak ketemu QR code yang valid di gambar itu (coba gambar lebih jelas / tidak kepotong / lebih terang).'
    )
  }
  return String(decoded.data).trim()
}
