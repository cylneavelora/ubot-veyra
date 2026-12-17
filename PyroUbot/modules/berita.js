export const meta = {
  title: 'BERITA CNN',
  description: 'Ambil 1 berita random dari CNN Indonesia dengan tampilan full rich.',
  usage: '{prefix}berita',
  category: 'News',
  emoji: 'premium',
  aliases: ['berita']
}

const API_BASES = [
  String(process.env.BERITA_CNN_API || 'https://api.ikyyxd.my.id/berita/cnn').trim(),
  'http://api.ikyyxd.my.id/berita/cnn'
]

const API_TIMEOUT_MS = Math.max(10000, Number(process.env.BERITA_CNN_TIMEOUT_MS || 45000))
const LAST_NEWS_CACHE_KEY = Symbol.for('celine.berita.cnn.last.v2')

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

function errText(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220)
}

function normalizeUrl(value = '') {
  const raw = clean(value)
  if (!raw) return ''

  try {
    const url = new URL(raw)
    if (!/^https?:$/i.test(url.protocol)) return ''
    return url.toString()
  } catch {
    return ''
  }
}

function uniqByLink(items = []) {
  const out = []
  const seen = new Set()

  for (const item of Array.isArray(items) ? items : []) {
    const link = normalizeUrl(item?.link)
    if (!link || seen.has(link)) continue
    seen.add(link)
    out.push({
      title: clean(item?.title),
      link,
      pubDate: clean(item?.pubDate),
      thumbnail: normalizeUrl(item?.thumbnail)
    })
  }

  return out
}

function lastNewsStore() {
  const existing = globalThis[LAST_NEWS_CACHE_KEY]
  if (existing instanceof Map) return existing
  const map = new Map()
  globalThis[LAST_NEWS_CACHE_KEY] = map
  return map
}

function randomIndex(length = 0) {
  return Math.floor(Math.random() * Math.max(1, length))
}

function pickRandomNews(items = [], bucketId = 'global') {
  const list = Array.isArray(items) ? items : []
  if (!list.length) return null

  const store = lastNewsStore()
  const previousLink = store.get(String(bucketId)) || ''

  let pool = list
  if (list.length > 1 && previousLink) {
    const filtered = list.filter((item) => item.link !== previousLink)
    if (filtered.length) pool = filtered
  }

  const picked = pool[randomIndex(pool.length)] || list[0]
  if (picked?.link) store.set(String(bucketId), picked.link)
  return picked
}

async function fetchBeritaList() {
  let lastError = null

  for (const base of API_BASES) {
    const endpoint = normalizeUrl(base)
    if (!endpoint) continue

    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
          'User-Agent': 'Mozilla/5.0 CelineUserbot/BeritaCNN'
        }
      })

      if (!response.ok) throw new Error(`BERITA_CNN_HTTP_${response.status}`)

      const json = await response.json().catch(() => null)
      if (json?.status !== true) {
        throw new Error(clean(json?.message || json?.error || 'BERITA_CNN_STATUS_FALSE'))
      }

      const list = uniqByLink(json?.result)
      if (!list.length) throw new Error('BERITA_CNN_RESULT_EMPTY')

      return {
        source: clean(json?.source || 'CNN Indonesia'),
        creator: 'MEYMELL',
        items: list
      }
    } catch (error) {
      lastError = error
    }
  }

  throw lastError || new Error('BERITA_CNN_FETCH_FAILED')
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('rocket')} BERITA CNN</h1>
<p>${rich.emoji('sparkle')} Ambil <b>1 berita random</b> dari <b>CNN Indonesia</b>. Hasil akan menampilkan foto thumbnail dan teks berita dalam satu rich message.</p>
<hr>
<h2>${rich.emoji('info')} CARA PAKAI</h2>
<table bordered striped>
<tr><th>${rich.emoji('module')} Command</th><td><code>${esc(prefix)}berita</code></td></tr>
<tr><th>${rich.emoji('star')} Hasil</th><td><b>1 BERITA RANDOM</b></td></tr>
<tr><th>${rich.emoji('check')} Creator</th><td><b>MEYMELL</b></td></tr>
<tr><th>${rich.emoji('tag')} Sumber</th><td><b>CNN Indonesia</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('sparkle')} CATATAN</summary>
<p>Setiap memakai command <code>${esc(prefix)}berita</code>, bot akan mencoba memilih berita acak dan menghindari hasil yang sama persis dengan hasil sebelumnya selama masih ada berita lain.</p>
</details>
<footer>${rich.emoji('check')} BERITA CNN • RANDOM • FULL RICH</footer>`.trim()
}

function resultHtml(rich, item, source = 'CNN Indonesia') {
  const title = clean(item?.title) || 'Tanpa Judul'
  const link = normalizeUrl(item?.link)
  const pubDate = clean(item?.pubDate || '-')
  const thumbnail = normalizeUrl(item?.thumbnail)

  return `
