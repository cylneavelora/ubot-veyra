import { registerMediaAction } from '../core/helpers/media-actions.js'
import { sendRichPhoto, buildResultHtml } from '../core/helpers/rich-photo.js'
import { sendPending, clearPending } from '../core/helpers/pending.js'


async function fetchImageBuffer(imageUrl = '', timeoutMs = 25000) {
  const response = await fetch(imageUrl, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'image/*,*/*',
      'User-Agent': 'CelineUserbot/Canvas'
    }
  })
  if (!response.ok) throw new Error(`IMAGE_HTTP_${response.status}`)
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length || buffer.length < 200) throw new Error('IMAGE_EMPTY')
  return buffer
}

export const meta = {
  title: 'FAKE DEVELOPER',
  description: 'Buat tampilan fake developer dari foto reply, nama, dan bio.',
  usage: '{prefix}fakedeveloper <nama>|<bio> (reply foto)',
  category: 'Canvas',
  emoji: 'premium',
  aliases: ['fakedeveloper', 'fakedev']
}

const API_BASE = String(
  process.env.FAKEDEV_API ||
  'http://api.ikyyxd.my.id/canvas/fakedev'
).trim()

const IMGBB_API_KEY = String(
  process.env.IMGBB_API_KEY ||
  'fc2dde75653cec723d3480fea72f99cf'
).trim()

const IMGBB_UPLOAD_API = 'https://api.imgbb.com/1/upload'

