import { InputMedia } from '@mtcute/node'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'

export const meta = {
  title: 'Play Music',
  description: 'Cari lagu di YouTube, kirim cover + info Rich, lalu kirim audio LENGKAP.',
  usage: '{prefix}play <judul lagu | link YouTube>',
  category: 'Music',
  emoji: 'premium'
}

// ─────────────────────────────────────────────────────────────────────────────
// Alur (diport dari bot WA yang stabil):
//   cache disk → cari YouTube (scrape langsung, tanpa API pihak ketiga)
//   → provider audio berurutan: izuka ytmp3 → ytmp3.mobi (ymcdn) → Zyvor → Cobalt → extra
//   → validasi: bukan HTML/JSON, format audio sah (non-mp3 dikonversi ffmpeg),
//     DURASI HARUS ≈ durasi video (menolak file terpotong / preview)
//   → kirim audio (retry tanpa thumb → fallback dokumen)
// ─────────────────────────────────────────────────────────────────────────────

const env = (k, d = '') => String(process.env[k] ?? d).trim()
const num = (k, d) => { const n = Number(process.env[k]); return Number.isFinite(n) && n > 0 ? n : d }
const bool = (k, d) => { const v = env(k).toLowerCase(); return v ? !['0', 'false', 'off', 'no'].includes(v) : d }

const ZYVOR_BASE = (env('ZYVOR_API_BASE') || env('PLAY_API_BASE') || 'https://api.zyvor.my.id').replace(/\/+$/, '')
const FINDFREE_BASE = env('FINDFREEAPI_BASE').replace(/\/+$/, '')
const IZUKA_BASE = (env('PLAY_IZUKA_BASE') || 'https://my.izuka-api.xyz').replace(/\/+$/, '')
const YMCDN_INIT = env('PLAY_YMCDN_INIT') || 'https://d.ymcdn.org/api/v1/init'
const YT_BASE = (env('PLAY_YT_BASE') || 'https://www.youtube.com').replace(/\/+$/, '')

const API_TIMEOUT_MS = Math.max(15000, num('PLAY_API_TIMEOUT_MS', 60000))
const AUDIO_TIMEOUT_MS = Math.max(30000, num('PLAY_AUDIO_TIMEOUT_MS', 120000))
const TOTAL_TIMEOUT_MS = Math.max(60000, num('PLAY_TOTAL_TIMEOUT_MS', 240000))
const MAX_AUDIO_BYTES = num('PLAY_MAX_MB', 100) * 1024 * 1024
const MAX_VIDEO_MIN = num('PLAY_MAX_MINUTES', 20)           // lewati kompilasi > N menit bila ada pilihan lain
const MIN_RATIO = Math.min(0.99, Math.max(0.5, num('PLAY_MIN_RATIO', 0.9))) // durasi audio minimal % durasi video
const STRICT_DURATION = bool('PLAY_STRICT_DURATION', true)
const MIN_AUDIO_BYTES = 30 * 1024

const URL_TIMEOUT_MS = Math.max(15000, num('PLAY_URL_TIMEOUT_MS', 45000))   // batas 1 URL audio agar tidak menghabiskan waktu total
const ROHAN_BASE = (env('ROHAN_API_BASE') || 'https://rizkyrohan.ai.id').replace(/\/+$/, '')

// Key cadangan: dipakai bila ROHAN_API_KEY di .env kosong / belum ikut tersalin
export const ROHAN_KEY = env('ROHAN_API_KEY') || 'rohan025b36ad1d4b6717'

const UA_MOBILE = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36'
const UA_DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
const UA_BOT = 'Mozilla/5.0 MeymellUserbot/Play'

// ── util umum ───────────────────────────────────────────────────────────────
function resolvePeer(msg) {
  if (msg?.peer) return msg.peer
  const id = msg?.chat?.id ?? msg?.chatId ?? msg?.peerId
  if (id != null && id !== '') return id
  throw new Error('CHAT_PEER_UNDEFINED')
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
    error?.rpcError?.errorMessage || error?.errorMessage || error?.message || error || 'UNKNOWN_ERROR'
  )
}

function safeFileName(value = 'music') {
  return String(value || 'music')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'music'
}