${thumbnail ? `<figure><img src="${esc(thumbnail)}"/><figcaption>${rich.emoji('star')} FOTO BERITA • CNN INDONESIA</figcaption></figure>` : ''}
<h1>${rich.emoji('rocket')} BERITA CNN</h1>
<p>${rich.emoji('check')} Berikut <b>1 berita random</b> dari <b>${esc(source)}</b>.</p>
<hr>
<h2>${rich.emoji('info')} JUDUL BERITA</h2>
<p><b>${esc(title)}</b></p>
<hr>
<table bordered striped>
<tr><th>${rich.emoji('star')} Sumber</th><td><b>${esc(source)}</b></td></tr>
<tr><th>${rich.emoji('time')} Publish</th><td><b>${esc(pubDate)}</b></td></tr>
<tr><th>${rich.emoji('check')} Creator</th><td><b>MEYMELL</b></td></tr>
<tr><th>${rich.emoji('module')} Status</th><td><b>READY • RANDOM 1 BERITA</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('tag')} LINK BERITA</summary>
<p><code>${esc(link || '-')}</code></p>
</details>
<footer>${rich.emoji('check')} BERITA CNN • RANDOM NEWS • MEYMELL</footer>`.trim()
}

function errorHtml(rich, prefix, error) {
  return `
<h1>${rich.emoji('cancel')} BERITA CNN</h1>
<p>${rich.emoji('time')} Gagal mengambil berita dari CNN Indonesia.</p>
<hr>
<table bordered striped>
<tr><th>${rich.emoji('module')} Command</th><td><code>${esc(prefix)}berita</code></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<details open>
<summary>${rich.emoji('info')} COBA LAGI</summary>
<p>Silakan coba lagi beberapa saat. Jika API sedang lambat, bot bisa gagal sementara.</p>
</details>
<footer>${rich.emoji('cancel')} BERITA CNN • FAILED</footer>`.trim()
}

export async function run({ prefix, rich, msg, rawArgs }) {
  if (clean(rawArgs)) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'BERITA CNN',
      description: 'Cukup ketik command tanpa argumen.'
    })
  }

  try {
    const data = await fetchBeritaList()
    const bucketId = String(msg?.chat?.id || 'global')
    const picked = pickRandomNews(data.items, bucketId)

    if (!picked) throw new Error('BERITA_CNN_PICK_EMPTY')

    return rich.reply(resultHtml(rich, picked, data.source), {
      title: 'BERITA CNN',
      description: clean(picked.title).slice(0, 120) || '1 berita random dari CNN Indonesia',
      thumbnailUrl: normalizeUrl(picked.thumbnail),
      replyMarkup: {
        inline_keyboard: [[
          rich.button('BACA BERITA', {
            url: picked.link,
            style: 'primary',
            emoji: 'rocket'
          })
        ]]
      }
    })
  } catch (error) {
    console.error('[BERITA CNN ERROR]', error?.stack || error?.message || error)

    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'BERITA CNN • Gagal',
      description: 'Tidak bisa mengambil berita CNN saat ini.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['berita'], run, {
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
