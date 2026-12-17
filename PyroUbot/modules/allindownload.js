import {
  errText,
  esc,
  normalizeUrl
} from './_richkit.js'
import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'ALL IN DOWNLOAD',
  description: 'Download foto, video, audio/MP3 dari berbagai link sosial media (multi-API: tikwm → Meymel → Zyvor).',
  usage: '{prefix}download <link>',
  category: 'Downloader',
  emoji: 'download',
  aliases: ['download', 'unduh', 'aio', 'alldl', 'allin']
}

const API_TIMEOUT_MS = Math.max(10_000, Number(process.env.AIO_DOWNLOADER_TIMEOUT_MS || 45_000))
const MAX_SLIDE_PHOTOS = Math.max(1, Math.min(10, Number(process.env.AIO_MAX_SLIDE_PHOTOS || 10)))

function clean(value = '') {
  return String(value ?? '').trim()
}

function humanDuration(value) {
  if (value === null || value === undefined || value === '') return '-'
  const raw = clean(value)
  if (!raw) return '-'
  if (/\b(second|seconds|detik|minute|minutes|menit|hour|hours|jam)\b/i.test(raw)) return raw
  const sec = Number(raw)
  if (!Number.isFinite(sec) || sec < 0) return raw
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  if (h) return `${h}j ${m}m ${s}d`
  if (m) return `${m}m ${s}d`
  return `${s} detik`
}

function safeHttpUrl(value = '') {
  const url = normalizeUrl(value)
  return /^https?:\/\//i.test(url) ? url : ''
}

function itemType(item = {}) {
  const type = clean(item?.type).toLowerCase()
  const label = clean(item?.label).toLowerCase()
  const quality = clean(item?.quality).toLowerCase()
  const url = clean(item?.url).toLowerCase().split('?')[0]
  const text = `${type} ${label} ${quality}`
  if (/audio|mp3|m4a|aac|sound|music/.test(text) || /\.(mp3|m4a|aac|ogg|opus|wav)$/i.test(url)) return 'audio'
  if (/photo|image|gambar|jpeg|jpg|png|webp/.test(text) || /\.(jpe?g|png|webp|gif|avif)$/i.test(url)) return 'photo'
  if (/video|mp4|720p|1080p|2160p|4k|reel|tiktok|nowm|no_watermark/.test(text) || /\.(mp4|mov|m4v|webm|mkv)$/i.test(url)) return 'video'
  if (/\d{3,4}\s*[x×]\s*\d{3,4}|\d{3,4}p/.test(text)) return 'video'
  return 'unknown'
}

function normalizeDownloads(result = {}) {
  const source = Array.isArray(result?.downloads)
    ? result.downloads
    : Array.isArray(result?.download)
      ? result.download
      : []
  const out = []
  const seen = new Set()
  for (const raw of source) {
    if (!raw || typeof raw !== 'object') continue
    const url = safeHttpUrl(raw.url || raw.link || raw.download_url || raw.downloadUrl || raw.play || raw.no_watermark || raw.nowm)
    if (!url || seen.has(url)) continue
    seen.add(url)
    out.push({
      url,
      label: clean(raw.label || raw.name || raw.title || 'Download'),
      quality: clean(raw.quality || raw.resolution || raw.format || ''),
      type: itemType({ ...raw, url })
    })
  }
  if (!out.length && result?.downloads && typeof result.downloads === 'object' && !Array.isArray(result.downloads)) {
    for (const [k, v] of Object.entries(result.downloads)) {
      if (!v) continue
      const url = safeHttpUrl(typeof v === 'string' ? v : (v.url || v.link))
      if (!url || seen.has(url)) continue
      seen.add(url)
      out.push({ url, label: clean(k), quality: '', type: itemType({ label: k, url }) })
    }
  }
  for (const key of ['nowm', 'no_watermark', 'video', 'video_hd', 'video_sd', 'wm', 'play', 'url', 'media', 'download']) {
    const v = result?.[key]
    if (!v) continue
    const url = safeHttpUrl(typeof v === 'string' ? v : (v?.url || v?.link || v?.no_watermark || v?.play))
    if (!url || seen.has(url)) continue
    seen.add(url)
    out.push({ url, label: key, quality: '', type: itemType({ label: key, url }) })
  }
  if (result?.audio) {
    const v = result.audio
    const url = safeHttpUrl(typeof v === 'string' ? v : (v?.url || v?.link))
    if (url && !seen.has(url)) {
      seen.add(url)
      out.push({ url, label: 'audio', quality: 'mp3', type: 'audio' })
    }
  }
  return out
}