function formatDuration(value = 0) {
  let sec = Number(value || 0)
  if (sec > 100000) sec = Math.floor(sec / 1000)
  sec = Math.max(0, Math.floor(sec))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

function parseDurationToSec(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value > 100000 ? Math.floor(value / 1000) : Math.floor(value)
  const s = String(value || '').trim()
  if (!s) return 0
  if (/^\d+(\.\d+)?$/.test(s)) return Math.floor(Number(s))
  const parts = s.split(':').map(Number)
  if (parts.some((n) => !Number.isFinite(n))) return 0
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  return 0
}

function shortUrl(u) {
  try { const x = new URL(u); return `${x.host}${x.pathname}`.slice(0, 55) } catch { return String(u).slice(0, 55) }
}

function cleanUrl(raw) {
  return String(raw || '')
    .trim()
    .replace(/^["'<\s]+|["'>\s]+$/g, '')
    .replace(/&amp;/gi, '&')
    .replace(/\\u0026/gi, '&')
    .replace(/\\\//g, '/')
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchJson(url, { timeout = API_TIMEOUT_MS, headers = {}, method = 'GET', body } = {}) {
  const response = await fetch(url, {
    method,
    signal: AbortSignal.timeout(timeout),
    redirect: 'follow',
    headers: { Accept: 'application/json', 'User-Agent': UA_MOBILE, ...headers },
    ...(body ? { body } : {})
  })
  const text = await response.text()
  let data
  try { data = JSON.parse(text) } catch { throw new Error(`API_HTTP_${response.status}_INVALID_JSON`) }
  if (!response.ok) throw new Error(String(data?.message || data?.msg || data?.error?.code || `API_HTTP_${response.status}`))
  return data
}

async function fetchBody(url, opts) {
  const data = await fetchJson(url, opts)
  if (data?.status === false || data?.success === false) {
    throw new Error(String(data?.message || data?.msg || data?.error || 'API_STATUS_FALSE'))
  }
  return data
}

// ── ffmpeg (opsional, dipakai untuk probe durasi + konversi ke mp3) ──────────
let ffmpegBinPromise = null
function ffmpegBin() {
  if (!ffmpegBinPromise) {
    ffmpegBinPromise = (async () => {
      const candidates = []
      try { const m = await import('ffmpeg-static'); if (m.default) candidates.push(m.default) } catch {}
      candidates.push('ffmpeg')
      for (const bin of candidates) {
        try {
          await new Promise((res, rej) => execFile(bin, ['-version'], { timeout: 10000 }, (e) => (e ? rej(e) : res())))
          return bin
        } catch {}
      }
      return null
    })()
  }
  return ffmpegBinPromise
}

function runFfmpeg(bin, args, timeout = 180000) {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout, maxBuffer: 16 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
      resolve({ error, stderr: String(stderr || '') })
    })
  })
}

async function withTempDir(fn) {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'play-'))
  try { return await fn(dir) } finally { fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}) }
}

/** Durasi nyata (detik) dari buffer audio; null bila ffmpeg tidak ada / tidak terbaca. */
async function probeDuration(buffer) {
  const bin = await ffmpegBin()
  if (!bin) return null
  return withTempDir(async (dir) => {
    const input = path.join(dir, 'in.bin')
    await fs.promises.writeFile(input, buffer)
    const { stderr } = await runFfmpeg(bin, ['-hide_banner', '-i', input], 30000)
    const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/)
    if (!m) return null
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
  })
}

async function convertToMp3(buffer) {
  const bin = await ffmpegBin()
  if (!bin) throw new Error('FFMPEG_UNAVAILABLE')
  return withTempDir(async (dir) => {
    const input = path.join(dir, 'in.bin')
    const output = path.join(dir, 'out.mp3')
    await fs.promises.writeFile(input, buffer)
    const { error } = await runFfmpeg(bin, [
      '-y', '-i', input, '-vn', '-map_metadata', '-1',
      '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '192k', output
    ])
    const out = await fs.promises.readFile(output).catch(() => null)
    if (!out?.length) throw new Error(`CONVERT_FAILED${error ? ' ' + String(error.message).slice(0, 60) : ''}`)
    return out
  })
}

// ── validasi & normalisasi audio ─────────────────────────────────────────────
function sniffKind(b) {
  if (!b || b.length < 12) return 'unknown'
  if (b.toString('latin1', 0, 3) === 'ID3') return 'mp3'
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return ((b[1] >> 1) & 3) === 0 ? 'aac' : 'mp3'
  if (b.toString('latin1', 4, 8) === 'ftyp') return 'm4a'
  if (b.toString('latin1', 0, 4) === 'OggS') return 'ogg'
  if (b.toString('latin1', 0, 4) === 'RIFF') return 'wav'
  if (b.toString('latin1', 0, 4) === 'fLaC') return 'flac'
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm'
  return 'unknown'
}

function looksLikeText(b) {
  const head = b.subarray(0, 64).toString('utf8').trimStart()
  return /^[<{[]/.test(head) || /^<!doctype|^<html/i.test(head)
}

/** Pastikan buffer = audio sah & LENGKAP. Mengembalikan { buffer, ext, mime, duration }. */
export async function finalizeAudio(raw, expectedSec) {
  let { buffer } = raw
  if (looksLikeText(buffer)) throw new Error('MEDIA_NOT_AUDIO')
  if (buffer.length < MIN_AUDIO_BYTES) throw new Error('MEDIA_TOO_SMALL')

  let kind = sniffKind(buffer)
  let ext = 'mp3'
  let mime = 'audio/mpeg'

  if (kind !== 'mp3') {
    try {
      buffer = await convertToMp3(buffer)
      kind = 'mp3'
    } catch (e) {
      if (kind === 'm4a') { ext = 'm4a'; mime = 'audio/mp4' }
      else throw new Error(`MEDIA_FORMAT_${kind.toUpperCase()}: ${errText(e)}`)
    }
  }

  const probed = await probeDuration(buffer).catch(() => null)
  const expected = Number(expectedSec) || 0

  if (STRICT_DURATION && expected >= 45) {
    if (probed != null) {
      if (probed < expected * MIN_RATIO - 2) {
        throw new Error(`MEDIA_TRUNCATED ${formatDuration(probed)}/${formatDuration(expected)}`)
      }
    } else if (buffer.length < expected * 4000) { // < ~32 kbps ⇒ hampir pasti terpotong
      throw new Error('MEDIA_TRUNCATED_SIZE')
    }
  }

  return { buffer, ext, mime, duration: Math.round(probed || expected || 0) }
}

async function downloadBuffer(url, timeout = 60000, headersExtra = {}, ua = UA_BOT) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    redirect: 'follow',
    headers: { Accept: '*/*', 'User-Agent': ua, ...headersExtra }
  })
  if (!response.ok) throw new Error(`MEDIA_HTTP_${response.status}`)
  const len = Number(response.headers.get('content-length') || 0)
  if (len > MAX_AUDIO_BYTES) throw new Error('MEDIA_TOO_LARGE')
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('MEDIA_EMPTY')
  if (buffer.length > MAX_AUDIO_BYTES) throw new Error('MEDIA_TOO_LARGE')
  return { buffer, contentType: String(response.headers.get('content-type') || '').split(';')[0].toLowerCase() }
}

