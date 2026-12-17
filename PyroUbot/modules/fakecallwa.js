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
  title: 'FAKE CALL WA',
  description: 'Buat gambar Fake Call WhatsApp dari foto reply, nama, dan durasi.',
  usage: '{prefix}fake <nama>,<durasi> (reply foto)',
  category: 'Canvas',
  emoji: 'premium',
  aliases: ['fake', 'fakecallwa']
}

const API_BASE = String(
  process.env.FAKECALL_WA_API ||
  'http://api.ikyyxd.my.id/canvas/fakecall'
).trim()

const IMGBB_API_KEY = String(
  process.env.IMGBB_API_KEY ||
  process.env.BIMB_API_KEY ||
  'fc2dde75653cec723d3480fea72f99cf'
).trim()

const IMGBB_UPLOAD_API = 'https://api.imgbb.com/1/upload'
const API_TIMEOUT_MS = Math.max(10_000, Number(process.env.FAKECALL_WA_API_TIMEOUT_MS || 60_000))
const UPLOAD_TIMEOUT_MS = Math.max(10_000, Number(process.env.FAKECALL_WA_UPLOAD_TIMEOUT_MS || 60_000))
const MAX_IMAGE_BYTES = Math.max(2 * 1024 * 1024, Number(process.env.FAKECALL_WA_MAX_IMAGE_BYTES || 25 * 1024 * 1024))
const SOURCE_READY_RETRY = Math.max(2, Number(process.env.FAKECALL_WA_SOURCE_READY_RETRY || 8))
const SOURCE_READY_DELAY_MS = Math.max(700, Number(process.env.FAKECALL_WA_SOURCE_READY_DELAY_MS || 1500))
const GENERATE_RETRY = Math.max(1, Number(process.env.FAKECALL_WA_GENERATE_RETRY || 3))
const GENERATE_DELAY_MS = Math.max(800, Number(process.env.FAKECALL_WA_GENERATE_DELAY_MS || 1800))

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, Math.max(0, Number(ms) || 0)))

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

function isImageMessage(message) {
  const type = String(message?.media?.type || '').toLowerCase()
  const mime = String(message?.media?.mimeType || message?.media?.mime_type || '').toLowerCase()
  return type === 'photo' || (type === 'document' && mime.startsWith('image/'))
}

function mimeOf(message) {
  return String(message?.media?.mimeType || message?.media?.mime_type || 'image/jpeg').toLowerCase()
}

function extOfMime(mime = 'image/jpeg') {
  const value = String(mime || '').toLowerCase()
  if (value.includes('png')) return 'png'
  if (value.includes('webp')) return 'webp'
  if (value.includes('gif')) return 'gif'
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

async function getReplyMessage(client, msg) {
  try { return await client.getReplyTo(msg) } catch { return null }
}

async function downloadReplyImage(client, reply) {
  const buffer = Buffer.from(await client.downloadAsBuffer(reply.media))
  if (!buffer.length) throw new Error('IMAGE_EMPTY')
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error('IMAGE_TOO_LARGE')
  return buffer
}

async function uploadImgBB(buffer, fileName, mimeType) {
  if (!IMGBB_API_KEY) throw new Error('IMGBB_API_KEY_BELUM_DIISI')
  if (!buffer?.length) throw new Error('IMGBB_BUFFER_EMPTY')

  const endpoint = new URL(IMGBB_UPLOAD_API)
  endpoint.searchParams.set('key', IMGBB_API_KEY)

  const form = new FormData()
  form.append('image', new Blob([buffer], { type: mimeType }), fileName)
  form.append('name', String(fileName || 'fakecallwa').replace(/\.[^.]+$/, '').slice(0, 80))

  const response = await fetch(endpoint, {
    method: 'POST',
    body: form,
    redirect: 'follow',
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/FakeCallWA'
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

  let lastError = null
  for (let i = 0; i < SOURCE_READY_RETRY; i++) {
    try {
      const response = await fetch(target, {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
        headers: {
          Accept: 'image/*,*/*',
          'User-Agent': 'Mozilla/5.0 CelineUserbot/FakeCallWA'
        }
      })
      const contentType = String(response.headers.get('content-type') || '').toLowerCase()
      if (response.ok && contentType.startsWith('image/')) return target
      lastError = new Error(`SOURCE_NOT_READY_${response.status}`)
    } catch (error) {
      lastError = error
    }
    await sleep(SOURCE_READY_DELAY_MS)
  }

  throw lastError || new Error('SOURCE_IMAGE_NOT_READY')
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
      'User-Agent': 'Mozilla/5.0 CelineUserbot/FakeCallWA'
    }
  })

  if (!response.ok) throw new Error(`RESULT_IMAGE_HTTP_${response.status}`)
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('RESULT_IMAGE_EMPTY')
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error('RESULT_IMAGE_TOO_LARGE')

  return {
    buffer,
    mime: sniffImageMime(buffer, response.headers.get('content-type') || '')
  }
}

