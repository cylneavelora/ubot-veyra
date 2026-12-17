import { registerMediaAction } from '../core/helpers/media-actions.js'

export const meta = {
  title: 'CEK GEMPA',
  description: 'Cek gempabumi terbaru dari data resmi BMKG lengkap dengan peta guncangan.',
  usage: '{prefix}gempa',
  category: 'Informasi',
  emoji: 'premium',
  aliases: ['gempa', 'cekgempa']
}

const BMKG_API = String(
  process.env.BMKG_GEMPA_API ||
  'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json'
).trim()

const BMKG_INFO_URL = 'https://www.bmkg.go.id/gempabumi'
const BMKG_OPEN_DATA_URL = 'https://data.bmkg.go.id/gempabumi/'
const BMKG_STATIC_BASE = 'https://static.bmkg.go.id'

const FETCH_TIMEOUT_MS = Math.max(
  5000,
  Number(process.env.BMKG_GEMPA_TIMEOUT_MS || 15000)
)

const CACHE_TTL_MS = Math.max(
  5000,
  Number(process.env.BMKG_GEMPA_CACHE_MS || 20000)
)

const CACHE_KEY = Symbol.for('celine.bmkg.gempa.latest.v1')

function cache() {
  const current = globalThis[CACHE_KEY]
  if (current && typeof current === 'object') return current

  const state = {
    value: null,
    fetchedAt: 0
  }
  globalThis[CACHE_KEY] = state
  return state
}

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function clean(value = '') {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

function errText(error) {
  return clean(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[BMKG]')
    .slice(0, 220)
}

function safeShakemapFile(value = '') {
  const file = String(value || '')
    .trim()
    .split('/')
    .pop()

  if (!file || !/^[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp)$/i.test(file)) {
    return ''
  }

  return file
}

function shakemapUrl(gempa = {}) {
  const file = safeShakemapFile(gempa?.Shakemap)
  return file ? `${BMKG_STATIC_BASE}/${encodeURIComponent(file)}` : ''
}

function normalizeGempa(raw = {}) {
  const gempa = raw && typeof raw === 'object' ? raw : {}

  const normalized = {
    tanggal: clean(gempa.Tanggal),
    jam: clean(gempa.Jam),
    dateTime: clean(gempa.DateTime),
    coordinates: clean(gempa.Coordinates),
    lintang: clean(gempa.Lintang),
    bujur: clean(gempa.Bujur),
    magnitude: clean(gempa.Magnitude),
    kedalaman: clean(gempa.Kedalaman),
    wilayah: clean(gempa.Wilayah),
    potensi: clean(gempa.Potensi),
    dirasakan: clean(gempa.Dirasakan),
    shakemap: clean(gempa.Shakemap)
  }

  if (!normalized.magnitude || !normalized.wilayah || !normalized.tanggal || !normalized.jam) {
    throw new Error('BMKG_DATA_TIDAK_LENGKAP')
  }

  return normalized
}

async function fetchBmkgJson() {
  const response = await fetch(BMKG_API, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'CelineUserbot/1.0 BMKG-Earthquake-Info'
    }
  })

  if (!response.ok) {
    throw new Error(`BMKG_HTTP_${response.status}`)
  }

  const contentType = String(response.headers.get('content-type') || '').toLowerCase()
  if (contentType && !contentType.includes('json')) {
    throw new Error('BMKG_RESPONSE_BUKAN_JSON')
  }

  const json = await response.json()
  const raw = json?.Infogempa?.gempa

  if (!raw || Array.isArray(raw) || typeof raw !== 'object') {
    throw new Error('BMKG_FORMAT_TIDAK_VALID')
  }

  return normalizeGempa(raw)
}

async function getLatestGempa() {
  const state = cache()
  const age = Date.now() - Number(state.fetchedAt || 0)

  if (state.value && age >= 0 && age < CACHE_TTL_MS) {
    return {
      ...state.value,
      cache: true
    }
  }

  let lastError = null

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const value = await fetchBmkgJson()
      state.value = value
      state.fetchedAt = Date.now()
      return {
        ...value,
        cache: false
      }
    } catch (error) {
      lastError = error
      if (attempt < 2) {
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 700)
          timer.unref?.()
        })
      }
    }
  }

  // Jika BMKG sedang timeout singkat tetapi cache lama ada, lebih baik tampilkan
  // data terakhir dengan penanda cache daripada command tidak membalas sama sekali.
  if (state.value) {
    return {
      ...state.value,
      cache: true,
      stale: true
    }
  }

  throw lastError || new Error('BMKG_FETCH_FAILED')
}

function magnitudeLabel(value = '') {
  const mag = Number(String(value || '').replace(',', '.'))

  if (!Number.isFinite(mag)) return 'TERCATAT'
  if (mag >= 7) return 'SANGAT KUAT'
  if (mag >= 6) return 'KUAT'
  if (mag >= 5) return 'MENENGAH'
  if (mag >= 3) return 'RINGAN'
  return 'MIKRO'
}

function tsunamiFlag(text = '') {
  const value = String(text || '').toLowerCase()

  if (/tidak\s+berpotensi\s+tsunami/.test(value)) return 'TIDAK BERPOTENSI'
  if (/berpotensi\s+tsunami/.test(value)) return 'BERPOTENSI'
  return ''
}