/** Unduh URL audio (3 gaya header, dengan retry untuk error sementara). */
export async function downloadAudio(url, extraHeaders = {}) {
  let lastErr
  const origin = (() => { try { return new URL(url).origin } catch { return '' } })()
  const variants = [
    [extraHeaders, UA_MOBILE],
    [{ Referer: `${origin}/`, Origin: origin, ...extraHeaders }, UA_DESKTOP],
    [{ Referer: 'https://id.ytmp3.mobi/', ...extraHeaders }, UA_MOBILE]
  ]
  for (const [hdr, ua] of variants) {
    try {
      const res = await downloadBuffer(url, Math.min(AUDIO_TIMEOUT_MS, URL_TIMEOUT_MS), hdr, ua)
      if (/text\/html|application\/json/.test(res.contentType)) throw new Error('MEDIA_NOT_AUDIO')
      return res
    } catch (e) {
      lastErr = e
      if (/MEDIA_TOO_LARGE/.test(errText(e))) break
      // Macet / dibatalkan (umum di link googlevideo): ganti header percuma, langsung pindah sumber
      if (/abort|cancel|timeout|timed out/i.test(`${e?.name} ${e?.code} ${errText(e)}`)) break
      if (/MEDIA_HTTP_(404|410)/.test(errText(e))) break // URL mati, header lain tidak membantu
    }
  }
  throw lastErr || new Error('MEDIA_DOWNLOAD_FAILED')
}

// ── pencarian YouTube ────────────────────────────────────────────────────────
const YT_ID_RE = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|music\.youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/)([\w-]{11})/i
const isYoutubeLink = (q) => YT_ID_RE.test(String(q || ''))
const videoIdFromUrl = (u) => String(u || '').match(YT_ID_RE)?.[1] || ''

function mkVideo(id, o = {}) {
  return {
    id,
    url: `https://www.youtube.com/watch?v=${id}`,
    title: String(o.title || 'YouTube'),
    author: String(o.author || 'YouTube'),
    duration: parseDurationToSec(o.duration || 0),
    views: o.views || '',
    ago: o.ago || '',
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
  }
}

function collectRenderers(node, out, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 14 || out.length >= 12) return
  if (Array.isArray(node)) { for (const n of node) collectRenderers(n, out, depth + 1); return }
  if (node.videoRenderer?.videoId) out.push(node.videoRenderer)
  for (const v of Object.values(node)) if (v && typeof v === 'object') collectRenderers(v, out, depth + 1)
}

async function searchScrape(query) {
  const u = new URL(`${YT_BASE}/results`)
  u.searchParams.set('search_query', query)
  u.searchParams.set('sp', 'EgIQAQ%3D%3D') // filter: video saja
  const res = await fetch(u, {
    signal: AbortSignal.timeout(25000),
    headers: {
      'User-Agent': UA_DESKTOP,
      'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
      Cookie: 'CONSENT=YES+cb; SOCS=CAI'
    }
  })
  if (!res.ok) throw new Error(`YT_HTTP_${res.status}`)
  const html = await res.text()
  const m = html.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s) || html.match(/ytInitialData"\]\s*=\s*(\{.+?\});/s)
  if (!m) throw new Error('YT_NO_INITIAL_DATA')
  const renderers = []
  collectRenderers(JSON.parse(m[1]), renderers)
  const list = renderers
    .map((r) => mkVideo(r.videoId, {
      title: r.title?.runs?.map((x) => x.text).join('') || r.title?.simpleText,
      author: r.ownerText?.runs?.[0]?.text || r.longBylineText?.runs?.[0]?.text,
      duration: r.lengthText?.simpleText || '',
      views: r.viewCountText?.simpleText || '',
      ago: r.publishedTimeText?.simpleText || ''
    }))
    .filter((v) => v.duration > 0) // buang live/upcoming
  if (!list.length) throw new Error('YT_NO_RESULT')
  return list
}

async function searchYtSearchPkg(query) {
  const mod = await import('yt-search') // opsional; dipakai bila terpasang
  const yts = mod.default || mod
  const r = await yts(query)
  const list = (r?.videos || []).slice(0, 8).map((v) => mkVideo(v.videoId, {
    title: v.title, author: v.author?.name, duration: v.seconds || v.timestamp, views: v.views, ago: v.ago
  }))
  if (!list.length) throw new Error('YTS_NO_RESULT')
  return list
}

