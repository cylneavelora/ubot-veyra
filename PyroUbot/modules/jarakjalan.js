const API_BASE = String(
  process.env.JARAKJALAN_API ||
  'https://api.ikyyxd.my.id/tools/jarak'
).trim()

const API_TIMEOUT_MS = Math.max(
  5000,
  Number(process.env.JARAKJALAN_TIMEOUT_MS || 20000)
)

const PREMIUM = Object.freeze({
  topMedal: '6258291392116691626',
  topStar: '4936468614967460670',
  cap: '5424942942122964312',
  giftTop: '5280933624990955096',
  moon: '5267231541150369367',
  ghost: '5976451562229210124',
  glow: '5350830008665400761',
  mushroom: '5210694082019482951',
  thumbs1: '5350797680446567268',
  alphabet: '5211102980085932649',
  blackCat: '5211187127085198061',
  rice: '5188256863627535342',
  skullBottom: '5264872878255391549',
  puzzle: '5425077563577890102',
  alien: '6097933166008341599',
  grin: '5190715139699010788',
  starBtn: '5348425153397160578',
  candy: '5395471503603037530',
  thumbs2: '5463075238029848646',
  keyboard: '5190500356974472463',
  laugh: '6100521570998948264',
  mntb: '4956259055468282692',
  mntb1: '4972059574430335804',
  mntb2: '6035353718684129368',
  mntb3: '5805523262691611326',
  mntb4: '5474141032289441762',
  mntb5: '5467836213572424390',
  mntb6: '5416081784641168838',
  mntb7: '4956395910306202687',
  mntb8: '5228740817337727023'
})

const LOCATION_ALIASES = new Map([
  ['bondowo', 'bondowoso'],
  ['jogja', 'yogyakarta'],
  ['jogjakarta', 'yogyakarta'],
  ['yogya', 'yogyakarta'],
  ['surabya', 'surabaya'],
  ['bandung kota', 'bandung'],
  ['jaksel', 'jakarta selatan'],
  ['jakpus', 'jakarta pusat'],
  ['jakbar', 'jakarta barat'],
  ['jaktim', 'jakarta timur'],
  ['jakut', 'jakarta utara']
])

function pe(rich, key) {
  return rich.emoji(PREMIUM[key] || PREMIUM.glow)
}

export const meta = {
  title: 'JARAK JALAN',
  description: 'Cek jarak perjalanan antara dua lokasi.',
  usage: '{prefix}jarakjalan <asal> <tujuan>',
  category: 'Tools',
  emoji: 'premium',
  aliases: ['jarakjalan', 'jarak']
}

function clean(value = '') {
  return String(value ?? '').trim()
}

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function normalizeKey(value = '') {
  return clean(value)
    .toLowerCase()
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
}

function normalizeLocation(value = '') {
  const original = clean(value).replace(/\s+/g, ' ')
  const key = normalizeKey(original)
  return LOCATION_ALIASES.get(key) || original
}

function parseLooseNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : NaN
  }

  const raw = clean(value)
  if (!raw) return NaN

  // API umumnya mengirim angka murni. Ini juga menerima string seperti
  // "873 km", "873.5", atau "873,5" tanpa bergantung pada format tertentu.
  const normalized = raw
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/[^0-9.+-]/g, '')

  const num = Number(normalized)
  return Number.isFinite(num) ? num : NaN
}

function formatNumber(value, maximumFractionDigits = 2) {
  const num = Number(value)
  if (!Number.isFinite(num)) return '-'

  try {
    return new Intl.NumberFormat('id-ID', {
      maximumFractionDigits
    }).format(num)
  } catch {
    return String(num)
  }
}

function parseLocations(rawArgs = '') {
  const raw = clean(rawArgs)
  if (!raw) return null

  // Paling aman untuk nama lokasi yang mengandung spasi.
  for (const separator of ['|', ',']) {
    if (!raw.includes(separator)) continue

    const index = raw.indexOf(separator)
    const from = clean(raw.slice(0, index))
    const to = clean(raw.slice(index + 1))

    if (from && to) {
      return {
        from: normalizeLocation(from),
        to: normalizeLocation(to),
        inputFrom: from,
        inputTo: to
      }
    }
  }

  // Format cepat: jarakjalan bondowoso surabaya
  // Kata pertama dianggap asal, seluruh sisanya dianggap tujuan.
  const parts = raw.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    const from = parts[0]
    const to = parts.slice(1).join(' ')

    return {
      from: normalizeLocation(from),
      to: normalizeLocation(to),
      inputFrom: from,
      inputTo: to
    }
  }

  return null
}

