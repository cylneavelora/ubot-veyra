import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'BUGURUKU',
  description: 'Ambil 1 artikel random dari Buguruku dengan page random.',
  usage: '{prefix}buguruku',
  category: 'News',
  emoji: 'premium',
  aliases: ['buguruku', 'guruku']
}

const API_BASE = String(
  process.env.BUGURUKU_API ||
  'https://v2.api-varhad.my.id/berita/buguruku'
).trim()

const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.BUGURUKU_TIMEOUT_MS || 30000)
)

const RANDOM_PAGE_MAX = Math.max(
  3,
  Math.min(100, Number(process.env.BUGURUKU_RANDOM_PAGE_MAX || 20))
)

const PAGE_TRIES = Math.max(
  3,
  Math.min(12, Number(process.env.BUGURUKU_PAGE_TRIES || 6))
)

const PREVIEW_TIMEOUT_MS = Math.max(
  6000,
  Number(process.env.BUGURUKU_PREVIEW_TIMEOUT_MS || 12000)
)

const MAX_PREVIEW_BYTES = Math.max(
  50 * 1024,
  Math.min(8 * 1024 * 1024, Number(process.env.BUGURUKU_PREVIEW_MAX_BYTES || 3 * 1024 * 1024))
)

const LAST_ITEM_KEY = Symbol.for('celine.buguruku.last.v2')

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

function normalizeUrl(value = '', base = '') {
  const raw = clean(value)
  if (!raw) return ''

  if (raw.startsWith('data:image/')) {
    return raw
  }

  try {
    const url = base ? new URL(raw, base) : new URL(raw)
    if (!/^https?:$/i.test(url.protocol)) return ''
    return url.toString()
  } catch {
    return ''
  }
}

function randomInt(min, max) {
  const a = Math.ceil(Number(min) || 0)
  const b = Math.floor(Number(max) || a)
  return Math.floor(Math.random() * (b - a + 1)) + a
}

function shuffle(values = []) {
  const list = [...values]
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(0, i)
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

function getLastStore() {
  if (globalThis[LAST_ITEM_KEY] instanceof Map) {
    return globalThis[LAST_ITEM_KEY]
  }
  const map = new Map()
  globalThis[LAST_ITEM_KEY] = map
  return map
}

function normalizeItems(items = []) {
  const out = []
  const seen = new Set()

  for (const item of Array.isArray(items) ? items : []) {
    const link = normalizeUrl(item?.link)
    if (!link || seen.has(link)) continue
    seen.add(link)

    out.push({
      title: clean(item?.title) || 'Artikel Buguruku',
      link,
      thumbnail: normalizeUrl(item?.thumbnail),
      date: clean(item?.date) || '-',
      category: clean(item?.category) || 'Artikel'
    })
  }

  return out
}

async function fetchJson(url, timeoutMs = API_TIMEOUT_MS) {
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'application/json,text/plain,text/html,*/*',
      'Cache-Control': 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/Buguruku'
    }
  })

  if (!response.ok) {
    throw new Error(`BUGURUKU_HTTP_${response.status}`)
  }

  return response.json().catch(() => null)
}

async function fetchPage(page) {
  const endpoint = new URL(API_BASE)
  endpoint.searchParams.set('page', String(page))

  const json = await fetchJson(endpoint.toString(), API_TIMEOUT_MS)

  if (json?.status !== true || json?.result?.success !== true) {
    throw new Error(clean(json?.message || json?.error || 'BUGURUKU_STATUS_FALSE'))
  }

  return {
    page: Number(json?.result?.page ?? page) || page,
    total: Number(json?.result?.total || 0),
    items: normalizeItems(json?.result?.results)
  }
}

async function fetchRandomPage() {
  const pool = shuffle(Array.from({ length: RANDOM_PAGE_MAX }, (_, i) => i + 1))
  const pages = [...pool.slice(0, PAGE_TRIES), 1, 2]
  const seen = new Set()
  let lastError = null

  for (const page of pages) {
    if (seen.has(page)) continue
    seen.add(page)

    try {
      const data = await fetchPage(page)
      if (data.items.length) return data
      lastError = new Error(`BUGURUKU_PAGE_${page}_EMPTY`)
    } catch (error) {
      lastError = error
    }
  }

  throw lastError || new Error('BUGURUKU_FETCH_FAILED')
}