async function searchZyvor(query) {
  const u = new URL(`${ZYVOR_BASE}/api/search/youtube-search`)
  u.searchParams.set('query', query)
  const b = await fetchBody(u.toString())
  const res = b?.result?.videos || b?.result || b?.data
  const list = (Array.isArray(res) ? res : []).map((v) => {
    const id = videoIdFromUrl(v?.url || v?.link)
    return id ? mkVideo(id, {
      title: v.title, author: v.author || v.channel || v.owner, duration: v.duration || v.seconds
    }) : null
  }).filter(Boolean)
  if (!list.length) throw new Error('ZYVOR_NO_RESULT')
  return list
}

async function searchInvidious(query) {
  const hosts = env('PLAY_INVIDIOUS').split(',').map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean)
  let last
  for (const host of hosts) {
    try {
      const u = new URL(`${host}/api/v1/search`)
      u.searchParams.set('q', query); u.searchParams.set('type', 'video')
      const arr = await fetchJson(u.toString(), { timeout: 20000 })
      const list = (Array.isArray(arr) ? arr : []).filter((v) => v.videoId && v.lengthSeconds > 0)
        .map((v) => mkVideo(v.videoId, { title: v.title, author: v.author, duration: v.lengthSeconds, views: v.viewCount }))
      if (list.length) return list
    } catch (e) { last = e }
  }
  throw last || new Error('INVIDIOUS_NOT_CONFIGURED')
}

