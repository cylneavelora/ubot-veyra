import {
  errText,
  esc,
  normalizeUrl
} from './_richkit.js'

export const meta = {
  title: 'TikTok Download',
  description: 'Download video atau foto slide TikTok lewat link. Menampilkan hasil full Rich lengkap dengan info, statistik, author, dan audio.',
  usage: '{prefix}tiktok <link>',
  category: 'Downloader',
  emoji: 'rocket',
  aliases: ['tiktok', 'tt', 'tiktokdl', 'ttdl']
}

const API_URL = String(
  process.env.TIKTOK_DOWNLOAD_API ||
  'https://api-faa.my.id/faa/tiktok'
).trim()

const API_TIMEOUT_MS = Math.max(
  10_000,
  Number(process.env.TIKTOK_DOWNLOAD_TIMEOUT_MS || 45_000)
)

const MAX_SLIDE_PHOTOS = Math.max(
  1,
  Math.min(10, Number(process.env.TIKTOK_MAX_SLIDE_PHOTOS || 10))
)


const TIKTOK_CALLBACK_CACHE_KEY = Symbol.for('celine.tiktok.download.callback.v1')
const TIKTOK_CALLBACK_TTL_MS = Math.max(
  5 * 60_000,
  Number(process.env.TIKTOK_CALLBACK_TTL_MS || 30 * 60_000)
)

function callbackCache() {
  const existing = globalThis[TIKTOK_CALLBACK_CACHE_KEY]
  if (existing instanceof Map) return existing
  const map = new Map()
  globalThis[TIKTOK_CALLBACK_CACHE_KEY] = map
  return map
}

function pruneCallbackCache() {
  const cache = callbackCache()
  const now = Date.now()
  for (const [key, value] of cache.entries()) {
    if (!value?.createdAt || now - Number(value.createdAt) > TIKTOK_CALLBACK_TTL_MS) {
      cache.delete(key)
    }
  }
}

function createDownloadToken() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`.slice(-18)
}

function saveVideoCallback({ ownerId, chatId, sourceUrl, videoUrl, title = '' } = {}) {
  pruneCallbackCache()
  const token = createDownloadToken()
  callbackCache().set(token, {
    ownerId: Number(ownerId || 0),
    chatId: String(chatId || ''),
    sourceUrl: String(sourceUrl || ''),
    videoUrl: String(videoUrl || ''),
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

function isTikTokUrl(value = '') {
  const url = safeHttpUrl(value)
  if (!url) return false

  try {
    const host = new URL(url).hostname.toLowerCase()
    return (
      host === 'tiktok.com' ||
      host.endsWith('.tiktok.com') ||
      host === 'vt.tiktok.com' ||
      host === 'vm.tiktok.com'
    )
  } catch {
    return false
  }
}

function uniqueUrls(values = []) {
  const out = []
  const seen = new Set()

  for (const raw of values) {
    const candidate = typeof raw === 'string'
      ? raw
      : raw?.url || raw?.src || raw?.image || raw?.photo || raw?.download

    const url = safeHttpUrl(candidate)
    if (!url || seen.has(url)) continue
    seen.add(url)
    out.push(url)
  }

  return out
}

function collectPhotos(result = {}) {
  const candidates = []

  for (const key of ['images', 'photos', 'slides', 'image_data', 'photo_data']) {
    if (Array.isArray(result?.[key])) candidates.push(...result[key])
  }

  // Beberapa endpoint TikTok photo-mode menaruh daftar gambar di `data`.
  if (Array.isArray(result?.data)) candidates.push(...result.data)

  if (Array.isArray(result?.image)) candidates.push(...result.image)
  if (Array.isArray(result?.photo)) candidates.push(...result.photo)

  return uniqueUrls(candidates).slice(0, MAX_SLIDE_PHOTOS)
}

function pickVideo(result = {}) {
  return safeHttpUrl(
    result?.alternatives?.selected ||
    result?.alternatives?.hd ||
    result?.data ||
    result?.video ||
    result?.url ||
    result?.download
  )
}

function pickCover(result = {}) {
  return safeHttpUrl(
    result?.cover ||
    result?.thumbnail ||
    result?.thumb ||
    result?.author?.avatar
  )
}

function humanBytes(value) {
  const bytes = Number(value || 0)
  if (!Number.isFinite(bytes) || bytes <= 0) return '-'

  const units = ['B', 'KB', 'MB', 'GB']
  let n = bytes
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }

  const digits = i === 0 ? 0 : (n >= 10 ? 1 : 2)
  return `${n.toFixed(digits)} ${units[i]}`
}

function mediaBlock(rich, result = {}) {
  const photos = collectPhotos(result)

  if (photos.length > 1) {
    return `