const API_TIMEOUT_MS = Math.max(10000, Number(process.env.FAKEDEV_API_TIMEOUT_MS || 60000))
const UPLOAD_TIMEOUT_MS = Math.max(10000, Number(process.env.FAKEDEV_UPLOAD_TIMEOUT_MS || 60000))
const MAX_IMAGE_BYTES = Math.max(2 * 1024 * 1024, Number(process.env.FAKEDEV_MAX_IMAGE_BYTES || 25 * 1024 * 1024))
const SOURCE_READY_RETRY = Math.max(2, Number(process.env.FAKEDEV_SOURCE_READY_RETRY || 8))
const SOURCE_READY_DELAY_MS = Math.max(800, Number(process.env.FAKEDEV_SOURCE_READY_DELAY_MS || 1800))
const GENERATE_RETRY = Math.max(1, Number(process.env.FAKEDEV_GENERATE_RETRY || 3))
const GENERATE_DELAY_MS = Math.max(1000, Number(process.env.FAKEDEV_GENERATE_DELAY_MS || 2000))

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function clean(value = '') {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function sleep(ms = 1000) {
  return new Promise(resolve => setTimeout(resolve, ms))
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
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/<!doctype[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .replace(/<html[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .slice(0, 220)
}

function validateImgBbKey() {
  if (!IMGBB_API_KEY || IMGBB_API_KEY === 'ba9f73b24a842ad3c384e5f8dc9d88ea') {
    throw new Error('IMGBB_API_KEY_BELUM_DIISI')
  }
}

function isImageMessage(message) {
  const type = String(message?.media?.type || '').toLowerCase()
  const mime = String(message?.media?.mimeType || message?.media?.mime_type || '').toLowerCase()
  return type === 'photo' || (type === 'document' && mime.startsWith('image/'))
}

function mimeOf(message) {
  return String(message?.media?.mimeType || message?.media?.mime_type || 'image/jpeg').toLowerCase()
}

function extOfMime(mime = 'image/jpeg') {
  const type = String(mime || '').toLowerCase()
  if (type.includes('png')) return 'png'
  if (type.includes('webp')) return 'webp'
  if (type.includes('gif')) return 'gif'
  return 'jpg'
}

function sniffImageMime(buffer, contentType = '') {
  const type = String(contentType || '').toLowerCase()
  if (buffer?.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))) return 'image/png'
  if (buffer?.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  if (buffer?.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp'
  if (type.startsWith('image/')) return type.split(';')[0]
  return 'image/jpeg'
}

function normalizeHttpUrl(value = '') {
  const raw = String(value || '').trim()
  if (!/^https?:\/\//i.test(raw)) return ''
  try {
    const url = new URL(raw)
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : ''
  } catch {
    return ''
  }
}

function findImageUrl(value, depth = 0) {
  if (depth > 8 || value == null) return ''
  if (typeof value === 'string') return normalizeHttpUrl(value)
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findImageUrl(item, depth + 1)
      if (found) return found
    }
    return ''
  }
  if (typeof value === 'object') {
    for (const key of ['url', 'image', 'image_url', 'imageUrl', 'result', 'output', 'data']) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue
      const found = findImageUrl(value[key], depth + 1)
      if (found) return found
    }
    for (const item of Object.values(value)) {
      const found = findImageUrl(item, depth + 1)
      if (found) return found
    }
  }
  return ''
}

async function getReplyMessage(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

async function downloadReplyImage(client, reply) {
  const buffer = Buffer.from(await client.downloadAsBuffer(reply.media))
  if (!buffer.length) throw new Error('IMAGE_EMPTY')
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error('IMAGE_TOO_LARGE')
  return buffer
}

async function uploadImgBB(buffer, fileName, mimeType) {
  validateImgBbKey()
  if (!buffer?.length) throw new Error('IMGBB_BUFFER_EMPTY')

  const endpoint = new URL(IMGBB_UPLOAD_API)
  endpoint.searchParams.set('key', IMGBB_API_KEY)

  const form = new FormData()
  form.append('image', new Blob([buffer], { type: mimeType }), fileName)
  form.append('name', String(fileName || 'fakedev').replace(/\.[^.]+$/, '').slice(0, 80))

  const response = await fetch(endpoint, {
    method: 'POST',
    body: form,
    redirect: 'follow',
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/FakeDeveloper'
    }
  })

  const json = await response.json().catch(() => null)
  if (!response.ok || json?.success !== true) {
    throw new Error(clean(json?.error?.message || json?.error?.code || `IMGBB_HTTP_${response.status}`))
  }

  const url = normalizeHttpUrl(
    json?.data?.url ||
    json?.data?.display_url ||
    json?.data?.image?.url ||
    ''
  )
  if (!url) throw new Error('IMGBB_URL_INVALID')
  return url
}

async function ensureRemoteImageReady(url = '') {
  const target = normalizeHttpUrl(url)
  if (!target) throw new Error('SOURCE_IMAGE_URL_INVALID')

  let lastErr = null
  for (let i = 0; i < SOURCE_READY_RETRY; i++) {
    try {
      const response = await fetch(target, {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
        headers: {
          Accept: 'image/*,*/*',
          'User-Agent': 'Mozilla/5.0 CelineUserbot/FakeDeveloper'
        }
      })

      const contentType = String(response.headers.get('content-type') || '').toLowerCase()
      if (response.ok && contentType.startsWith('image/')) {
        return target
      }
      lastErr = new Error(`SOURCE_NOT_READY_${response.status}`)
    } catch (error) {
      lastErr = error
    }
    await sleep(SOURCE_READY_DELAY_MS)
  }
  throw lastErr || new Error('SOURCE_IMAGE_NOT_READY')
}

async function downloadHttpImage(url = '') {
  const target = normalizeHttpUrl(url)
  if (!target) throw new Error('RESULT_IMAGE_URL_INVALID')

  const response = await fetch(target, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'image/*,*/*',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/FakeDeveloper'
    }
  })

  if (!response.ok) throw new Error(`RESULT_IMAGE_HTTP_${response.status}`)
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('RESULT_IMAGE_EMPTY')
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error('RESULT_IMAGE_TOO_LARGE')

  const mime = sniffImageMime(buffer, response.headers.get('content-type') || '')
  return { buffer, mime }
}