function pickMedia(downloads = [], result = {}) {
  const photos = downloads.filter((x) => x.type === 'photo')
  const videos = downloads.filter((x) => x.type === 'video')
  const audios = downloads.filter((x) => x.type === 'audio')
  const unknown = downloads.filter((x) => x.type === 'unknown')
  if (!videos.length && !photos.length && !audios.length && unknown.length === 1) {
    videos.push(unknown[0])
  }
  const thumbnail = safeHttpUrl(result?.thumbnail || result?.thumb || result?.cover || result?.image)
  return { photos, videos, audios, unknown, thumbnail }
}

async function fetchViaTikwm(inputUrl) {
  const endpoint = new URL('https://www.tikwm.com/api/')
  endpoint.searchParams.set('url', inputUrl)
  endpoint.searchParams.set('hd', '1')
  const response = await fetch(endpoint, {
    method: 'GET',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 CelineUserbot/AllInDownload' }
  })
  if (!response.ok) throw new Error(`TIKWM_HTTP_${response.status}`)
  const json = await response.json()
  if (json?.code !== 0 && json?.status !== true && !json?.data) {
    throw new Error(clean(json?.msg || json?.message || 'TIKWM_FAIL'))
  }
  const d = json.data || json.result || json
  const downloads = []
  if (d.hdplay) downloads.push({ type: 'video', url: d.hdplay, label: 'HD no watermark' })
  if (d.play) downloads.push({ type: 'video', url: d.play, label: 'no watermark' })
  if (d.wmplay) downloads.push({ type: 'video', url: d.wmplay, label: 'watermark' })
  if (d.music) downloads.push({ type: 'audio', url: d.music, label: 'audio' })
  if (Array.isArray(d.images)) {
    for (const img of d.images) {
      const u = typeof img === 'string' ? img : img?.url
      if (u) downloads.push({ type: 'photo', url: u, label: 'photo' })
    }
  }
  if (!downloads.length) throw new Error('TIKWM_EMPTY')
  return {
    title: clean(d.title || d.desc || 'TikTok'),
    platform: 'tiktok',
    thumbnail: d.cover || d.origin_cover || '',
    duration: d.duration,
    downloads
  }
}

async function fetchViaEndpoint(apiBase, inputUrl) {
  const endpoint = new URL(apiBase)
  endpoint.searchParams.set('url', inputUrl)
  if (/savefrom/i.test(apiBase) && !endpoint.searchParams.get('type')) {
    endpoint.searchParams.set('type', 'mp4')
  }
  const response = await fetch(endpoint, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 CelineUserbot/AllInDownload' }
  })
  if (!response.ok) throw new Error(`API_HTTP_${response.status}`)
  let json
  try { json = await response.json() } catch { throw new Error('API_RESPONSE_NOT_JSON') }
  if (json?.status === false || json?.success === false) {
    throw new Error(clean(json?.message || json?.error || 'API_STATUS_FALSE'))
  }
  const result = json?.result && typeof json.result === 'object'
    ? json.result
    : (json?.data && typeof json.data === 'object' ? json.data : json)
  const downloads = normalizeDownloads(result)
  if (!downloads.length) throw new Error('DOWNLOAD_LIST_EMPTY')
  return {
    title: clean(result?.title || result?.caption || result?.description || 'Media ditemukan'),
    platform: clean(result?.platform || result?.source || 'Social Media'),
    thumbnail: result?.thumbnail || result?.thumb || result?.cover || '',
    duration: result?.duration,
    downloads,
    result
  }
}

async function fetchAio(inputUrl) {
  const lower = inputUrl.toLowerCase()
  const errors = []

  if (/tiktok|vt\.tiktok|douyin/.test(lower)) {
    try { return await fetchViaTikwm(inputUrl) }
    catch (e) { errors.push(`tikwm: ${e?.message || e}`) }
  }

  const endpoints = [
    process.env.AIO_DOWNLOADER_API || 'https://api-faa.my.id/faa/aio',
    ...(String(process.env.AIO_DOWNLOADER_FALLBACKS || '').split(',').map((s) => s.trim()).filter(Boolean)),
    'https://api.zyvor.my.id/api/downloader/allinone',
    'https://api.zyvor.my.id/api/downloader/allinonev2',
    'https://api.zyvor.my.id/api/downloader/allinonev3',
    'https://api.zyvor.my.id/api/downloader/tiktokio'
  ]

  const seen = new Set()
  for (const api of endpoints) {
    const key = String(api)
    if (!key || seen.has(key)) continue
    seen.add(key)
    try { return await fetchViaEndpoint(api, inputUrl) }
    catch (e) { errors.push(`${key.split('/').slice(-2).join('/')}: ${e?.message || e}`) }
  }

  throw new Error(errors.length ? `Semua API gagal:\n${errors.slice(0, 6).join('\n')}` : 'DOWNLOAD_FAILED')
}

