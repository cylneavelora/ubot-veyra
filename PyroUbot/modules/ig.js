import {
  errText,
  esc,
  normalizeUrl
} from './_richkit.js'

export const meta = {
  title: 'Instagram Download',
  description: 'Download foto, video, Reel, Story, dan carousel Instagram publik. Hasil tampil Full Rich dan media asli bisa diambil lewat tombol.',
  usage: '{prefix}ig <link>',
  category: 'Downloader',
  emoji: 'rocket',
  aliases: ['ig', 'instagram', 'igdl']
}

const API_URL = String(
  process.env.INSTAGRAM_DOWNLOAD_API ||
  'https://api-faa.my.id/faa/igdl'
).trim()

const API_TIMEOUT_MS = Math.max(
  10_000,
  Number(process.env.INSTAGRAM_DOWNLOAD_TIMEOUT_MS || 45_000)
)

const MAX_MEDIA = Math.max(
  1,
  Math.min(10, Number(process.env.INSTAGRAM_MAX_MEDIA || 10))
)

const INSTAGRAM_CALLBACK_CACHE_KEY = Symbol.for('celine.instagram.download.callback.v1')
const INSTAGRAM_CALLBACK_TTL_MS = Math.max(
  5 * 60_000,
  Number(process.env.INSTAGRAM_CALLBACK_TTL_MS || 30 * 60_000)
)

function callbackCache() {
  const existing = globalThis[INSTAGRAM_CALLBACK_CACHE_KEY]
  if (existing instanceof Map) return existing
  const map = new Map()
  globalThis[INSTAGRAM_CALLBACK_CACHE_KEY] = map
  return map
}

function pruneCallbackCache() {
  const cache = callbackCache()
  const now = Date.now()
  for (const [key, value] of cache.entries()) {
    if (!value?.createdAt || now - Number(value.createdAt) > INSTAGRAM_CALLBACK_TTL_MS) {
      cache.delete(key)
    }
  }
}

function createDownloadToken() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`.slice(-18)
}

function saveMediaCallback({ ownerId, chatId, sourceUrl, mediaUrls, isVideo, title = '' } = {}) {
  pruneCallbackCache()
  const token = createDownloadToken()
  callbackCache().set(token, {
    ownerId: Number(ownerId || 0),
    chatId: String(chatId || ''),
    sourceUrl: String(sourceUrl || ''),
    mediaUrls: Array.isArray(mediaUrls) ? mediaUrls.map(String) : [],
    isVideo: Boolean(isVideo),
    title: String(title || ''),
    createdAt: Date.now()
  })
  return token
}

function clean(value = '') {
  return String(value ?? '').trim()
}

function safeHttpUrl(value = '') {
  const url = normalizeUrl(value)
  return /^https?:\/\//i.test(url) ? url : ''
}

function isInstagramUrl(value = '') {
  const url = safeHttpUrl(value)
  if (!url) return false

  try {
    const host = new URL(url).hostname.toLowerCase()
    return host === 'instagram.com' || host.endsWith('.instagram.com')
  } catch {
    return false
  }
}

function uniqueUrls(values = []) {
  const out = []
  const seen = new Set()

  for (const raw of Array.isArray(values) ? values : [values]) {
    const candidate = typeof raw === 'string'
      ? raw
      : raw?.url || raw?.src || raw?.download || raw?.media
    const url = safeHttpUrl(candidate)
    if (!url || seen.has(url)) continue
    seen.add(url)
    out.push(url)
  }

  return out.slice(0, MAX_MEDIA)
}

function collectMedia(result = {}) {
  return uniqueUrls(
    result?.url ||
    result?.urls ||
    result?.media ||
    result?.data ||
    result?.download ||
    []
  )
}


function unwrapRapidCdnUrl(value = '') {
  const original = safeHttpUrl(value)
  if (!original) return ''

  try {
    const parsed = new URL(original)
    if (!/rapidcdn\.app$/i.test(parsed.hostname)) return original

    const token = String(parsed.searchParams.get('token') || '').trim()
    const parts = token.split('.')
    if (parts.length < 2) return ''

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    return safeHttpUrl(payload?.url)
  } catch {
    // RapidCDN kadang tidak bisa dipakai langsung sebagai Rich <video>/<img>.
    // Kalau token tidak bisa dibuka, jangan paksa embed; tombol AMBIL MEDIA tetap jalan.
    return /rapidcdn\.app/i.test(original) ? '' : original
  }
}

function richMediaUrls(urls = []) {
  return uniqueUrls((Array.isArray(urls) ? urls : [urls]).map(unwrapRapidCdnUrl))
}

function mediaBlock(rich, urls = [], isVideo = false) {
  const media = richMediaUrls(urls)
  if (!media.length) return ''

  if (isVideo) {
    return `
