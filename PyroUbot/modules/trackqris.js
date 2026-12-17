/**
 * .trackqris — OSINT QRIS (decode + parse + geocode)
 * Kategori baru: OSINT QRIS
 * Command: .trackqris (reply foto QRIS / kirim foto + caption .trackqris)
 *
 * Geocoder cascade (fallback aman):
 *   1) Google Places Text Search (opsional, butuh OSINT_QRIS_GOOGLE_MAPS_API_KEY)
 *   2) Nominatim via FINDFREEAPI / OSINT_QRIS_NOMINATIM_URL
 *   3) Nominatim resmi OpenStreetMap
 *   4) Photon (komoot)
 */
import sharp from 'sharp'
import jsQR from 'jsqr'
import {
  parseTlv,
  crc16ccitt,
  extractMerchantName,
  validateQrisStatic,
  readQrFromImageBuffer
} from '../core/helpers/qris-emv.js'
import { usageGuideHtml } from '../core/helpers/presentation.js'

export const meta = {
  title: 'Track QRIS',
  description: 'OSINT QRIS: decode payload, NMID, merchant, dan perkiraan lokasi publik.',
  usage: '{prefix}trackqris (reply foto QRIS)',
  category: 'OSINT QRIS',
  emoji: 'search',
  aliases: ['osintqris', 'inspectqris', 'qrisosint']
}

const USER_AGENT = () =>
  String(process.env.OSINT_QRIS_USER_AGENT || 'CelineUbot-OSINT-QRIS/1.0').trim() ||
  'CelineUbot-OSINT-QRIS/1.0'

const TIMEOUT_MS = () =>
  Math.max(5000, Math.min(60000, Number(process.env.OSINT_QRIS_TIMEOUT_MS || 15000)))

const GEO_INTERVAL_MS = () =>
  Math.max(400, Number(process.env.OSINT_QRIS_GEOCODER_INTERVAL_MS || 1100))

const GOOGLE_KEY = () =>
  String(process.env.OSINT_QRIS_GOOGLE_MAPS_API_KEY || '').trim()

/** Base Nominatim (boleh lewat findfreeapi / proxy sendiri) */
function nominatimBases() {
  const custom = String(process.env.OSINT_QRIS_NOMINATIM_URL || '').trim().replace(/\/+$/, '')
  const free = String(process.env.FINDFREEAPI_BASE || process.env.OSINT_QRIS_FINDFREEAPI_BASE || 'https://findfreeapi.com')
    .trim()
    .replace(/\/+$/, '')
  const list = []
  if (custom) list.push(custom)
  // findfreeapi nominatim proxy (user request)
  if (free) {
    list.push(`${free}/api/nominatim`)
    list.push(`${free}/nominatim`)
  }
  list.push('https://nominatim.openstreetmap.org')
  return [...new Set(list)]
}

function photonBase() {
  return String(process.env.OSINT_QRIS_PHOTON_URL || 'https://photon.komoot.io')
    .trim()
    .replace(/\/+$/, '') || 'https://photon.komoot.io'
}