async function oembed(id) {
  try {
    const d = await fetchJson(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`, { timeout: 15000 })
    return { title: d.title, author: d.author_name }
  } catch { return {} }
}

/** Daftar kandidat video (urut relevansi). Link YouTube langsung → 1 kandidat. */
async function searchVideos(query, errors) {
  const direct = videoIdFromUrl(query)
  if (direct) {
    const info = await oembed(direct)
    let duration = 0
    try { duration = (await searchScrape(info.title || direct)).find((v) => v.id === direct)?.duration || 0 } catch {}
    return [mkVideo(direct, { ...info, duration })]
  }
  let list = null
  for (const [label, fn] of [['yt-scrape', searchScrape], ['yt-search', searchYtSearchPkg], ['zyvor-search', searchZyvor], ['invidious', searchInvidious]]) {
    try { list = await fn(query); if (list?.length) break } catch (e) {
      if (label === 'yt-search' && /Cannot find package|ERR_MODULE_NOT_FOUND/i.test(errText(e))) continue
      if (label === 'invidious' && /NOT_CONFIGURED/.test(errText(e))) continue
      errors.push(`${label}: ${errText(e)}`)
    }
  }
  if (!list?.length) return []
  // utamakan video ≤ MAX_VIDEO_MIN (hindari kompilasi/jam-jaman), urutan relevansi tetap
  const normal = list.filter((v) => !v.duration || v.duration <= MAX_VIDEO_MIN * 60)
  return (normal.length ? normal : list).slice(0, 3)
}

// ── provider audio: tiap provider mengembalikan daftar URL kandidat ───────────
const IMAGE_URL = /\.(jpe?g|png|webp|gif)(\?|$)|ytimg\.com|googleusercontent|\/vi\/|thumb/i
const AUDIO_HINT = /\.(mp3|m4a|aac|opus|ogg|wav)(\?|$)|audio|mp3|download|dl/i

function collectUrls(value, out = [], depth = 0, key = '') {
  if (depth > 8 || value == null) return out
  if (typeof value === 'string') {
    let t = cleanUrl(value)
    if (t.startsWith('/') && !t.startsWith('//') && /url|link|download|file|audio|mp3|path|src/i.test(key)) t = `${ZYVOR_BASE}${t}`
    if (/^https?:\/\//i.test(t) && !out.includes(t)) out.push(t)
    return out
  }
  if (Array.isArray(value)) { for (const v of value) collectUrls(v, out, depth + 1, key); return out }
  if (typeof value === 'object') for (const [k, v] of Object.entries(value)) collectUrls(v, out, depth + 1, k)
  return out
}

function audioUrlsFrom(result) {
  const all = collectUrls(result).filter((u) => !IMAGE_URL.test(u) && !/youtu\.?be/i.test(u))
  const hinted = all.filter((u) => AUDIO_HINT.test(u))
  return [...hinted, ...all.filter((u) => !hinted.includes(u))].slice(0, 6)
}

function downloaderAudioUrls(body) {
  const r = body?.result || body?.data || body || {}
  const explicit = [
    body?.result_url, r?.result_url, r?.download_url, r?.downloadUrl, r?.download, r?.url,
    r?.audio && (r.audio.url || r.audio),
    ...(Array.isArray(r?.downloads) ? r.downloads.map((d) => d?.url || d) : [])
  ].filter((x) => typeof x === 'string').map(cleanUrl).filter((x) => /^https?:\/\//i.test(x) && !/youtu\.?be/i.test(x))
  return [...new Set([...explicit, ...audioUrlsFrom(body)])].slice(0, 6)
}

/** 0) API Rohan: /api/ytdl?url=&format=mp3&key= (key dari ROHAN_API_KEY) */
async function provRohan(video) {
  const u = new URL(`${ROHAN_BASE}/api/ytdl`)
  u.searchParams.set('url', video.url)
  u.searchParams.set('type', 'Audio')
  u.searchParams.set('key', ROHAN_KEY)
  return rohanUrls(await fetchBody(u.toString()))
}

/** Cadangan Rohan: Spotify Play pakai judul (bila ytdl gagal) */
function provRohanSpotify(query) {
  return async (video) => {
    const u = new URL(`${ROHAN_BASE}/api/${env('ROHAN_EP_RSPOTIFYPLAY') || 'spotifyplay'}`)
    const q = videoIdFromUrl(query) ? video.title : query
    for (const k of ['query', 'q', 'judul']) u.searchParams.set(k, q)
    u.searchParams.set('key', ROHAN_KEY)
    return rohanUrls(await fetchBody(u.toString()))
  }
}

function rohanUrls(body) {
  const urls = downloaderAudioUrls(body)
  if (!urls.length) throw new Error('AUDIO_URL_NOT_FOUND')
  return urls
}

/** 1) izuka-api ytmp3 (dipakai bot WA) */
async function provIzuka(video) {
  const u = new URL(`${IZUKA_BASE}/api/downloader/ytmp3`)
  u.searchParams.set('url', video.url)
  const body = await fetchBody(u.toString())
  const urls = downloaderAudioUrls(body)
  if (!urls.length) throw new Error('AUDIO_URL_NOT_FOUND')
  return urls
}

/** 2) ytmp3.mobi (ymcdn): init → convert → polling progress → downloadURL */
async function provYmcdn(video) {
  const headers = { Referer: 'https://id.ytmp3.mobi/', 'User-Agent': UA_MOBILE }
  const jfetch = (url) => fetchJson(url, { timeout: 30000, headers })
  const withParams = (base, params) => {
    const u = new URL(base)
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v)
    return u.toString()
  }
  const init = await jfetch(withParams(YMCDN_INIT, { p: 'y', 23: '1llum1n471', _: Math.random() }))
  if (!init?.convertURL) throw new Error('YMCDN_INIT_FAILED')

  let conv = await jfetch(withParams(init.convertURL, { v: video.id, f: 'mp3', _: Math.random() }))
  if (conv?.redirect && conv?.redirectURL) {
    conv = await jfetch(withParams(conv.redirectURL, { _: Math.random() }))
  }
  if (!conv?.progressURL || !conv?.downloadURL) throw new Error('YMCDN_CONVERT_FAILED')

  for (let i = 0; i < 60; i++) {
    const p = await jfetch(withParams(conv.progressURL, { _: Math.random() }))
    if ((p?.error || 0) > 0) throw new Error(`YMCDN_ERROR_${p.error}`)
    if (Number(p?.progress || 0) >= 3) return [cleanUrl(conv.downloadURL)]
    await sleep(500)
  }
  throw new Error('YMCDN_TIMEOUT')
}

/** 3) Zyvor — insvid/savetube/allinone* (sering mati; sengaja di belakang) */
function provZyvor(path, params) {
  return async (video) => {
    const u = new URL(`${ZYVOR_BASE}/api/downloader/${path}`)
    u.searchParams.set('url', video.url)
    for (const [k, v] of Object.entries(params || {})) u.searchParams.set(k, v)
    const urls = downloaderAudioUrls(await fetchBody(u.toString()))
    if (!urls.length) throw new Error('AUDIO_URL_NOT_FOUND')
    return urls
  }
}

/** 4) Cobalt (audio only) */
function provCobalt(api) {
  return async (video) => {
    const endpoint = /\/api\//i.test(api) ? api : `${api.replace(/\/$/, '')}/`
    const body = await fetchJson(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: video.url, downloadMode: 'audio', audioFormat: 'mp3', filenameStyle: 'basic' })
    })
    const link = body?.url || body?.audio || (Array.isArray(body?.links) && body.links[0]?.url)
    if (!/^https?:\/\//i.test(String(link || ''))) throw new Error(String(body?.error?.code || body?.text || 'COBALT_NO_URL'))
    return [String(link)]
  }
}

/** 5) API buatan sendiri: PLAY_EXTRA_APIS="https://host/api?url={url},https://host2/dl?id={id}&q={query}" */
function provExtra(tpl, query) {
  return async (video) => {
    const full = tpl.replaceAll('{query}', encodeURIComponent(query)).replaceAll('{url}', encodeURIComponent(video.url)).replaceAll('{id}', video.id)
    const body = await fetchBody(full)
    const urls = downloaderAudioUrls(body)
    if (!urls.length) throw new Error('AUDIO_URL_NOT_FOUND')
    return urls
  }
}

/** 6) mp3juices lewat Zyvor (pakai query, bukan link) */
function provMp3juices(query) {
  return async () => {
    const u = new URL(`${ZYVOR_BASE}/api/downloader/mp3juices`)
    u.searchParams.set('query', query)
    u.searchParams.set('type', 'audio')
    const urls = downloaderAudioUrls(await fetchBody(u.toString()))
    if (!urls.length) throw new Error('AUDIO_URL_NOT_FOUND')
    return urls
  }
}

function buildProviders(query) {
  const list = [
    ['rohan', provRohan],
    ['rohan-spotify', provRohanSpotify(query)],
    ['izuka', provIzuka],
    ['ytmp3mobi', provYmcdn],
    ['insvid', provZyvor('insvid')],
    ['savetube', provZyvor('savetube', { type: 'mp3' })],
    ['allinone', provZyvor('allinone')],
    ['allinonev2', provZyvor('allinonev2')],
    ['allinonev3', provZyvor('allinonev3')]
  ]
  const cobalts = [env('COBALT_API'), 'https://cobalt-api.kwiatekmiki.com', 'https://api.cobalt.tools'].filter(Boolean)
  for (const api of [...new Set(cobalts)]) list.push([`cobalt ${shortUrl(api)}`, provCobalt(api)])
  for (const tpl of env('PLAY_EXTRA_APIS').split(',').map((x) => x.trim()).filter(Boolean)) {
    list.push([`extra ${shortUrl(tpl)}`, provExtra(tpl, query)])
  }
  list.push(['mp3juices', provMp3juices(query)])
  // PLAY_PROVIDERS_FIRST=extra ⇒ pindahkan provider ber-awalan itu ke depan
  const first = env('PLAY_PROVIDERS_FIRST')
  if (first) list.sort((a, b) => Number(b[0].startsWith(first)) - Number(a[0].startsWith(first)))
  return list
}

/** Coba tiap provider → tiap URL → validasi penuh. Berhenti di audio lengkap pertama. */
async function fetchFullAudio(video, query, errors, deadline) {
  for (const [label, fn] of buildProviders(query)) {
    if (Date.now() > deadline) { errors.push('timeout total'); break }
    let urls
    try { urls = await fn(video) } catch (e) { errors.push(`${label}: ${errText(e)}`); continue }
    for (const url of urls.slice(0, 3)) {
      if (Date.now() > deadline) break
      try {
        const raw = await downloadAudio(url)
        const audio = await finalizeAudio(raw, label === 'rohan-spotify' ? 0 : video.duration) // versi Spotify beda durasi
        return { audio, source: label }
      } catch (e) {
        errors.push(`${label} ${shortUrl(url)}: ${errText(e)}`)
      }
    }
  }
  return null
}

// ── cache disk (diport dari bot WA) ──────────────────────────────────────────
const CACHE_DIR = path.resolve(env('PLAY_CACHE_DIR') || path.join(process.cwd(), 'storage', 'cache', 'audio'))
const CACHE_MAX_FILES = num('PLAY_CACHE_MAX_FILES', 200)
const CACHE_MAX_BYTES = num('PLAY_CACHE_MAX_MB', 600) * 1024 * 1024
const CACHE_ALIAS_TTL = 30 * 24 * 3600 * 1000
const CACHE_ON = bool('PLAY_CACHE', true)

const cache = (() => {
  const P = (...a) => path.join(CACHE_DIR, ...a)
  const norm = (q) => String(q).toLowerCase().replace(/\s+/g, ' ').trim()
  const aliasFile = (q) => P(`q-${crypto.createHash('sha1').update(norm(q)).digest('hex').slice(0, 24)}.json`)
  const readJson = async (f) => { try { return JSON.parse(await fs.promises.readFile(f, 'utf8')) } catch { return null } }
  const rm = (...fs_) => Promise.all(fs_.map((f) => fs.promises.unlink(f).catch(() => null)))
  const rmKey = (id) => rm(P(`${id}.audio`), P(`${id}.json`))

  async function get(id) {
    if (!CACHE_ON || !/^[\w-]{11}$/.test(id)) return null
    const info = await readJson(P(`${id}.json`))
    if (!info) return null
    try {
      const buffer = await fs.promises.readFile(P(`${id}.audio`))
      if (buffer.length < MIN_AUDIO_BYTES) throw new Error('rusak')
      const now = new Date()
      fs.promises.utimes(P(`${id}.audio`), now, now).catch(() => null)
      return { info, buffer }
    } catch { await rmKey(id); return null }
  }

  async function findByQuery(q) {
    if (!CACHE_ON || !norm(q)) return null
    const a = await readJson(aliasFile(q))
    if (!a?.id) return null
    const hit = await get(a.id)
    if (!hit) await rm(aliasFile(q))
    return hit
  }

  async function prune() {
    const names = await fs.promises.readdir(CACHE_DIR).catch(() => [])
    const now = Date.now()
    const items = []
    for (const f of names) {
      const st = await fs.promises.stat(P(f)).catch(() => null)
      if (!st) continue
      if (f.startsWith('q-')) { if (now - st.mtimeMs > CACHE_ALIAS_TTL) await rm(P(f)); continue }
      if (f.endsWith('.audio')) items.push({ id: f.slice(0, -6), size: st.size, t: st.mtimeMs })
    }
    items.sort((a, b) => a.t - b.t)
    let total = items.reduce((n, i) => n + i.size, 0)
    let count = items.length
    for (const it of items) {
      if (count <= CACHE_MAX_FILES && total <= CACHE_MAX_BYTES) break
      await rmKey(it.id); total -= it.size; count--
    }
  }

  async function save(id, info, buffer, query) {
    if (!CACHE_ON || !/^[\w-]{11}$/.test(id)) return
    try {
      await fs.promises.mkdir(CACHE_DIR, { recursive: true })
      const tmp = P(`${id}.audio.tmp-${process.pid}-${Date.now()}`)
      await fs.promises.writeFile(tmp, buffer)
      await fs.promises.rename(tmp, P(`${id}.audio`))
      await fs.promises.writeFile(P(`${id}.json`), JSON.stringify(info))
      if (query) await fs.promises.writeFile(aliasFile(query), JSON.stringify({ id }))
      await prune()
    } catch {}
  }

  async function alias(q, id) {
    if (!CACHE_ON || !norm(q)) return
    await fs.promises.writeFile(aliasFile(q), JSON.stringify({ id })).catch(() => null)
  }

  return { get, findByQuery, save, alias }
})()

// ── resolusi utama ───────────────────────────────────────────────────────────
function toTrack(video, audio, source) {
  return {
    id: video.id,
    url: video.url,
    title: video.title,
    artist: video.author,
    duration: audio.duration || video.duration,
    format: audio.ext,
    ext: audio.ext,
    mime: audio.mime,
    views: video.views,
    ago: video.ago,
    coverUrl: video.thumbnail,
    source
  }
}

async function resolvePlay(query) {
  const errors = []
  const deadline = Date.now() + TOTAL_TIMEOUT_MS

  // 1) cache (query persis sama, atau link YouTube yang pernah diputar)
  const idFromLink = videoIdFromUrl(query)
  const hit = idFromLink ? await cache.get(idFromLink) : await cache.findByQuery(query)
  if (hit) {
    const { info, buffer } = hit
    return {
      track: { ...info, source: 'cache' },
      audio: { buffer, contentType: info.mime || 'audio/mpeg' }
    }
  }

  // 2) cari video
  const videos = await searchVideos(query, errors)
  if (!videos.length) throw new Error(`Lagu tidak ditemukan → ${[...new Set(errors)].slice(0, 3).join(' | ')}`)

  // 3) cache per videoId (query berbeda, video sama)
  for (const v of videos.slice(0, 1)) {
    const c = await cache.get(v.id)
    if (c) {
      cache.alias(query, v.id)
      return { track: { ...c.info, source: 'cache' }, audio: { buffer: c.buffer, contentType: c.info.mime || 'audio/mpeg' } }
    }
  }

  // 4) unduh audio lengkap; bila video #1 gagal total → coba video #2/#3
  for (const video of videos) {
    const got = await fetchFullAudio(video, query, errors, deadline)
    if (got) {
      const track = toTrack(video, got.audio, got.source)
      cache.save(video.id, track, got.audio.buffer, query)
      return { track, audio: { buffer: got.audio.buffer, contentType: got.audio.mime } }
    }
    if (Date.now() > deadline) break
  }

  const all = [...new Set(errors)]
  // error Rohan selalu ditampilkan paling depan supaya penyebabnya kelihatan
  const uniq = [...all.filter((x) => x.startsWith('rohan')).slice(0, 2), ...all.filter((x) => !x.startsWith('rohan')).slice(-3)].map((x) => x.slice(0, 150))
  throw new Error(uniq.length ? `Semua sumber gagal → ${uniq.join(' | ')}` : 'AUDIO_URL_NOT_FOUND')
}

// ── tampilan & pengiriman ────────────────────────────────────────────────────
function imageProxyUrl(url, width = 720, quality = 82) {
  return 'https://wsrv.nl/?' +
    `url=${encodeURIComponent(url)}` +
    `&w=${width}&h=${width}&fit=cover&output=jpg&q=${quality}`
}

async function prepareRichCover(coverUrl) {
  if (!coverUrl) return null
  try {
    const original = await downloadBuffer(coverUrl, 20000)
    const mime = original.contentType.startsWith('image/') ? original.contentType : 'image/jpeg'
    const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg'
    return { buffer: original.buffer, mime, fileName: `cover.${ext}` }
  } catch {}
  try {
    const proxied = await downloadBuffer(imageProxyUrl(coverUrl), 25000)
    return { buffer: proxied.buffer, mime: 'image/jpeg', fileName: 'cover.jpg' }
  } catch {
    return null
  }
}

async function prepareAudioThumb(coverUrl) {
  if (!coverUrl) return null
  for (const quality of [60, 45, 32]) {
    try {
      const result = await downloadBuffer(imageProxyUrl(coverUrl, 320, quality), 25000)
      if (result.buffer.length <= 200 * 1024) return result.buffer
    } catch {}
  }
  try {
    const r = await downloadBuffer(coverUrl, 20000)
    if (r.buffer.length <= 200 * 1024) return r.buffer
  } catch {}
  return null
}

function textOnlyHtml(rich, self, query, track) {
  const rows = [
    `<tr><th>${rich.emoji('star')} Title</th><td><b>${esc(track.title)}</b></td></tr>`,
    `<tr><th>${rich.emoji('user')} Artist</th><td><b>${esc(track.artist)}</b></td></tr>`,
    `<tr><th>${rich.emoji('time')} Duration</th><td><code>${esc(formatDuration(track.duration))}</code></td></tr>`,
    `<tr><th>${rich.emoji('folder')} Format</th><td><code>${esc(String(track.format || 'mp3').toUpperCase())}</code></td></tr>`,
    ...(track.views ? [`<tr><th>${rich.emoji('code')} Views</th><td><code>${esc(track.views)}</code></td></tr>`] : []),
    `<tr><th>${rich.emoji('code')} Query</th><td><code>${esc(query)}</code></td></tr>`
  ].join('\n')
  return `
<h2>${rich.emoji('premium')} NOW PLAYING</h2>
<table bordered striped>
${rows}
</table>
<blockquote>${rich.emoji('sparkle')} Audio lengkap dikirim di pesan berikutnya.${track.url ? `\n${esc(track.url)}` : ''}</blockquote>`
}

async function sendNativeRich({ client, msg, rich, html, attachments, fallbackHtml, fallbackTitle }) {
  try {
    if (rich?.reply) {
      return await rich.reply(html, {
        title: fallbackTitle || 'NOW PLAYING',
        description: 'Play Music',
        ...(attachments?.cover ? { media: attachments.cover } : {})
      })
    }
  } catch {}
  try {
    return await client.sendText(resolvePeer(msg), fallbackHtml || html, { replyTo: msg.id })
  } catch {
    return null
  }
}

/** Kirim audio utuh. Urutan percobaan: dengan thumb → tanpa thumb → sebagai dokumen. */
export async function sendAudioWithCover(client, msg, track, audio) {
  const thumb = await prepareAudioThumb(track.coverUrl)
  const ext = track.ext || 'mp3'
  const fileName = `${safeFileName(track.title)}.${ext}`
  const fileMime = audio.contentType?.startsWith('audio/') ? audio.contentType : (ext === 'm4a' ? 'audio/mp4' : 'audio/mpeg')
  const peer = resolvePeer(msg)
  const base = {
    fileName, fileMime,
    duration: Math.max(0, Math.floor(Number(track.duration) || 0)),
    title: track.title,
    performer: track.artist
  }
  const attempts = [
    ...(thumb ? [() => InputMedia.audio(audio.buffer, { ...base, thumb })] : []),
    () => InputMedia.audio(audio.buffer, base),
    () => InputMedia.document(audio.buffer, { fileName, fileMime })
  ]
  let lastErr
  for (const make of attempts) {
    try {
      return await client.sendMedia(peer, make(), { replyTo: msg.id })
    } catch (e) {
      lastErr = e
      const t = errText(e)
      if (/FLOOD_WAIT|SLOWMODE|CHAT_WRITE_FORBIDDEN|CHAT_SEND_AUDIOS_FORBIDDEN|USER_BANNED/i.test(t)) {
        const wait = Number(t.match(/FLOOD_WAIT_?(\d+)/i)?.[1] || e?.seconds || 0)
        if (wait && wait <= 30) { await sleep((wait + 1) * 1000); continue }
        if (!/SEND_AUDIOS_FORBIDDEN/i.test(t)) break
      }
    }
  }
  throw lastErr || new Error('SEND_AUDIO_FAILED')
}

async function richInfo(rich, { title, icon = 'info', rows = [], quote = '' }) {
  const body = rows.map(([rowIcon, label, value]) => `
<tr><th>${rich.emoji(rowIcon || 'dot')} ${esc(label)}</th><td>${value}</td></tr>`).join('')
  return rich.reply(`
<h2>${rich.emoji(icon)} ${esc(title)}</h2>
${body ? `<table bordered striped>${body}</table>` : ''}
${quote ? `<blockquote>${rich.emoji('sparkle')} ${quote}</blockquote>` : ''}`, {
    title,
    description: title
  })
}

export async function run({ client, msg, self, rawArgs, prefix, rich }) {
  const query = String(rawArgs || '').trim()

  if (!query) {
    const usageLine = `${prefix}play <judul lagu | link YouTube>`
    const example = `${prefix}play anak kampung`
    return rich.reply(`
<h2>${rich.emoji('premium')} Cara Pakai .play</h2>
<p>Cari dan putar lagu lengkap dari YouTube (judul, nama artis, atau link).</p>
<pre>${esc(usageLine)}</pre>
<blockquote>${rich.emoji('sparkle')} Contoh: <code>${esc(example)}</code></blockquote>`, {
      title: 'Cara Pakai .play',
      description: 'Masukkan judul lagu atau nama artis.'
    })
  }

  await richInfo(rich, {
    title: 'SEARCHING MUSIC',
    icon: 'refresh',
    rows: [
      ['premium', 'Userbot', self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`],
      ['code', 'Query', `<code>${esc(query)}</code>`],
      ['status', 'Status', '<b>MENCARI DI YOUTUBE...</b>']
    ],
    quote: 'Tunggu sebentar, musik sedang dicari.'
  })

  try {
    const { track, audio } = await resolvePlay(query)
    const cover = await prepareRichCover(track.coverUrl)
    const html = textOnlyHtml(rich, self, query, track)
    const attachments = cover
      ? { cover: InputMedia.photo(cover.buffer, { fileName: cover.fileName, fileMime: cover.mime }) }
      : {}
    await sendNativeRich({ client, msg, rich, html, attachments, fallbackHtml: html, fallbackTitle: track.title })
    await sendAudioWithCover(client, msg, track, audio)
    return true
  } catch (error) {
    return richInfo(rich, {
      title: 'PLAY MUSIC GAGAL',
      icon: 'cancel',
      rows: [
        ['code', 'Query', `<code>${esc(query)}</code>`],
        ['warning', 'Error', `<code>${esc(errText(error).slice(0, 900))}</code>`]
      ],
      quote: 'Coba judul + nama artis, atau kirim link YouTube. Bisa juga isi PLAY_EXTRA_APIS di .env.'
    })
  }
}