<video src="${esc(media[0])}" caption="Instagram Download • Video"></video>`
  }

  if (media.length > 1) {
    return `
<tg-slideshow>
${media.map((url) => `<img src="${esc(url)}"/>`).join('\n')}
<figcaption>${rich.emoji('star')} ${media.length} FOTO INSTAGRAM • GESER KANAN / KIRI</figcaption>
</tg-slideshow>`
  }

  return `
<figure>
<img src="${esc(media[0])}"/>
<figcaption>${rich.emoji('star')} INSTAGRAM PHOTO</figcaption>
</figure>`
}

function sourceType(input = '', isVideo = false, count = 1) {
  const lower = String(input || '').toLowerCase()
  if (lower.includes('/reel/')) return 'REEL'
  if (lower.includes('/stories/')) return 'STORY'
  if (count > 1) return 'CAROUSEL'
  return isVideo ? 'VIDEO' : 'PHOTO'
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('rocket')} INSTAGRAM DOWNLOAD</h1>
<p>${rich.emoji('sparkle')} Download <b>foto, video, Reel, Story, dan carousel Instagram</b> dari link publik.</p>
<hr>
<h2>${rich.emoji('info')} CARA PAKAI</h2>
<table bordered striped>
<tr><th>${rich.emoji('module')} IG</th><td><code>${esc(prefix)}ig &lt;link&gt;</code></td></tr>
<tr><th>${rich.emoji('module')} Instagram</th><td><code>${esc(prefix)}instagram &lt;link&gt;</code></td></tr>
<tr><th>${rich.emoji('module')} IGDL</th><td><code>${esc(prefix)}igdl &lt;link&gt;</code></td></tr>
<tr><th>${rich.emoji('tag')} Support</th><td><b>PHOTO • VIDEO • REEL • STORY • CAROUSEL</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('star')} CONTOH</summary>
<p><code>${esc(prefix)}ig https://www.instagram.com/reel/xxxxxxxx/</code></p>
</details>
<footer>${rich.emoji('check')} INSTAGRAM DOWNLOAD • FULL RICH • READY</footer>`
}

async function fetchInstagram(inputUrl) {
  const endpoint = new URL(API_URL)
  endpoint.searchParams.set('url', inputUrl)

  const response = await fetch(endpoint, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/InstagramDownload'
    }
  })

  if (!response.ok) throw new Error(`API_HTTP_${response.status}`)

  let json
  try {
    json = await response.json()
  } catch {
    throw new Error('API_RESPONSE_NOT_JSON')
  }

  if (json?.status !== true) {
    throw new Error(clean(json?.message || json?.error || 'INSTAGRAM_API_STATUS_FALSE'))
  }

  if (!json?.result || typeof json.result !== 'object') {
    throw new Error('INSTAGRAM_RESULT_EMPTY')
  }

  return json
}