function pickOne(items = [], bucket = 'global') {
  const list = Array.isArray(items) ? items : []
  if (!list.length) return null

  const store = getLastStore()
  const previous = store.get(String(bucket)) || ''
  let pool = list

  if (list.length > 1 && previous) {
    const filtered = list.filter((item) => item.link !== previous)
    if (filtered.length) pool = filtered
  }

  const picked = pool[randomInt(0, pool.length - 1)] || list[0]
  if (picked?.link) store.set(String(bucket), picked.link)
  return picked
}

function isLikelyUsefulThumb(url = '') {
  const value = clean(url)
  if (!value) return false
  if (value.startsWith('data:image/svg+xml')) return false
  if (/placeholder|default|blank/i.test(value)) return false
  return value.startsWith('data:image/') || /^https?:\/\//i.test(value)
}

function decodeDataImage(dataUri = '') {
  const value = clean(dataUri)
  const match = value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
  if (!match) return null

  const mime = match[1].toLowerCase()
  if (mime.includes('svg')) return null

  try {
    const buffer = Buffer.from(match[2], 'base64')
    if (!buffer.length) return null

    return {
      buffer,
      mime,
      fileName: `buguruku_preview.${mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg'}`
    }
  } catch {
    return null
  }
}

async function fetchBuffer(url, timeoutMs = PREVIEW_TIMEOUT_MS) {
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'image/*,*/*;q=0.8',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/BugurukuPreview'
    }
  })

  if (!response.ok) {
    throw new Error(`PREVIEW_HTTP_${response.status}`)
  }

  const mime = clean(response.headers.get('content-type')).split(';')[0].toLowerCase()
  if (!mime.startsWith('image/') || mime.includes('svg')) {
    throw new Error('PREVIEW_NOT_RASTER_IMAGE')
  }

  const arrayBuffer = await response.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  if (!buffer.length) {
    throw new Error('PREVIEW_EMPTY_BUFFER')
  }

  if (buffer.length > MAX_PREVIEW_BYTES) {
    throw new Error('PREVIEW_TOO_LARGE')
  }

  return {
    buffer,
    mime,
    fileName: `buguruku_preview.${mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg'}`
  }
}

async function fetchText(url, timeoutMs = PREVIEW_TIMEOUT_MS) {
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/BugurukuPage'
    }
  })

  if (!response.ok) {
    throw new Error(`ARTICLE_HTTP_${response.status}`)
  }

  return response.text()
}

function extractMetaImage(html = '', pageUrl = '') {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["'][^>]*>/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["'][^>]*>/i,
    /<img[^>]+src=["']([^"']+)["'][^>]*>/i
  ]

  for (const pattern of patterns) {
    const match = String(html).match(pattern)
    const candidate = normalizeUrl(match?.[1] || '', pageUrl)
    if (candidate && isLikelyUsefulThumb(candidate)) {
      return candidate
    }
  }

  return ''
}

async function resolvePreviewImage(item) {
  const thumb = clean(item?.thumbnail)

  try {
    if (thumb.startsWith('data:image/')) {
      const decoded = decodeDataImage(thumb)
      if (decoded) return decoded
    } else if (isLikelyUsefulThumb(thumb)) {
      return await fetchBuffer(thumb)
    }
  } catch {}

  try {
    const html = await fetchText(item?.link, PREVIEW_TIMEOUT_MS)
    const extracted = extractMetaImage(html, item?.link)
    if (extracted) {
      if (extracted.startsWith('data:image/')) {
        return decodeDataImage(extracted)
      }
      return await fetchBuffer(extracted)
    }
  } catch {}

  return null
}