function usageHtml(rich, prefix = '.') {
  const p = esc(prefix)

  return `
<h1>${pe(rich, 'topMedal')} JARAK JALAN</h1>
<p>${pe(rich, 'glow')} Cek jarak perjalanan antara <b>lokasi asal</b> dan <b>lokasi tujuan</b>.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(rich, 'keyboard')} Format 1</th><td><code>${p}jarakjalan bondowoso surabaya</code></td></tr>
<tr><th>${pe(rich, 'puzzle')} Format 2</th><td><code>${p}jarakjalan Jakarta Selatan|Bandung</code></td></tr>
<tr><th>${pe(rich, 'candy')} Format 3</th><td><code>${p}jarakjalan Surabaya,Bali</code></td></tr>
</table>
<details open>
<summary>${pe(rich, 'topStar')} CARA PAKAI</summary>
<ul>
<li>${pe(rich, 'mntb6')} Bagian pertama = <b>lokasi asal</b>.</li>
<li>${pe(rich, 'mntb7')} Bagian kedua = <b>lokasi tujuan</b>.</li>
<li>${pe(rich, 'alphabet')} Untuk nama lokasi panjang, gunakan <code>|</code> atau <code>,</code>.</li>
</ul>
</details>
<footer>${pe(rich, 'thumbs2')} Masukkan dua lokasi untuk mulai.</footer>`.trim()
}

function resultHtml(rich, data) {
  const from = clean(data?.from) || '-'
  const to = clean(data?.to) || '-'
  const km = formatNumber(data?.distance_km)
  const meter = formatNumber(data?.distance_meter, 0)

  return `
<h1>${pe(rich, 'topMedal')} JARAK JALAN</h1>
<p>${pe(rich, 'mntb3')} Jarak perjalanan berhasil ditemukan.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(rich, 'mntb6')} Lokasi Asal</th><td><b>${esc(from)}</b></td></tr>
<tr><th>${pe(rich, 'mntb7')} Lokasi Tujuan</th><td><b>${esc(to)}</b></td></tr>
<tr><th>${pe(rich, 'mntb')} Jarak KM</th><td><b>${esc(km)} KM</b></td></tr>
<tr><th>${pe(rich, 'alphabet')} Jarak Meter</th><td><code>${esc(meter)} m</code></td></tr>
<tr><th>${pe(rich, 'thumbs1')} Status</th><td><b>BERHASIL</b></td></tr>
</table>
<details open>
<summary>${pe(rich, 'starBtn')} RINGKASAN</summary>
<ul>
<li>${pe(rich, 'cap')} Dari <b>${esc(from)}</b>.</li>
<li>${pe(rich, 'moon')} Menuju <b>${esc(to)}</b>.</li>
<li>${pe(rich, 'giftTop')} Total sekitar <b>${esc(km)} KM</b>.</li>
</ul>
</details>
<footer>${pe(rich, 'glow')} JARAK JALAN • MEYMELL</footer>`.trim()
}

function errorHtml(rich, prefix = '.', parsed = null, message = '') {
  const from = clean(parsed?.inputFrom || parsed?.from)
  const to = clean(parsed?.inputTo || parsed?.to)
  const detail = clean(message)

  return `
<h1>${pe(rich, 'skullBottom')} JARAK JALAN</h1>
<p>${pe(rich, 'ghost')} Lokasi belum berhasil ditemukan.</p>
<hr>
<table bordered striped compact>
${from ? `<tr><th>${pe(rich, 'mntb6')} Asal</th><td><b>${esc(from)}</b></td></tr>` : ''}
${to ? `<tr><th>${pe(rich, 'mntb7')} Tujuan</th><td><b>${esc(to)}</b></td></tr>` : ''}
<tr><th>${pe(rich, 'keyboard')} Contoh</th><td><code>${esc(prefix)}jarakjalan bondowoso|surabaya</code></td></tr>
<tr><th>${pe(rich, 'topStar')} Status</th><td><b>COBA LAGI</b></td></tr>
</table>
${detail ? `<blockquote>${pe(rich, 'mntb8')} ${esc(detail)}</blockquote>` : ''}
<footer>${pe(rich, 'thumbs2')} Pastikan nama kota/lokasi ditulis lengkap.</footer>`.trim()
}