function parseArgs(rawArgs = '') {
  const raw = clean(rawArgs)
  if (!raw) return { name: '', duration: '' }

  for (const separator of [',', '|']) {
    const pos = raw.lastIndexOf(separator)
    if (pos > 0) {
      return {
        name: clean(raw.slice(0, pos)),
        duration: clean(raw.slice(pos + 1))
      }
    }
  }

  const match = raw.match(/^(.+?)\s+([0-9]{1,3}(?:[.:][0-9]{1,2})?)$/)
  if (match) return { name: clean(match[1]), duration: clean(match[2]) }

  return { name: '', duration: '' }
}

function validDuration(value = '') {
  return /^[0-9]{1,3}(?:[.:][0-9]{1,2})?$/.test(String(value || '').trim())
}

function buildApiUrl(imageUrl = '', name = '', duration = '') {
  const endpoint = new URL(API_BASE)
  endpoint.searchParams.set('imgUrl', imageUrl)
  endpoint.searchParams.set('name', name)
  endpoint.searchParams.set('durasi', duration)
  return endpoint.toString()
}

async function generateFakeCall(sourceImageUrl = '', name = '', duration = '') {
  const response = await fetch(buildApiUrl(sourceImageUrl, name, duration), {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'image/*,application/json,*/*',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/FakeCallWA'
    }
  })

  if (!response.ok) throw new Error(`FAKECALL_HTTP_${response.status}`)

  const contentType = String(response.headers.get('content-type') || '').toLowerCase()
  if (contentType.includes('json')) {
    const json = await response.json().catch(() => null)
    if (json?.status === false || json?.success === false) {
      throw new Error(clean(json?.message || json?.error || 'FAKECALL_API_FAILED'))
    }
    const remoteUrl = findImageUrl(json)
    if (!remoteUrl) throw new Error('FAKECALL_JSON_IMAGE_NOT_FOUND')
    return downloadHttpImage(remoteUrl)
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('FAKECALL_RESULT_EMPTY')
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error('FAKECALL_RESULT_TOO_LARGE')

  return {
    buffer,
    mime: sniffImageMime(buffer, contentType)
  }
}

async function generateWithRetry(sourceImageUrl = '', name = '', duration = '') {
  let lastError = null
  for (let i = 0; i < GENERATE_RETRY; i++) {
    try {
      return await generateFakeCall(sourceImageUrl, name, duration)
    } catch (error) {
      lastError = error
      if (i < GENERATE_RETRY - 1) await sleep(GENERATE_DELAY_MS)
    }
  }
  throw lastError || new Error('FAKECALL_GENERATE_FAILED')
}

function usageHtml(rich, prefix = '.') {
  const p = String(prefix || '.')
  return `
<h2>${rich.emoji('premium')} Cara Pakai Fake Call WA</h2>
<p>Buat tampilan Fake Call WhatsApp dari foto reply.</p>
<pre>${esc(p)}fake nama,7.21</pre>
<pre>${esc(p)}fakecallwa nama,7.21</pre>
<table bordered striped>
<tr><th>Input</th><td><b>WAJIB REPLY FOTO</b></td></tr>
<tr><th>Nama</th><td>Bebas, boleh pakai spasi</td></tr>
<tr><th>Durasi</th><td>Contoh: 7.21</td></tr>
</table>
<blockquote>Contoh: reply foto lalu ketik perintah di atas.</blockquote>`.trim()
}