<tg-slideshow>
${photos.map((url) => `<img src="${esc(url)}"/>`).join('\n')}
<figcaption>${rich.emoji('star')} ${photos.length} FOTO TIKTOK • GESER KANAN / KIRI</figcaption>
</tg-slideshow>`
  }

  if (photos.length === 1) {
    return `
<figure>
<img src="${esc(photos[0])}"/>
<figcaption>${rich.emoji('star')} FOTO TIKTOK</figcaption>
</figure>`
  }

  const video = pickVideo(result)
  if (video) {
    return `
<video src="${esc(video)}" caption="TikTok Download • No Watermark"></video>`
  }

  const cover = pickCover(result)
  if (cover) {
    return `
<figure>
<img src="${esc(cover)}"/>
<figcaption>${rich.emoji('info')} TikTok Preview</figcaption>
</figure>`
  }

  return ''
}

function statsTable(rich, stats = {}) {
  const rows = [
    ['chart', 'Views', stats?.views],
    ['star', 'Likes', stats?.likes],
    ['info', 'Comment', stats?.comment ?? stats?.comments],
    ['rocket', 'Share', stats?.share ?? stats?.shares],
    ['box', 'Save', stats?.save ?? stats?.saves],
    ['download', 'Download', stats?.download ?? stats?.downloads]
  ]

  return rows.map(([icon, label, value]) => `
<tr><th>${rich.emoji(icon)} ${label}</th><td><b>${esc(clean(value) || '-')}</b></td></tr>`).join('')
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('rocket')} TIKTOK DOWNLOAD</h1>
<p>${rich.emoji('sparkle')} Download <b>video TikTok</b> atau <b>foto slide</b> langsung dari link.</p>
<hr>
<h2>${rich.emoji('info')} CARA PAKAI</h2>
<table bordered striped>
<tr><th>${rich.emoji('module')} TikTok</th><td><code>${esc(prefix)}tiktok &lt;link&gt;</code></td></tr>
<tr><th>${rich.emoji('module')} Singkat</th><td><code>${esc(prefix)}tt &lt;link&gt;</code></td></tr>
<tr><th>${rich.emoji('tag')} Support</th><td><b>VIDEO • PHOTO MODE • SLIDESHOW</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('star')} CONTOH</summary>
<p><code>${esc(prefix)}tt https://vt.tiktok.com/xxxxxxxx/</code></p>
</details>
<footer>${rich.emoji('check')} TIKTOK DOWNLOAD • FULL RICH • READY</footer>`
}

async function fetchTikTok(inputUrl) {
  const endpoint = new URL(API_URL)
  endpoint.searchParams.set('url', inputUrl)

  const response = await fetch(endpoint, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/TikTokDownload'
    }
  })

  if (!response.ok) {
    throw new Error(`API_HTTP_${response.status}`)
  }

  let json
  try {
    json = await response.json()
  } catch {
    throw new Error('API_RESPONSE_NOT_JSON')
  }

  if (json?.status !== true) {
    throw new Error(clean(json?.message || json?.error || 'TIKTOK_API_STATUS_FALSE'))
  }

  if (!json?.result || typeof json.result !== 'object') {
    throw new Error('TIKTOK_RESULT_EMPTY')
  }

  return json
}