function parseNameBio(rawArgs = '') {
  const raw = clean(rawArgs)
  if (!raw) return { name: '', bio: '' }
  if (raw.includes('|')) {
    const [name, ...bioParts] = raw.split('|')
    return { name: clean(name), bio: clean(bioParts.join('|')) }
  }
  const parts = raw.split(/\s+/).filter(Boolean)
  if (!parts.length) return { name: '', bio: '' }
  if (parts.length === 1) return { name: parts[0], bio: '' }
  return { name: parts[0], bio: parts.slice(1).join(' ') }
}

function buildApiUrl(imageUrl = '', name = '', bio = '') {
  const endpoint = new URL(API_BASE)
  endpoint.searchParams.set('image', imageUrl)
  endpoint.searchParams.set('nama', name)
  endpoint.searchParams.set('bio', bio)
  return endpoint.toString()
}

async function generateFakeDeveloper(sourceImageUrl = '', name = '', bio = '') {
  const apiUrl = buildApiUrl(sourceImageUrl, name, bio)
  const response = await fetch(apiUrl, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'image/*,application/json,*/*',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/FakeDeveloper'
    }
  })

  if (!response.ok) throw new Error(`FAKEDEV_HTTP_${response.status}`)
  const contentType = String(response.headers.get('content-type') || '').toLowerCase()

  if (contentType.includes('json')) {
    const json = await response.json().catch(() => null)
    const remoteUrl = findImageUrl(json)
    if (!remoteUrl) throw new Error('FAKEDEV_JSON_IMAGE_NOT_FOUND')
    return downloadHttpImage(remoteUrl)
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('FAKEDEV_RESULT_EMPTY')
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error('FAKEDEV_RESULT_TOO_LARGE')

  return {
    buffer,
    mime: sniffImageMime(buffer, contentType)
  }
}

async function generateWithRetry(sourceImageUrl = '', name = '', bio = '') {
  let lastErr = null
  for (let i = 0; i < GENERATE_RETRY; i++) {
    try {
      return await generateFakeDeveloper(sourceImageUrl, name, bio)
    } catch (error) {
      lastErr = error
      if (i < GENERATE_RETRY - 1) {
        await sleep(GENERATE_DELAY_MS)
      }
    }
  }
  throw lastErr || new Error('FAKEDEV_GENERATE_FAILED')
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('rocket')} FAKE DEVELOPER</h1>
<p>${rich.emoji('sparkle')} Buat tampilan <b>fake developer</b> dari foto reply, nama, dan bio.</p>

<hr>

<table bordered striped>
<tr><th>${rich.emoji('code')} Command</th><td><code>${esc(prefix)}fakedeveloper nama|bio</code></td></tr>
<tr><th>${rich.emoji('tag')} Alias</th><td><code>${esc(prefix)}fakedev nama|bio</code></td></tr>
<tr><th>${rich.emoji('module')} Alternatif</th><td><code>${esc(prefix)}fakedeveloper nama bio</code></td></tr>
<tr><th>${rich.emoji('check')} Input</th><td><b>WAJIB REPLY FOTO</b></td></tr>
<tr><th>${rich.emoji('star')} Image Host</th><td><b>IMGBB</b></td></tr>
</table>

<details open>
<summary>${rich.emoji('info')} CONTOH</summary>
<p><code>${esc(prefix)}fakedev raraa|halokingh</code> sambil reply foto</p>
</details>

<footer>${rich.emoji('check')} FAKE DEVELOPER • Celine Veyra</footer>`.trim()
}

function resultHtml(rich, { name = '', bio = '' } = {}) {
  return buildResultHtml({
    emoji: 'rocket',
    title: 'FAKE DEVELOPER',
    subtitle: `${rich.emoji('check')} Foto hasil dibuat dari foto reply — gambar &amp; info menyatu dalam satu pesan.`,
    rows: [
      ['user', 'Nama', name],
      ['info', 'Bio', bio],
      ['star', 'Image Host', 'IMGBB'],
      ['module', 'Status', 'READY']
    ],
    note: `${rich.emoji('sparkle')} Tekan <b>AMBIL FOTO</b> untuk mengirim gambar polos tanpa teks.`,
    footer: `${rich.emoji('check')} FAKE DEVELOPER • Celine Veyra`
  })
}

function errorHtml(rich, prefix = '.', error = '') {
  return `