function resultHtml(rich, { name = '', duration = '' } = {}) {
  return buildResultHtml({
    emoji: 'rocket',
    title: 'FAKE CALL WA • SUCCESS',
    subtitle: `${rich.emoji('check')} Tampilan Fake Call WhatsApp siap — gambar &amp; info menyatu dalam satu pesan.`,
    rows: [
      ['user', 'Nama', name],
      ['time', 'Durasi', duration],
      ['hp', 'Output', 'FAKE CALL WHATSAPP'],
      ['status', 'Status', 'READY']
    ],
    note: `${rich.emoji('keyboard')} Tekan <b>AMBIL FOTO</b> untuk mengirim gambar polos tanpa caption/text.`,
    footer: `${rich.emoji('check')} FAKE CALL WA • Celine Veyra`
  })
}

function errorHtml(rich, prefix = '.', error = '') {
  return `
<h1>${rich.emoji('cancel')} FAKE CALL WA • GAGAL</h1>
<table bordered striped>
<tr><th>${rich.emoji('code')} Format</th><td><code>${esc(prefix)}fake nama,7.21</code></td></tr>
<tr><th>${rich.emoji('check')} Input</th><td><b>REPLY FOTO</b></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<blockquote>${rich.emoji('info')} Coba ulangi dengan foto lain atau beberapa saat lagi.</blockquote>`.trim()
}

export async function run(ctx) {
  const { client, self, msg, prefix, rich, rawArgs } = ctx
  const { name, duration } = parseArgs(rawArgs)

  if (!name || !duration || !validDuration(duration)) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'FAKE CALL WA',
      description: 'Reply foto lalu masukkan nama dan durasi.'
    })
  }

  const reply = await getReplyMessage(client, msg)
  if (!reply || !isImageMessage(reply)) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'FAKE CALL WA',
      description: 'Command wajib sambil reply foto.'
    })
  }

  const pending = await sendPending(msg, client, '⏳ Membuat Fake Call WhatsApp…')

  try {
    const sourceBuffer = await downloadReplyImage(client, reply)
    const sourceMime = mimeOf(reply)

    const sourceUrl = await uploadImgBB(
      sourceBuffer,
      `fakecallwa_source_${Date.now()}.${extOfMime(sourceMime)}`,
      sourceMime
    )

    await ensureRemoteImageReady(sourceUrl)
    await sleep(SOURCE_READY_DELAY_MS)

    const generated = await generateWithRetry(sourceUrl, name, duration)
    const ext = extOfMime(generated.mime)
    const fileName = `fakecallwa_${Date.now()}.${ext}`

    let finalImageUrl = ''
    try {
      finalImageUrl = await uploadImgBB(generated.buffer, `fakecallwa_result_${Date.now()}.${ext}`, generated.mime)
    } catch (e) {
      console.warn('[FAKECALLWA] upload hasil IMGBB gagal (pakai buffer lokal):', errText(e))
    }

    const callbackData = registerMediaAction({
      ownerId: self?.id,
      chatId: msg?.chat?.id,
      kind: 'photo',
      url: finalImageUrl || undefined,
      buffer: generated.buffer,
      fileName,
      mimeType: generated.mime,
      label: `FakeCallWA ${name}`,
      ttlMs: 30 * 60_000
    })

    const out = await sendRichPhoto(ctx, {
      buffer: generated.buffer,
      mime: generated.mime,
      fileName,
      html: resultHtml(rich, { name, duration }),
      title: 'FAKE CALL WA',
      description: `${name} • ${duration}`.slice(0, 120),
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
    console.error('[FAKE CALL WA ERROR]', error?.stack || error?.message || error)
    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'FAKE CALL WA • Gagal',
      description: 'Belum bisa membuat fake call WhatsApp sekarang.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['fake', 'fakecallwa'], run, {
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    aliases: meta.aliases
  })
}