function unwrapPayload(json) {
  if (!json || typeof json !== 'object') return null

  const candidates = [
    json,
    json.data,
    json.result,
    json.data?.result,
    json.result?.data
  ]

  for (const item of candidates) {
    if (!item || typeof item !== 'object') continue

    const from = clean(
      item.from ?? item.origin ?? item.asal ?? item.start ?? item.source
    )
    const to = clean(
      item.to ?? item.destination ?? item.tujuan ?? item.end ?? item.target
    )

    let km = parseLooseNumber(
      item.distance_km ?? item.distanceKm ?? item.km ?? item.distance
    )
    let meter = parseLooseNumber(
      item.distance_meter ?? item.distance_m ?? item.distanceMeter ?? item.meter ?? item.meters
    )

    if (!Number.isFinite(km) && Number.isFinite(meter)) {
      km = meter / 1000
    }

    if (!Number.isFinite(meter) && Number.isFinite(km)) {
      meter = km * 1000
    }

    if (from && to && Number.isFinite(km) && Number.isFinite(meter)) {
      return {
        ...item,
        from,
        to,
        distance_km: km,
        distance_meter: meter
      }
    }
  }

  return null
}

async function fetchJson(url) {
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json,text/plain;q=0.9,*/*;q=0.8',
      'Cache-Control': 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/JarakJalan'
    }
  })

  const text = await response.text().catch(() => '')
  let json = null

  if (text) {
    try {
      json = JSON.parse(text)
    } catch {}
  }

  return { response, json, text }
}

function getApiMessage(json, text = '') {
  const candidates = [
    json?.message,
    json?.msg,
    json?.error,
    json?.data?.message,
    json?.result?.message
  ]

  for (const item of candidates) {
    const value = clean(item)
    if (value) return value
  }

  const raw = clean(text)
  if (raw && raw.length <= 180 && !raw.startsWith('<')) return raw
  return ''
}

async function requestDistance(from, to) {
  const endpoint = new URL(API_BASE)
  endpoint.searchParams.set('from', from)
  endpoint.searchParams.set('to', to)
  endpoint.searchParams.set('_t', String(Date.now()))

  let firstError = null

  // Utama: endpoint sesuai konfigurasi (default HTTPS).
  // Fallback: HTTP lama hanya jika konfigurasi default HTTPS benar-benar gagal.
  const urls = [endpoint.toString()]

  if (/^https:\/\/api\.ikyyxd\.my\.id\//i.test(endpoint.toString())) {
    urls.push(endpoint.toString().replace(/^https:/i, 'http:'))
  }

  for (const url of [...new Set(urls)]) {
    try {
      const { response, json, text } = await fetchJson(url)
      const payload = unwrapPayload(json)

      // Beberapa API tetap mengirim JSON valid meskipun status HTTP-nya tidak 2xx.
      if (payload) return payload

      const apiMessage = getApiMessage(json, text)
      const statusFalse = json?.status === false || json?.success === false

      if (statusFalse) {
        throw new Error(apiMessage || 'Lokasi tidak ditemukan oleh layanan.')
      }

      if (!response.ok) {
        throw new Error(apiMessage || `HTTP_${response.status}`)
      }

      throw new Error(apiMessage || 'Data jarak tidak lengkap.')
    } catch (error) {
      firstError ||= error
    }
  }

  throw firstError || new Error('Layanan jarak tidak dapat diakses.')
}

export async function run({ prefix, rich, rawArgs }) {
  const parsed = parseLocations(rawArgs)

  if (!parsed) {
    return rich.reply(
      usageHtml(rich, prefix),
      {
        title: 'JARAK JALAN',
        description: 'Masukkan lokasi asal dan tujuan.'
      }
    )
  }

  try {
    const data = await requestDistance(parsed.from, parsed.to)

    return rich.reply(
      resultHtml(rich, data),
      {
        title: 'JARAK JALAN',
        description: `${clean(data.from)} → ${clean(data.to)}`
      }
    )
  } catch (error) {
    console.error(
      '[JARAKJALAN ERROR]',
      error?.stack || error?.message || error
    )

    let friendly = clean(error?.message)

    if (!friendly || /^HTTP_\d+$/i.test(friendly)) {
      friendly = 'Nama lokasi tidak ditemukan atau layanan sedang bermasalah.'
    }

    // Kasus yang tampak pada screenshot: bondowo -> bondowoso.
    const wasNormalized =
      normalizeKey(parsed.inputFrom) !== normalizeKey(parsed.from) ||
      normalizeKey(parsed.inputTo) !== normalizeKey(parsed.to)

    if (wasNormalized) {
      friendly = `Sudah dicoba sebagai ${parsed.from} → ${parsed.to}, tetapi data belum tersedia.`
    }

    return rich.reply(
      errorHtml(rich, prefix, parsed, friendly),
      {
        title: 'JARAK JALAN • Gagal',
        description: 'Belum bisa menghitung jarak perjalanan.'
      }
    )
  }
}

export default function register({ registry }) {
  registry.register(
    ['jarakjalan', 'jarak'],
    run,
    {
      title: meta.title,
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji,
      aliases: meta.aliases
    }
  )
}