<h1>${rich.emoji('cancel')} FAKE DEVELOPER</h1>
<p>${rich.emoji('time')} Gagal membuat gambar fake developer.</p>

<table bordered striped>
<tr><th>${rich.emoji('code')} Format</th><td><code>${esc(prefix)}fakedev nama|bio</code></td></tr>
<tr><th>${rich.emoji('tag')} Input</th><td><b>REPLY FOTO</b></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>

<footer>${rich.emoji('cancel')} FAKE DEVELOPER • FAILED</footer>`.trim()
}

export async function run(ctx) {
  const { client, self, msg, prefix, rich, rawArgs } = ctx
  const { name, bio } = parseNameBio(rawArgs)

  if (!name || !bio) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'FAKE DEVELOPER',
      description: 'Reply foto lalu masukkan nama dan bio.'
    })
  }

  const reply = await getReplyMessage(client, msg)
  if (!reply || !isImageMessage(reply)) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'FAKE DEVELOPER',
      description: 'Command wajib sambil reply foto.'
    })
  }

  const pending = await sendPending(msg, client, '⏳ Membuat Fake Developer…')

  try {
    validateImgBbKey()

    const sourceBuffer = await downloadReplyImage(client, reply)
    const sourceMime = mimeOf(reply)

    const sourceImgBbUrl = await uploadImgBB(
      sourceBuffer,
      `fakedev_source_${Date.now()}.${extOfMime(sourceMime)}`,
      sourceMime
    )

    // Tunggu link sumber benar-benar publik; kalau tidak API sering fallback ke gambar default.
    await ensureRemoteImageReady(sourceImgBbUrl)
    await sleep(SOURCE_READY_DELAY_MS)

    const generated = await generateWithRetry(sourceImgBbUrl, name, bio)
    const ext = extOfMime(generated.mime)
    const fileName = `fakedev_${Date.now()}.${ext}`

    // Upload hasil ke IMGBB hanya cadangan untuk tombol; kegagalannya tidak membatalkan hasil.
    let finalImageUrl = ''
    try {
      finalImageUrl = await uploadImgBB(generated.buffer, `fakedev_result_${Date.now()}.${ext}`, generated.mime)
    } catch (e) {
      console.warn('[FAKEDEV] upload hasil IMGBB gagal (pakai buffer lokal):', errText(e))
    }

    const callbackData = registerMediaAction({
      ownerId: self?.id,
      chatId: msg?.chat?.id,
      kind: 'photo',
      url: finalImageUrl || undefined,
      buffer: generated.buffer,
      fileName,
      mimeType: generated.mime,
      label: `FakeDev ${name}`,
      ttlMs: 30 * 60_000
    })

    // SATU pesan: gambar + teks + emoji premium + tombol (pola Foto Live).
    const out = await sendRichPhoto(ctx, {
      buffer: generated.buffer,
      mime: generated.mime,
      fileName,
      html: resultHtml(rich, { name, bio }),
      title: 'FAKE DEVELOPER',
      description: `${name} • ${bio}`.slice(0, 120),
      replyMarkup: {
        inline_keyboard: [[
          rich.button('AMBIL FOTO', { callbackData, style: 'success', emoji: 'rocket' })
        ]]
      }
    })
    await clearPending(client, pending)
    return out
  } catch (error) {
    await clearPending(client, pending)
    console.error('[FAKE DEVELOPER ERROR]', error?.stack || error?.message || error)
    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'FAKE DEVELOPER • Gagal',
      description: 'Belum bisa membuat fake developer sekarang.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['fakedeveloper', 'fakedev'], run, {
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    aliases: meta.aliases
  })
}