async function sendPreviewPhoto(client, msg, preview) {
  if (!client || !msg || !preview?.buffer?.length) return false

  try {
    await client.sendMedia(
      msg.chat.id,
      InputMedia.photo(preview.buffer, {
        fileName: preview.fileName || 'buguruku.jpg',
        fileMime: preview.mime || 'image/jpeg',
        fileSize: preview.buffer.length
      }),
      { replyTo: msg.id }
    )
    return true
  } catch (error) {
    console.warn('[BUGURUKU PREVIEW SEND WARN]', error?.message || error)
    return false
  }
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('rocket')} BUGURUKU</h1>
<p>${rich.emoji('sparkle')} Ambil <b>1 artikel random</b> dari Buguruku. Sistem memilih <b>page random</b>, lalu mengambil satu artikel saja.</p>
<hr>
<h2>${rich.emoji('info')} CARA PAKAI</h2>
<table bordered striped compact>
<tr><th>${rich.emoji('module')} Command</th><td><code>${esc(prefix)}buguruku</code></td></tr>
<tr><th>${rich.emoji('tag')} Alias</th><td><code>${esc(prefix)}guruku</code></td></tr>
<tr><th>${rich.emoji('check')} Hasil</th><td><b>1 ARTIKEL RANDOM</b></td></tr>
<tr><th>${rich.emoji('image')} Foto</th><td><b>OTOMATIS JIKA TERSEDIA</b></td></tr>
<tr><th>${rich.emoji('status')} Mode</th><td><b>RANDOM PAGE + RANDOM ARTIKEL</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('sparkle')} CATATAN</summary>
<p>Jika API atau halaman artikel memiliki thumbnail/foto, bot akan mengirim preview gambar lebih dulu lalu mengirim rich text + tombol website.</p>
</details>
<footer>${rich.emoji('check')} BUGURUKU • RANDOM ARTICLE • MEYMELL</footer>`.trim()
}

function resultHtml(rich, item, page, hasPreview = false) {
  const title = clean(item?.title) || 'Artikel Buguruku'
  const category = clean(item?.category) || 'Artikel'
  const date = clean(item?.date) || '-'

  return `
<h1>${rich.emoji('rocket')} BUGURUKU RANDOM</h1>
<p>${rich.emoji('check')} Bot memilih <b>1 artikel random</b> dari Buguruku.</p>
<hr>
<h2>${rich.emoji('star')} ${esc(title)}</h2>
<blockquote>${rich.emoji('info')} <b>${esc(category)}</b><br>${rich.emoji('time')} ${esc(date)}</blockquote>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('module')} Sumber</th><td><b>Buguruku</b></td></tr>
<tr><th>${rich.emoji('chart')} Page</th><td><b>${esc(page)}</b></td></tr>
<tr><th>${rich.emoji('tag')} Kategori</th><td><b>${esc(category)}</b></td></tr>
<tr><th>${rich.emoji('time')} Tanggal</th><td><b>${esc(date)}</b></td></tr>
<tr><th>${rich.emoji('image')} Preview</th><td><b>${hasPreview ? 'ADA • TERKIRIM' : 'TIDAK TERSEDIA'}</b></td></tr>
<tr><th>${rich.emoji('check')} Status</th><td><b>READY • 1 ARTIKEL</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('sparkle')} BACA ARTIKEL</summary>
<p>Tekan tombol <b>BUKA WEBSITE</b> di bawah untuk langsung membuka artikel asli.</p>
</details>
<footer>${rich.emoji('check')} BUGURUKU • RANDOM • MEYMELL</footer>`.trim()
}

function errorHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('cancel')} BUGURUKU</h1>
<p>${rich.emoji('time')} Artikel belum bisa diambil sekarang.</p>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('module')} Command</th><td><code>${esc(prefix)}buguruku</code></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>COBA LAGI</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('info')} CATATAN</summary>
<p>Sistem sudah mencoba beberapa page random otomatis. Jika foto artikel tidak tersedia, rich result tetap akan dikirim tanpa preview gambar.</p>
</details>
<footer>${rich.emoji('cancel')} BUGURUKU • RETRY</footer>`.trim()
}

export async function run({
  client,
  prefix,
  rich,
  msg,
  rawArgs
}) {
  if (clean(rawArgs)) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'BUGURUKU',
      description: 'Cukup ketik command tanpa argumen.'
    })
  }

  try {
    const data = await fetchRandomPage()
    const picked = pickOne(data.items, String(msg?.chat?.id || 'global'))

    if (!picked) {
      throw new Error('BUGURUKU_PICK_EMPTY')
    }

    const preview = await resolvePreviewImage(picked)
    const hasPreview = await sendPreviewPhoto(client, msg, preview)

    return rich.reply(resultHtml(rich, picked, data.page, hasPreview), {
      title: 'BUGURUKU',
      description: clean(picked.title).slice(0, 120),
      replyMarkup: {
        inline_keyboard: [[
          rich.button('BUKA WEBSITE', {
            url: picked.link,
            style: 'primary',
            emoji: 'rocket'
          })
        ]]
      }
    })
  } catch (error) {
    console.error('[BUGURUKU ERROR]', error?.stack || error?.message || error)

    return rich.reply(errorHtml(rich, prefix), {
      title: 'BUGURUKU • Gagal',
      description: 'Belum bisa mengambil artikel saat ini.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['buguruku', 'guruku'], run, {
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    aliases: meta.aliases
  })
}