function esc(v = '') {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function normalize(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim()
}

function firstNonEmpty(...vals) {
  for (const v of vals) {
    const s = normalize(v)
    if (s) return s
  }
  return ''
}

function isAlphabeticCity(v) {
  const s = normalize(v)
  if (!s || /^\d+(?:[.,-]\d+)*$/.test(s)) return false
  return /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(s)
}

function cleanCity(v) {
  const s = normalize(v)
  return isAlphabeticCity(s) ? s : ''
}

function overlapScore(a, b) {
  const x = normalize(a).toLowerCase()
  const y = normalize(b).toLowerCase()
  if (!x || !y) return 0
  if (x === y) return 3
  if (x.includes(y) || y.includes(x)) return 2
  const ta = new Set(x.split(/\s+/).filter((t) => t.length > 2))
  const tb = y.split(/\s+/).filter((t) => t.length > 2)
  let hit = 0
  for (const t of tb) if (ta.has(t)) hit++
  return hit
}

// ── Rate limit geocoder ──────────────────────────────────────────
let lastGeoAt = 0
const geoCache = new Map()

async function waitGeoSlot() {
  const wait = Math.max(0, GEO_INTERVAL_MS() - (Date.now() - lastGeoAt))
  if (wait) await new Promise((r) => setTimeout(r, wait))
  lastGeoAt = Date.now()
}

async function fetchJson(url, opts = {}) {
  await waitGeoSlot()
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS())
  try {
    const res = await fetch(url, {
      method: opts.method || 'GET',
      headers: {
        'User-Agent': USER_AGENT(),
        Accept: 'application/json',
        ...(opts.headers || {})
      },
      body: opts.body,
      signal: ctrl.signal
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

async function postJson(url, body, headers = {}) {
  return fetchJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  })
}

// ── Multi-pass QR decode (lebih tahan foto buram) ────────────────
async function tryDecodePass(buffer, opts) {
  try {
    let img = sharp(buffer).rotate()
    if (opts.width) img = img.resize({ width: opts.width, height: opts.width, fit: 'inside', withoutEnlargement: false })
    if (opts.grayscale) img = img.grayscale()
    if (opts.normalize) img = img.normalize()
    if (opts.sharpen) img = img.sharpen()
    if (opts.gamma) img = img.gamma(opts.gamma)
    if (opts.linear) img = img.linear(opts.linear[0], opts.linear[1])
    if (opts.threshold !== undefined) img = img.threshold(opts.threshold)
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const result = jsQR(new Uint8ClampedArray(data), info.width, info.height, {
      inversionAttempts: opts.inversionAttempts || 'attemptBoth'
    })
    return result?.data ? String(result.data).trim() : null
  } catch {
    return null
  }
}

async function decodeQrRobust(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 50) {
    throw new Error('Foto QRIS kosong atau tidak valid.')
  }
  if (buffer.length > 15 * 1024 * 1024) {
    throw new Error('Foto terlalu besar (maks 15 MB).')
  }

  // Coba helper bawaan dulu
  try {
    const quick = await readQrFromImageBuffer(buffer)
    if (quick) return { payload: quick, pass: 0, totalPasses: 1 }
  } catch {}

  const passes = [
    { width: 2200 },
    { width: 3000 },
    { width: 1800 },
    { width: 2400, grayscale: true, normalize: true },
    { width: 2600, grayscale: true, sharpen: true },
    { width: 2200, grayscale: true, normalize: true, linear: [1.4, -30] },
    { width: 2000, grayscale: true, gamma: 1.8 },
    { width: 2400, grayscale: true, threshold: 160 },
    { width: 1200 }
  ]

  for (let i = 0; i < passes.length; i++) {
    const data = await tryDecodePass(buffer, passes[i])
    if (data) return { payload: data, pass: i + 1, totalPasses: passes.length }
  }
  throw new Error(
    `QR tidak terbaca setelah ${passes.length} percobaan. Kirim foto QRIS yang tajam dan seluruh QR terlihat.`
  )
}

// ── Parse QRIS payload (detail OSINT) ────────────────────────────
function decodeQRISPayload(payload) {
  const raw = normalize(payload).replace(/\s+/g, '')
  const check = validateQrisStatic(raw)
  if (!check.ok) {
    // Soft: tetap parse sejauh mungkin kalau CRC/ID longgar
    console.warn('[trackqris] validate soft fail:', check.error)
  }

  const tags = parseTlv(raw)
  const root = {}
  for (const t of tags) root[t.id] = t.value

  const providers = []
  for (let n = 26; n <= 51; n++) {
    const tag = String(n).padStart(2, '0')
    if (!root[tag]) continue
    const nested = {}
    for (const s of parseTlv(root[tag])) nested[s.id] = s.value
    if (nested['00'] || nested['01'] || nested['02']) {
      providers.push({
        tag,
        globallyUniqueId: nested['00'] || '',
        nmid: nested['01'] || '',
        merchantId: nested['02'] || '',
        criteria: nested['03'] || '',
        raw: nested
      })
    }
  }

  const tag26 = root['26'] ? Object.fromEntries(parseTlv(root['26']).map((x) => [x.id, x.value])) : {}
  const tag51 = root['51'] ? Object.fromEntries(parseTlv(root['51']).map((x) => [x.id, x.value])) : {}
  const tag62 = root['62'] ? Object.fromEntries(parseTlv(root['62']).map((x) => [x.id, x.value])) : {}
  const primary = providers[0] || {}

  const initiationType =
    root['01'] === '12' ? 'Dynamic' : root['01'] === '11' ? 'Static' : 'Unknown'

  // CRC info
  const crcField = raw.slice(-4)
  const body = raw.slice(0, -4)
  const expectedCrc = crc16ccitt(body)
  const crcOk = expectedCrc === crcField.toUpperCase()

  return {
    raw,
    pfi: root['00'] || '01',
    initiationType,
    mcc: root['52'] || '',
    currency: root['53'] || '360',
    currencyLabel: root['53'] === '360' ? 'IDR' : root['53'] || 'IDR',
    amount: root['54'] || '',
    tipIndicator: root['55'] || '',
    country: root['58'] || 'ID',
    merchantName: extractMerchantName(raw) || root['59'] || '',
    merchantCity: root['60'] || '',
    postalCode: root['61'] || '',
    provider: primary.globallyUniqueId || tag26['00'] || tag51['00'] || '',
    nmid: primary.nmid || tag51['02'] || tag26['01'] || '',
    merchantId: primary.merchantId || tag26['02'] || '',
    merchantCriteria: primary.criteria || tag51['03'] || '',
    providers,
    additional: {
      billNumber: tag62['01'] || '',
      mobileNumber: tag62['02'] || '',
      storeLabel: tag62['03'] || '',
      loyaltyNumber: tag62['04'] || '',
      reference: tag62['05'] || '',
      customerLabel: tag62['06'] || '',
      terminal: tag62['07'] || '',
      purpose: tag62['08'] || ''
    },
    crc: { got: crcField.toUpperCase(), expected: expectedCrc, ok: crcOk },
    validateNote: check.ok ? '' : check.error || ''
  }
}

// ── Geocoders ────────────────────────────────────────────────────
function googleComponent(components, type) {
  const item = Array.isArray(components)
    ? components.find((x) => Array.isArray(x.types) && x.types.includes(type))
    : null
  return item?.longText || item?.shortText || ''
}

function googlePlaceToGeo(place, data) {
  const location = place?.location
  if (
    !location ||
    !Number.isFinite(Number(location.latitude)) ||
    !Number.isFinite(Number(location.longitude))
  ) {
    return null
  }
  const components = place.addressComponents || []
  const address = {
    house_number: googleComponent(components, 'street_number'),
    road: googleComponent(components, 'route'),
    village: firstNonEmpty(
      googleComponent(components, 'administrative_area_level_4'),
      googleComponent(components, 'sublocality_level_2')
    ),
    suburb: firstNonEmpty(
      googleComponent(components, 'administrative_area_level_3'),
      googleComponent(components, 'sublocality_level_1')
    ),
    city_district: googleComponent(components, 'administrative_area_level_2'),
    district: googleComponent(components, 'administrative_area_level_2'),
    city: firstNonEmpty(
      googleComponent(components, 'locality'),
      googleComponent(components, 'postal_town')
    ),
    county: googleComponent(components, 'administrative_area_level_2'),
    state: googleComponent(components, 'administrative_area_level_1'),
    province: googleComponent(components, 'administrative_area_level_1'),
    postcode: googleComponent(components, 'postal_code'),
    country: googleComponent(components, 'country')
  }

  const display = place.formattedAddress || ''
  const city = cleanCity(data.merchantCity)
  const postal = normalize(data.postalCode)
  const merchant = normalize(data.merchantName)
  const countryOk = !address.country || /indonesia/i.test(address.country)
  const postalOk = !postal || !address.postcode || address.postcode === postal
  const cityOk =
    !city ||
    overlapScore(city, display) > 0 ||
    overlapScore(city, address.city) > 0 ||
    overlapScore(city, address.county) > 0
  if (!countryOk || !postalOk || !cityOk) return null

  let score = 0
  if (postal && address.postcode === postal) score += 60
  if (city && (overlapScore(city, display) > 0 || overlapScore(city, address.city) > 0 || overlapScore(city, address.county) > 0))
    score += 35
  if (merchant) score += Math.min(45, overlapScore(merchant, place.displayName?.text || display) * 15)
  if (address.road) score += 5
  if (address.village || address.suburb) score += 5
  if (address.city_district || address.district) score += 5
  if (address.state || address.province) score += 5

  return {
    lat: Number(location.latitude),
    lon: Number(location.longitude),
    displayName: display || place.displayName?.text || '-',
    address,
    confidence: score,
    source: 'Google Maps',
    placeId: place.id || '',
    googleMapsUri: place.googleMapsUri || ''
  }
}

async function googlePlacesSearch(data) {
  const key = GOOGLE_KEY()
  if (!key) return null
  const merchant = normalize(data.merchantName)
  const city = cleanCity(data.merchantCity)
  const postal = normalize(data.postalCode)
  if (!merchant) return null

  const queries = [
    [merchant, city, postal, 'Indonesia'].filter(Boolean).join(', '),
    [merchant, postal, 'Indonesia'].filter(Boolean).join(', '),
    [merchant, city, 'Indonesia'].filter(Boolean).join(', ')
  ]
  const fieldMask = [
    'places.id',
    'places.displayName',
    'places.formattedAddress',
    'places.addressComponents',
    'places.location',
    'places.googleMapsUri'
  ].join(',')

  const candidates = []
  for (const textQuery of [...new Set(queries)]) {
    try {
      const body = await postJson(
        'https://places.googleapis.com/v1/places:searchText',
        { textQuery, languageCode: 'id', regionCode: 'ID', pageSize: 10 },
        { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': fieldMask }
      )
      if (!body) continue
      for (const place of body.places || []) {
        const geo = googlePlaceToGeo(place, data)
        if (geo) candidates.push(geo)
      }
    } catch {}
  }
  if (!candidates.length) return null
  candidates.sort((a, b) => b.confidence - a.confidence)
  return candidates[0]
}

async function reverseGeocode(lat, lon) {
  const key = `reverse:${Number(lat).toFixed(6)},${Number(lon).toFixed(6)}`
  if (geoCache.has(key)) return geoCache.get(key)

  for (const base of nominatimBases()) {
    const url =
      `${base}/reverse?` +
      new URLSearchParams({
        lat: String(lat),
        lon: String(lon),
        format: 'jsonv2',
        addressdetails: '1',
        zoom: '18'
      }).toString()
    const result = await fetchJson(url)
    if (result && (result.address || result.display_name)) {
      geoCache.set(key, result)
      return result
    }
  }
  return null
}

async function nominatimSearch(data) {
  const merchant = normalize(data.merchantName)
  const city = cleanCity(data.merchantCity)
  const postal = normalize(data.postalCode)
  const queries = []
  if (merchant && city) queries.push(`${merchant}, ${city}`)
  if (merchant && postal) queries.push(`${merchant}, ${postal}`)
  if (merchant) queries.push(merchant)
  if (city && postal) queries.push(`${city}, ${postal}`)

  const candidates = []
  for (const q of [...new Set(queries)]) {
    const cacheKey = `search:${q.toUpperCase()}`
    let rows = geoCache.get(cacheKey)
    if (!rows) {
      for (const base of nominatimBases()) {
        const url =
          `${base}/search?` +
          new URLSearchParams({
            q,
            format: 'jsonv2',
            limit: '10',
            addressdetails: '1',
            countrycodes: 'id'
          }).toString()
        rows = await fetchJson(url)
        if (Array.isArray(rows) && rows.length) {
          geoCache.set(cacheKey, rows)
          break
        }
      }
    }
    if (!Array.isArray(rows)) continue
    for (const row of rows) {
      if (!row?.lat || !row?.lon) continue
      const display = row.display_name || ''
      let score = 0
      if (merchant) score += overlapScore(merchant, display) * 12
      if (city) score += overlapScore(city, display) * 10
      if (postal && String(row.address?.postcode || '') === postal) score += 40
      candidates.push({ row, score })
    }
  }

  if (!candidates.length) return null
  candidates.sort((a, b) => b.score - a.score)
  const best = candidates[0].row
  const reverse = await reverseGeocode(best.lat, best.lon)
  const address = { ...(best.address || {}), ...(reverse?.address || {}) }
  return {
    lat: Number(best.lat),
    lon: Number(best.lon),
    displayName: best.display_name || reverse?.display_name || '-',
    address,
    confidence: Math.min(95, candidates[0].score),
    source: 'Nominatim'
  }
}

async function photonSearch(data) {
  const merchant = normalize(data.merchantName)
  const city = cleanCity(data.merchantCity)
  const postal = normalize(data.postalCode)
  const queries = []
  if (merchant && city) queries.push(`${merchant}, ${city}`)
  if (merchant && postal) queries.push(`${merchant}, ${postal}`)
  if (merchant) queries.push(merchant)

  const candidates = []
  const base = photonBase()
  for (const q of [...new Set(queries)]) {
    try {
      const body = await fetchJson(
        `${base}/api/?` + new URLSearchParams({ q, lang: 'id', limit: '10' }).toString()
      )
      if (!body?.features) continue
      for (const f of body.features) {
        const p = f.properties || {}
        if (p.countrycode && String(p.countrycode).toUpperCase() !== 'ID') continue
        const coords = f.geometry?.coordinates
        if (!Array.isArray(coords) || coords.length < 2) continue
        const lon = coords[0]
        const lat = coords[1]
        const display = [p.name, p.city, p.state, p.country].filter(Boolean).join(', ')
        let score = 0
        if (merchant) score += overlapScore(merchant, p.name || display) * 12
        if (city) score += overlapScore(city, p.city || display) * 10
        if (postal && String(p.postcode || '') === postal) score += 35
        candidates.push({
          lat: Number(lat),
          lon: Number(lon),
          displayName: display || p.name || '-',
          address: {
            road: p.street || '',
            city: p.city || p.town || '',
            state: p.state || '',
            postcode: p.postcode || '',
            country: p.country || ''
          },
          confidence: score,
          source: 'Photon'
        })
      }
    } catch {}
  }
  if (!candidates.length) return null
  candidates.sort((a, b) => b.confidence - a.confidence)
  const best = candidates[0]
  if (best.confidence < 20) return null
  try {
    const rev = await reverseGeocode(best.lat, best.lon)
    if (rev?.address) best.address = { ...best.address, ...rev.address }
    if (rev?.display_name) best.displayName = best.displayName || rev.display_name
  } catch {}
  return best
}

async function geocodeMerchant(data) {
  const results = []
  try {
    const g = await googlePlacesSearch(data)
    if (g && g.confidence >= 50) {
      try {
        const rev = await reverseGeocode(g.lat, g.lon)
        if (rev?.address) g.address = { ...g.address, ...rev.address }
        if (rev?.display_name) g.displayName = g.displayName || rev.display_name
      } catch {}
      results.push(g)
    }
  } catch {}

  try {
    const n = await nominatimSearch(data)
    if (n) results.push(n)
  } catch {}

  if (!results.length) {
    try {
      const p = await photonSearch(data)
      if (p) results.push(p)
    } catch {}
  }

  if (!results.length) return null
  results.sort((a, b) => b.confidence - a.confidence)
  return results[0]
}

function buildAdministrativeAddress(geo) {
  const a = geo?.address
  if (!a) return '-'
  const kelurahan = firstNonEmpty(a.village, a.suburb, a.quarter, a.hamlet, a.neighbourhood)
  const kecamatan = firstNonEmpty(a.city_district, a.district, a.municipality)
  const kabupaten = firstNonEmpty(a.county, a.city, a.town)
  const provinsi = firstNonEmpty(a.state, a.province, a.state_district)
  const parts = []
  if (kelurahan) parts.push(`Kelurahan ${kelurahan}`)
  if (kecamatan) parts.push(`Kecamatan ${kecamatan}`)
  if (kabupaten) parts.push(/^(Kabupaten|Kota)\b/i.test(kabupaten) ? kabupaten : `Kabupaten/Kota ${kabupaten}`)
  if (provinsi) parts.push(/^Provinsi\b/i.test(provinsi) ? provinsi : `Provinsi ${provinsi}`)
  return parts.join(', ') || geo.displayName || '-'
}

function confidenceBadge(c) {
  if (c >= 70) return '🟢 Tinggi'
  if (c >= 45) return '🟡 Sedang'
  if (c >= 20) return '🟠 Rendah'
  return '🔴 Sangat Rendah'
}

function confidenceNote(c) {
  if (c >= 60) return 'Kecocokan publik relatif kuat.'
  if (c >= 30) return 'Lokasi hasil pencocokan publik — perlu diverifikasi.'
  return 'Kecocokan rendah; jangan anggap alamat pasti.'
}

// ── Media helpers ────────────────────────────────────────────────
async function getReply(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

function mediaKind(message) {
  const type = String(message?.media?.type || '').toLowerCase()
  const mime = String(
    message?.media?.mimeType ||
      message?.media?.mime_type ||
      message?.media?.document?.mimeType ||
      message?.document?.mimeType ||
      ''
  ).toLowerCase()
  if (type === 'photo' || mime.startsWith('image/')) {
    if (mime === 'image/gif') return ''
    return 'image'
  }
  return ''
}

async function downloadImageBuffer(client, message) {
  if (!message?.media) throw new Error('Tidak ada media pada pesan.')
  const buf = Buffer.from(await client.downloadAsBuffer(message.media))
  if (!buf.length) throw new Error('Gagal unduh foto.')
  return buf
}

function mapsLink(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return ''
  return `https://www.google.com/maps?q=${lat},${lon}`
}

function buildResultHtml(data, geo, metaInfo, prefix) {
  const admin = geo ? buildAdministrativeAddress(geo) : '-'
  const conf = geo?.confidence || 0
  const badge = confidenceBadge(conf)
  const note = geo ? confidenceNote(conf) : 'Lokasi publik tidak ditemukan.'
  const maps = geo ? mapsLink(geo.lat, geo.lon) : ''
  const brand =
    process.env.WATERMARK_TEXT ||
    process.env.CREDITS_TEXT ||
    'Userbot by @celineveyra'

  const rows = [
    ['Merchant', data.merchantName || '-'],
    ['Kota (QR)', data.merchantCity || '-'],
    ['Kode Pos', data.postalCode || '-'],
    ['NMID', data.nmid || '-'],
    ['Merchant ID', data.merchantId || '-'],
    ['Provider', data.provider || '-'],
    ['MCC', data.mcc || '-'],
    ['Tipe', data.initiationType || '-'],
    ['Mata Uang', data.currencyLabel || 'IDR'],
    ['Nominal', data.amount ? `Rp ${data.amount}` : '(static / kosong)'],
    ['Negara', data.country || 'ID'],
    ['CRC', data.crc?.ok ? `${data.crc.got} ✓` : `${data.crc?.got || '-'} (mismatch)`]
  ]

  if (data.additional?.storeLabel) rows.push(['Store Label', data.additional.storeLabel])
  if (data.additional?.terminal) rows.push(['Terminal', data.additional.terminal])
  if (data.additional?.mobileNumber) rows.push(['Mobile', data.additional.mobileNumber])

  const tableRows = rows
    .map(
      ([k, v]) =>
        `<tr><th>${esc(k)}</th><td><code>${esc(v)}</code></td></tr>`
    )
    .join('')

  const geoBlock = geo
    ? `<h3>📍 Lokasi Publik</h3>
<table bordered striped>
<tr><th>Field</th><th>Detail</th></tr>
<tr><th>Sumber</th><td><b>${esc(geo.source || '-')}</b></td></tr>
<tr><th>Confidence</th><td><b>${esc(badge)}</b> (${Math.round(conf)})</td></tr>
<tr><th>Alamat Admin</th><td>${esc(admin)}</td></tr>
<tr><th>Display</th><td>${esc(geo.displayName || '-')}</td></tr>
<tr><th>Koordinat</th><td><code>${esc(String(geo.lat))}, ${esc(String(geo.lon))}</code></td></tr>
</table>
${maps ? `<p>🗺️ <a href="${esc(maps)}">Buka di Google Maps</a></p>` : ''}
<blockquote>ℹ️ ${esc(note)}</blockquote>`
    : `<blockquote>⚠️ Lokasi publik tidak ditemukan (merchant mungkin tidak terdaftar di peta).</blockquote>`

  const payloadPreview = data.raw.length > 180 ? data.raw.slice(0, 180) + '…' : data.raw

  return `<h2>🔍 OSINT QRIS</h2>
<p>Hasil inspeksi QRIS • decode pass <b>${esc(String(metaInfo.pass))}/${esc(String(metaInfo.totalPasses))}</b></p>
<table bordered striped>
<tr><th>Field</th><th>Detail</th></tr>
${tableRows}
</table>
${geoBlock}
<h3>📦 Payload (salin)</h3>
<pre>${esc(payloadPreview)}</pre>
<blockquote>💡 Reply foto QRIS lalu ketik <code>${esc(prefix)}trackqris</code></blockquote>
<footer>${esc(brand)}</footer>`
}

function buildGuide(prefix) {
  return usageGuideHtml({
    prefix,
    command: 'trackqris',
    title: 'Track QRIS',
    description:
      'Decode & OSINT QRIS Indonesia: merchant, NMID, provider, CRC, dan perkiraan lokasi publik (Nominatim / Google / Photon).',
    usage: `${prefix}trackqris  (reply foto QRIS)`,
    example: `${prefix}trackqris`,
    tip: 'Bisa juga kirim foto dengan caption perintah ini. Foto harus tajam dan seluruh QR terlihat.',
    brand: process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra'
  })
}

// ── Handler ──────────────────────────────────────────────────────
export async function execute(ctx) {
  const client = ctx.client
  const msg = ctx.msg
  const prefix = ctx.prefix || process.env.DEFAULT_PREFIX || '.'

  const replyText = (text, extra = {}) =>
    client.sendText(msg.chat.id, text, { replyTo: msg.id, ...extra })

  try {
    // Ambil foto: reply dulu, fallback media di pesan sendiri
    let target = null
    const replied = await getReply(client, msg)
    if (replied && mediaKind(replied) === 'image') target = replied
    else if (mediaKind(msg) === 'image') target = msg

    if (!target) {
      const guide = buildGuide(prefix)
      // Coba rich HTML; fallback plain
      try {
        if (typeof ctx.rich?.reply === 'function') {
          return await ctx.rich.reply(guide)
        }
        if (typeof client.sendText === 'function') {
          return await client.sendText(msg.chat.id, guide, {
            replyTo: msg.id,
            parseMode: 'html'
          })
        }
      } catch {}
      return replyText(
        `Cara pakai:\n${prefix}trackqris (reply foto QRIS)\n\nKirim / reply foto QRIS yang jelas.`
      )
    }

    const status = await replyText('⏳ Membaca QRIS…')

    let buffer
    try {
      buffer = await downloadImageBuffer(client, target)
    } catch (e) {
      const err = String(e?.message || e).slice(0, 180)
      try {
        if (status?.id) await client.editMessage(msg.chat.id, status.id, `❌ Gagal unduh foto: ${err}`)
      } catch {}
      return replyText(`❌ Gagal unduh foto: ${err}`)
    }

    let decoded
    try {
      decoded = await decodeQrRobust(buffer)
    } catch (e) {
      const err = String(e?.message || e).slice(0, 220)
      try {
        if (status?.id) await client.editMessage(msg.chat.id, status.id, `❌ ${err}`)
      } catch {}
      return replyText(`❌ ${err}`)
    }

    let data
    try {
      data = decodeQRISPayload(decoded.payload)
    } catch (e) {
      const err = String(e?.message || e).slice(0, 220)
      try {
        if (status?.id) await client.editMessage(msg.chat.id, status.id, `❌ Payload QRIS: ${err}`)
      } catch {}
      return replyText(`❌ Payload QRIS: ${err}`)
    }

    try {
      if (status?.id) {
        await client.editMessage(msg.chat.id, status.id, '⏳ Mencari lokasi publik…')
      }
    } catch {}

    let geo = null
    try {
      geo = await geocodeMerchant(data)
    } catch (e) {
      console.warn('[trackqris] geocode error', e?.message || e)
    }

    const html = buildResultHtml(data, geo, decoded, prefix)

    // Kirim hasil
    try {
      if (typeof ctx.rich?.reply === 'function') {
        try {
          if (status?.id) await client.deleteMessages(msg.chat.id, [status.id]).catch(() => {})
        } catch {}
        return await ctx.rich.reply(html)
      }
    } catch (e) {
      console.warn('[trackqris] rich fail', e?.message || e)
    }

    // Fallback HTML biasa
    try {
      if (status?.id) {
        await client.editMessage(msg.chat.id, status.id, html, { parseMode: 'html' })
        return
      }
    } catch {}

    // Plain text fallback (anti-error)
    const plain = [
      '🔍 OSINT QRIS',
      `Merchant: ${data.merchantName || '-'}`,
      `Kota: ${data.merchantCity || '-'}`,
      `Kode Pos: ${data.postalCode || '-'}`,
      `NMID: ${data.nmid || '-'}`,
      `Provider: ${data.provider || '-'}`,
      `Tipe: ${data.initiationType || '-'}`,
      geo
        ? `Lokasi (${geo.source}): ${geo.displayName || '-'} | ${geo.lat},${geo.lon}`
        : 'Lokasi: tidak ditemukan',
      `CRC: ${data.crc?.got || '-'} ${data.crc?.ok ? 'OK' : 'mismatch'}`
    ].join('\n')

    try {
      if (status?.id) await client.editMessage(msg.chat.id, status.id, plain)
      else await replyText(plain)
    } catch {
      await replyText(plain)
    }
  } catch (error) {
    console.error('[trackqris]', error?.message || error)
    const err = String(error?.message || error || 'UNKNOWN').slice(0, 200)
    return replyText(`❌ Gagal proses QRIS: ${err}`)
  }
}

export default function register({ registry }) {
  if (registry.get('trackqris')) return
  registry.register(
    ['trackqris', 'osintqris', 'inspectqris', 'qrisosint'],
    execute,
    {
      primary: 'trackqris',
      title: meta.title,
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji,
      aliases: meta.aliases
    }
  )
}