function resultHtml(rich, gempa, imageUrl) {
  const tsunami = tsunamiFlag(gempa.potensi)
  const map = imageUrl
    ? `
<figure>
<img src="${esc(imageUrl)}"/>
<figcaption>${rich.emoji('chart')} PETA GUNCANGAN • SHAKEMAP BMKG</figcaption>
</figure>`
    : ''

  const cacheNote = gempa.stale
    ? `<blockquote>${rich.emoji('time')} BMKG sedang sulit diakses. Data yang tampil adalah cache terakhir yang berhasil diterima.</blockquote>`
    : ''

  return `
${map}

<h1>${rich.emoji('status')} CEK GEMPA BMKG</h1>
<p><b>Informasi gempabumi terbaru Indonesia</b> • sumber resmi BMKG</p>

<blockquote>${rich.emoji('sparkle')} ${esc(gempa.wilayah)}</blockquote>

<h2>${rich.emoji('chart')} PARAMETER GEMPA</h2>
<table bordered striped>
<tr><th>${rich.emoji('star')} Magnitudo</th><td><b>M ${esc(gempa.magnitude)}</b> • ${esc(magnitudeLabel(gempa.magnitude))}</td></tr>
<tr><th>${rich.emoji('time')} Waktu</th><td><b>${esc(gempa.tanggal)}</b><br><code>${esc(gempa.jam)}</code></td></tr>
<tr><th>${rich.emoji('folder')} Kedalaman</th><td><b>${esc(gempa.kedalaman || '-')}</b></td></tr>
<tr><th>${rich.emoji('tag')} Koordinat</th><td><code>${esc(gempa.lintang || '-')} • ${esc(gempa.bujur || '-')}</code></td></tr>
<tr><th>${rich.emoji('id')} Lat, Long</th><td><code>${esc(gempa.coordinates || '-')}</code></td></tr>
</table>

<h2>${rich.emoji('info')} DAMPAK & STATUS</h2>
<table bordered striped>
<tr><th>${rich.emoji('status')} Potensi</th><td><b>${esc(gempa.potensi || '-')}</b>${tsunami ? `<br><b>${esc(tsunami)}</b>` : ''}</td></tr>
<tr><th>${rich.emoji('group')} Dirasakan</th><td><b>${esc(gempa.dirasakan || 'Belum ada informasi dirasakan')}</b></td></tr>
<tr><th>${rich.emoji('check')} Sumber</th><td><b>BMKG</b><br><small>Badan Meteorologi, Klimatologi, dan Geofisika</small></td></tr>
</table>

<details open>
<summary>${rich.emoji('info')} CATATAN PENTING</summary>
<p>Parameter gempa dapat diperbarui setelah analisis lanjutan BMKG. Gunakan informasi resmi BMKG sebagai rujukan utama dan hindari menyebarkan informasi yang belum terverifikasi.</p>
</details>

${cacheNote}

<footer>${rich.emoji('check')} DATA RESMI BMKG • UPDATE OTOMATIS</footer>`.trim()
}

function errorHtml(rich, prefix, error) {
  return `
<h1>${rich.emoji('cancel')} CEK GEMPA BMKG</h1>
<p>Data gempa belum berhasil diambil dari server BMKG.</p>
<table bordered striped>
<tr><th>${rich.emoji('code')} Command</th><td><code>${esc(prefix)}gempa</code> • <code>${esc(prefix)}cekgempa</code></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<blockquote>${rich.emoji('refresh')} Coba lagi beberapa saat. Module tidak menggunakan sumber gempa pihak ketiga.</blockquote>
<footer>${rich.emoji('info')} SUMBER • BMKG</footer>`.trim()
}

export async function run({ self, msg, prefix, rich }) {
  try {
    const gempa = await getLatestGempa()
    const imageUrl = shakemapUrl({ Shakemap: gempa.shakemap })

    let mapCallback = ''
    if (imageUrl && self?.id && msg?.chat?.id) {
      mapCallback = registerMediaAction({
        ownerId: self.id,
        chatId: msg.chat.id,
        kind: 'photo',
        url: imageUrl,
        fileName: safeShakemapFile(gempa.shakemap) || 'shakemap-bmkg.jpg',
        label: `Shakemap BMKG M ${gempa.magnitude}`
      })
    }

    const buttons = []

    if (mapCallback) {
      buttons.push(
        rich.button('AMBIL PETA', {
          callbackData: mapCallback,
          style: 'success',
          emoji: 'chart'
        })
      )
    }

    buttons.push(
      rich.button('INFO RESMI BMKG', {
        url: BMKG_INFO_URL,
        style: 'primary',
        emoji: 'info'
      })
    )

    return rich.reply(resultHtml(rich, gempa, imageUrl), {
      title: `CEK GEMPA • M ${gempa.magnitude}`,
      description: gempa.wilayah.slice(0, 120),
      ...(imageUrl ? { thumbnailUrl: imageUrl } : {}),
      replyMarkup: {
        inline_keyboard: [
          buttons,
          [
            rich.button('DATA TERBUKA BMKG', {
              url: BMKG_OPEN_DATA_URL,
              style: 'primary',
              emoji: 'database'
            })
          ]
        ]
      }
    })
  } catch (error) {
    console.error('[CEK GEMPA BMKG]', error?.stack || error?.message || error)

    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'CEK GEMPA BMKG • Gagal',
      description: 'Server BMKG belum dapat diakses.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['gempa', 'cekgempa'], run, {
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    aliases: meta.aliases
  })
}