function plainCaption(title, platform, duration, downloads) {
  const lines = [
    `✅ ALL IN DOWNLOAD • ${platform || 'Social Media'}`,
    title ? `📌 ${title.slice(0, 120)}` : '',
    duration && duration !== '-' ? `⏱ ${duration}` : '',
    `📦 ${downloads.length} file siap`
  ].filter(Boolean)
  return lines.join('\n')
}

export async function run(ctx) {
  const { rawArgs, prefix, rich, client, msg } = ctx
  const input = safeHttpUrl(rawArgs)

  if (!input) {
    return rich.reply(`
<h1>${rich.emoji('download')} ALL IN DOWNLOAD</h1>
<p>Unduh foto, video, audio dari link sosial media.</p>
<p><code>${esc(prefix)}download &lt;link&gt;</code></p>
`, { title: 'ALL IN DOWNLOAD' })
  }

  try {
    const result = await fetchAio(input)
    const downloads = Array.isArray(result.downloads) ? result.downloads : normalizeDownloads(result)
    if (!downloads.length) throw new Error('DOWNLOAD_LIST_EMPTY')

    const media = pickMedia(downloads, result)
    const platform = clean(result?.platform || 'Social Media')
    const title = clean(result?.title || 'Media ditemukan')
    const duration = humanDuration(result?.duration)
    const caption = plainCaption(title, platform, duration, downloads)

    // Kirim media ASLI via userbot client (pola Celine) — hindari tag HTML mentah
    let sent = false
    if (client && msg) {
      try {
        if (media.videos.length) {
          const v = media.videos[0]
          await client.sendMedia(
            msg.chat.id,
            InputMedia.video(v.url, { caption }),
            { replyTo: msg.id }
          )
          sent = true
        } else if (media.photos.length) {
          const p = media.photos[0]
          await client.sendMedia(
            msg.chat.id,
            InputMedia.photo(p.url, { caption }),
            { replyTo: msg.id }
          )
          sent = true
          // kirim sisa foto (max 4 tambahan)
          for (const extra of media.photos.slice(1, 5)) {
            try {
              await client.sendMedia(msg.chat.id, InputMedia.photo(extra.url), { replyTo: msg.id })
            } catch {}
          }
        } else if (media.audios.length) {
          const a = media.audios[0]
          await client.sendMedia(
            msg.chat.id,
            InputMedia.audio(a.url, { caption }),
            { replyTo: msg.id }
          )
          sent = true
        } else if (downloads[0]?.url) {
          await client.sendMedia(
            msg.chat.id,
            InputMedia.document(downloads[0].url, { caption, fileName: 'download.bin' }),
            { replyTo: msg.id }
          )
          sent = true
        }
      } catch (mediaErr) {
        console.error('[AIO SEND MEDIA]', mediaErr?.message || mediaErr)
        sent = false
      }
    }

    if (sent) {
      // media sudah terkirim — tidak perlu rich HTML lagi
      return
    }

    // Fallback: teks bersih tanpa tag video/audio
    const lines = downloads.slice(0, 8).map((d, i) =>
      `${i + 1}. ${d.label || d.type} — ${d.url}`
    ).join('\n')
    return rich.reply(`
<h1>${rich.emoji('download')} ALL IN DOWNLOAD</h1>
<p>${rich.emoji('check')} Media ditemukan (${esc(platform)}).</p>
<p><b>${esc(title)}</b></p>
<p>Durasi: <b>${esc(duration)}</b> • File: <b>${downloads.length}</b></p>
<hr>
<p>Link langsung:</p>
<pre>${esc(lines)}</pre>
`, {
      title: `ALL IN DOWNLOAD • ${platform}`,
      description: `${downloads.length} file`
    })
  } catch (error) {
    const message = errText(error)
    return rich.reply(`
<h1>${rich.emoji('cancel')} DOWNLOAD GAGAL</h1>
<p>${esc(message)}</p>
`, { title: 'ALL IN DOWNLOAD • ERROR' })
  }
}