export async function run({ rawArgs, prefix, rich, msg, self }) {
  const input = safeHttpUrl(rawArgs)

  if (!input || !isTikTokUrl(input)) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'TikTok Download',
      description: 'Gunakan link TikTok untuk download video atau foto slide.'
    })
  }

  try {
    const json = await fetchTikTok(input)
    const result = json.result || {}
    const author = result.author || {}
    const stats = result.stats || {}
    const music = result.music_info || {}
    const size = result.size || {}

    const photos = collectPhotos(result)
    const video = pickVideo(result)
    if (!photos.length && !video) {
      throw new Error('TIKTOK_MEDIA_NOT_FOUND')
    }

    const title = clean(result.title || 'TikTok Media')
    const username = clean(author.username).replace(/^@/, '')
    const nickname = clean(author.nickname || username || 'TikTok User')
    const quality = clean(result?.metadata?.video_quality || (result?.alternatives?.hd ? 'HD Available' : 'Standard'))
    const type = photos.length ? 'PHOTO / SLIDESHOW' : clean(result.type || 'VIDEO').toUpperCase()
    const cover = pickCover(result)
    const ownerId = Number(self?.id || 0)
    const chatId = String(msg?.chat?.id || '')
    const videoToken = video && ownerId && chatId
      ? saveVideoCallback({
          ownerId,
          chatId,
          sourceUrl: input,
          videoUrl: video,
          title
        })
      : ''

    const html = `
${mediaBlock(rich, result)}
<h1>${rich.emoji('rocket')} TIKTOK DOWNLOAD</h1>
<p>${rich.emoji('check')} Media TikTok berhasil ditemukan dan siap diputar / disimpan.</p>
<hr>
<h2>${rich.emoji('info')} VIDEO INFORMATION</h2>
<table bordered striped>
<tr><th>${rich.emoji('star')} Judul</th><td><b>${esc(title)}</b></td></tr>
<tr><th>${rich.emoji('user')} Author</th><td><b>${esc(nickname)}</b>${username ? `<br><code>@${esc(username)}</code>` : ''}</td></tr>
<tr><th>${rich.emoji('tag')} Tipe</th><td><b>${esc(type)}</b></td></tr>
<tr><th>${rich.emoji('time')} Durasi</th><td><b>${esc(clean(result.duration) || '-')}</b></td></tr>
<tr><th>${rich.emoji('chart')} Region</th><td><b>${esc(clean(result.region) || '-')}</b></td></tr>
<tr><th>${rich.emoji('check')} Quality</th><td><b>${esc(quality || '-')}</b></td></tr>
<tr><th>${rich.emoji('info')} Taken At</th><td><b>${esc(clean(result.taken_at) || '-')}</b></td></tr>
</table>
<hr>
<h2>${rich.emoji('chart')} STATISTICS</h2>
<table bordered striped>
${statsTable(rich, stats)}
</table>
<details open>
<summary>${rich.emoji('module')} DOWNLOAD INFO</summary>
<table bordered striped>
<tr><th>${rich.emoji('rocket')} HD</th><td><b>${humanBytes(size.hd || size.nowm_hd)}</b></td></tr>
<tr><th>${rich.emoji('check')} No WM</th><td><b>${humanBytes(size.nowm)}</b></td></tr>
<tr><th>${rich.emoji('time')} Watermark</th><td><b>${humanBytes(size.wm)}</b></td></tr>
<tr><th>${rich.emoji('id')} TikTok ID</th><td><code>${esc(clean(result.id) || '-')}</code></td></tr>
</table>
</details>
${music?.title || music?.author ? `
<details>
<summary>${rich.emoji('star')} ORIGINAL SOUND</summary>
<table bordered striped>
<tr><th>${rich.emoji('star')} Title</th><td><b>${esc(clean(music.title) || '-')}</b></td></tr>
<tr><th>${rich.emoji('user')} Author</th><td><b>${esc(clean(music.author) || '-')}</b></td></tr>
<tr><th>${rich.emoji('time')} Durasi</th><td><b>${esc(clean(music.duration) || '-')}</b></td></tr>
<tr><th>${rich.emoji('check')} Original</th><td><b>${esc(clean(music.original) || '-')}</b></td></tr>
</table>
</details>` : ''}
<details>
<summary>${rich.emoji('tag')} SOURCE LINK</summary>
<p><code>${esc(input)}</code></p>
</details>
<footer>${rich.emoji('check')} TIKTOK DOWNLOAD • ${esc(username ? `@${username}` : 'READY')} • ${esc(type)}</footer>`

    return rich.reply(html, {
      title: `TikTok Download • ${nickname}`,
      description: `${type} • ${clean(result.duration) || 'TikTok media'}`,
      thumbnailUrl: cover || '',
      replyMarkup: {
        inline_keyboard: [
          [
            rich.button('BUKA TIKTOK', {
              url: input,
              style: 'primary',
              emoji: 'rocket'
            }),
            ...(videoToken ? [rich.button('AMBIL VIDEO', {
              callbackData: `ttget:${ownerId}:${chatId}:${videoToken}`,
              style: 'success',
              emoji: 'download'
            })] : [])
          ]
        ]
      }
    })
  } catch (error) {
    const message = errText(error)

    const html = `
<h1>${rich.emoji('cancel')} TIKTOK DOWNLOAD</h1>
<p>${rich.emoji('time')} Link TikTok gagal diproses.</p>
<hr>
<table bordered striped>
<tr><th>${rich.emoji('tag')} URL</th><td><code>${esc(input)}</code></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(message)}</code></td></tr>
</table>
<details open>
<summary>${rich.emoji('info')} COBA LAGI</summary>
<p>Pastikan link TikTok publik, masih aktif, dan formatnya seperti <code>vt.tiktok.com</code>, <code>vm.tiktok.com</code>, atau <code>www.tiktok.com</code>.</p>
</details>
<footer>${rich.emoji('cancel')} TIKTOK DOWNLOAD • FAILED</footer>`

    return rich.reply(html, {
      title: 'TikTok Download • Gagal',
      description: 'Link TikTok tidak dapat diproses.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['tiktok', 'tt', 'tiktokdl', 'ttdl'], run, {
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    title: meta.title
  })
}