export async function run({ rawArgs, prefix, rich, msg, self }) {
  const input = safeHttpUrl(rawArgs)

  if (!input || !isInstagramUrl(input)) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'Instagram Download',
      description: 'Gunakan link Instagram publik untuk download foto atau video.'
    })
  }

  try {
    const json = await fetchInstagram(input)
    const result = json.result || {}
    const metadata = result.metadata || {}
    const urls = collectMedia(result)

    if (!urls.length) throw new Error('INSTAGRAM_MEDIA_NOT_FOUND')

    const isVideo = Boolean(metadata.isVideo)
    const type = sourceType(input, isVideo, urls.length)
    const caption = clean(metadata.caption)
    const likes = clean(metadata.like || metadata.likes || 'N/A')
    const comments = clean(metadata.comment || metadata.comments || 'N/A')
    const ownerId = Number(self?.id || 0)
    const chatId = String(msg?.chat?.id || '')
    const token = ownerId && chatId
      ? saveMediaCallback({
          ownerId,
          chatId,
          sourceUrl: input,
          mediaUrls: urls,
          isVideo,
          title: caption || `${type}_instagram`
        })
      : ''

    const embedUrls = richMediaUrls(urls)

    const html = `
${mediaBlock(rich, urls, isVideo)}
<h1>${rich.emoji('rocket')} INSTAGRAM DOWNLOAD</h1>
<p>${rich.emoji('check')} Media Instagram berhasil ditemukan dan sudah digabung dengan Rich Message. Tekan <b>${isVideo ? 'AMBIL VIDEO' : 'AMBIL FOTO'}</b> kalau mau file aslinya dikirim polos.</p>
<hr>
<h2>${rich.emoji('info')} MEDIA INFORMATION</h2>
<table bordered striped>
<tr><th>${rich.emoji('tag')} Tipe</th><td><b>${esc(type)}</b></td></tr>
<tr><th>${rich.emoji('module')} Total Media</th><td><b>${urls.length}</b> item</td></tr>
<tr><th>${rich.emoji('check')} Format</th><td><b>${isVideo ? 'VIDEO' : (urls.length > 1 ? 'PHOTO CAROUSEL' : 'PHOTO')}</b></td></tr>
<tr><th>${rich.emoji('status')} Rich Media</th><td><b>${embedUrls.length ? 'EMBEDDED • READY' : 'BUTTON ONLY'}</b></td></tr>
<tr><th>${rich.emoji('star')} Likes</th><td><b>${esc(likes || 'N/A')}</b></td></tr>
<tr><th>${rich.emoji('info')} Comment</th><td><b>${esc(comments || 'N/A')}</b></td></tr>
</table>
${caption ? `
<hr>
<h2>${rich.emoji('star')} CAPTION</h2>
<p>${esc(caption)}</p>` : ''}
<details open>
<summary>${rich.emoji('module')} DOWNLOAD INFO</summary>
<table bordered striped>
<tr><th>${rich.emoji('rocket')} Source</th><td><b>Instagram</b></td></tr>
<tr><th>${rich.emoji('check')} Status</th><td><b>READY</b></td></tr>
<tr><th>${rich.emoji('tag')} Media</th><td><b>${isVideo ? 'VIDEO ASLI' : `${urls.length} FOTO ASLI`}</b></td></tr>
</table>
</details>
<details>
<summary>${rich.emoji('tag')} SOURCE LINK</summary>
<p><code>${esc(input)}</code></p>
</details>
<footer>${rich.emoji('check')} INSTAGRAM DOWNLOAD • ${esc(type)} • ${urls.length} MEDIA</footer>`

    const buttons = [
      rich.button('BUKA INSTAGRAM', {
        url: input,
        style: 'primary',
        emoji: 'rocket'
      })
    ]

    if (token) {
      buttons.push(
        rich.button(isVideo ? 'AMBIL VIDEO' : 'AMBIL FOTO', {
          callbackData: `igget:${ownerId}:${chatId}:${token}`,
          style: 'success',
          emoji: 'download'
        })
      )
    }

    return rich.reply(html, {
      title: `Instagram Download • ${type}`,
      description: `${type} • ${urls.length} media`,
      thumbnailUrl: !isVideo ? (embedUrls[0] || '') : '',
      replyMarkup: { inline_keyboard: [buttons] }
    })
  } catch (error) {
    const message = errText(error)

    return rich.reply(`
<h1>${rich.emoji('cancel')} INSTAGRAM DOWNLOAD</h1>
<p>${rich.emoji('time')} Link Instagram gagal diproses.</p>
<hr>
<table bordered striped>
<tr><th>${rich.emoji('tag')} URL</th><td><code>${esc(input)}</code></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(message)}</code></td></tr>
</table>
<details open>
<summary>${rich.emoji('info')} COBA LAGI</summary>
<p>Pastikan link Instagram publik, masih aktif, dan bukan dari akun private.</p>
</details>
<footer>${rich.emoji('cancel')} INSTAGRAM DOWNLOAD • FAILED</footer>`, {
      title: 'Instagram Download • Gagal',
      description: 'Link Instagram tidak dapat diproses.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['ig', 'instagram', 'igdl'], run, {
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    title: meta.title
  })
}
