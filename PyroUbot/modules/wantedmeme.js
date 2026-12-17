
import { registerMediaAction } from '../core/helpers/media-actions.js'
import { sendRichPhoto, buildResultHtml } from '../core/helpers/rich-photo.js'
import { sendPending, clearPending } from '../core/helpers/pending.js'

export const meta = {
  title: 'WANTED MEME',
  description: 'Buat meme Wanted dari foto reply menggunakan API wanted.',
  usage: '{prefix}wantedmeme (reply foto)',
  category: 'Canvas',
  emoji: 'premium',
  aliases: ['wantedmeme', 'wanted']
}

const API_BASE = String(
  process.env.WANTED_MEME_API ||
  'https://api.ikyyxd.my.id/canvas/image/wanted'
).trim()

// API key IMGBB dari user.
// Bisa dioverride lewat environment variable IMGBB_API_KEY.
const IMGBB_API_KEY = String(
  process.env.IMGBB_API_KEY ||
  'fc2dde75653cec723d3480fea72f99cf'
).trim()

const IMGBB_UPLOAD_API = 'https://api.imgbb.com/1/upload'

const API_TIMEOUT_MS = Math.max(
  10_000,
  Number(process.env.WANTED_MEME_API_TIMEOUT_MS || 45_000)
)

const UPLOAD_TIMEOUT_MS = Math.max(
  10_000,
  Number(process.env.WANTED_MEME_UPLOAD_TIMEOUT_MS || 45_000)
)

const MAX_IMAGE_BYTES = Math.max(
  2 * 1024 * 1024,
  Number(process.env.WANTED_MEME_MAX_IMAGE_BYTES || 20 * 1024 * 1024)
)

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
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/<!doctype[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .replace(/<html[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .slice(0, 220)
}

function validateImgBbKey() {
  if (!IMGBB_API_KEY) {
    throw new Error('IMGBB_API_KEY_BELUM_DIISI')
  }
}

function isImageMessage(message) {
  const type = String(message?.media?.type || '').toLowerCase()
  const mime = String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    ''
  ).toLowerCase()

  return type === 'photo' || (
    type === 'document' &&
    mime.startsWith('image/')
  )
}

function mimeOf(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    'image/jpeg'
  ).toLowerCase()
}

function extOfMime(mime = 'image/jpeg') {
  if (mime.includes('png')) return 'png'
  if (mime.includes('webp')) return 'webp'
  if (mime.includes('gif')) return 'gif'
  return 'jpg'
}

async function getReplyMessage(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

async function downloadReplyImage(client, reply) {
  const buffer = Buffer.from(
    await client.downloadAsBuffer(reply.media)
  )

  if (!buffer.length) {
    throw new Error('IMAGE_EMPTY')
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('IMAGE_TOO_LARGE')
  }

  return buffer
}

async function uploadImgBB(buffer, fileName, mimeType) {
  validateImgBbKey()

  const endpoint = new URL(IMGBB_UPLOAD_API)
  endpoint.searchParams.set('key', IMGBB_API_KEY)

  const form = new FormData()
  form.append(
    'image',
    new Blob([buffer], { type: mimeType }),
    fileName
  )

  form.append(
    'name',
    String(fileName || 'wanted_source')
      .replace(/\.[^.]+$/, '')
      .slice(0, 80)
  )

  const response = await fetch(endpoint, {
    method: 'POST',
    body: form,
    redirect: 'follow',
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/WantedMeme'
    }
  })

  const json = await response.json().catch(() => null)

  if (!response.ok || json?.success !== true) {
    throw new Error(
      clean(
        json?.error?.message ||
        json?.error?.code ||
        `IMGBB_HTTP_${response.status}`
      )
    )
  }

  const urls = [
    json?.data?.image?.url,
    json?.data?.display_url,
    json?.data?.medium?.url,
    json?.data?.thumb?.url,
    json?.data?.url
  ]
    .map((value) => clean(value || ''))
    .filter((value, index, all) =>
      /^https?:\/\//i.test(value) && all.indexOf(value) === index
    )

  if (!urls.length) {
    throw new Error('IMGBB_URL_INVALID')
  }

  return {
    url: urls[0],
    urls
  }
}

async function retry(fn, attempts = 2, delayMs = 700) {
  let lastError = null

  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn(i)
    } catch (error) {
      lastError = error
      if (i < attempts) {
        await new Promise((resolve) => setTimeout(resolve, delayMs * i))
      }
    }
  }

  throw lastError || new Error('RETRY_FAILED')
}

function buildResultUrl(imageUrl = '') {
  const endpoint = new URL(API_BASE)
  endpoint.searchParams.set('url', imageUrl)
  return endpoint.toString()
}

function imageMimeFromMagic(buffer = Buffer.alloc(0)) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return ''

  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg'
  }

  if (
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])
    )
  ) {
    return 'image/png'
  }

  const gif = buffer.subarray(0, 6).toString('ascii')
  if (gif === 'GIF87a' || gif === 'GIF89a') {
    return 'image/gif'
  }

  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }

  return ''
}

function findImageLikeValue(value, depth = 0) {
  if (depth > 6 || value == null) return ''

  if (typeof value === 'string') {
    const text = value.trim()
    if (/^https?:\/\//i.test(text)) return text
    if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(text)) return text
    if (text.length > 200 && /^[A-Za-z0-9+/=\r\n]+$/.test(text)) {
      return `data:image/png;base64,${text.replace(/\s+/g, '')}`
    }
    return ''
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findImageLikeValue(item, depth + 1)
      if (found) return found
    }
    return ''
  }

  if (typeof value === 'object') {
    for (const key of [
      'image', 'imageUrl', 'image_url', 'url', 'result',
      'data', 'output', 'file', 'photo', 'buffer', 'base64'
    ]) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        const found = findImageLikeValue(value[key], depth + 1)
        if (found) return found
      }
    }

    for (const nested of Object.values(value)) {
      const found = findImageLikeValue(nested, depth + 1)
      if (found) return found
    }
  }

  return ''
}

function decodeDataImage(value = '') {
  const match = String(value).match(
    /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/i
  )

  if (!match) return null

  const buffer = Buffer.from(
    match[2].replace(/\s+/g, ''),
    'base64'
  )

  if (!buffer.length) return null

  return {
    buffer,
    mimeType: match[1].toLowerCase()
  }
}

async function fetchImageBuffer(url = '') {
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'image/*,*/*;q=0.8',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/WantedMeme'
    }
  })

  if (!response.ok) {
    throw new Error(`IMAGE_FETCH_HTTP_${response.status}`)
  }

  const buffer = Buffer.from(await response.arrayBuffer())

  if (!buffer.length) throw new Error('IMAGE_FETCH_EMPTY')
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error('IMAGE_FETCH_TOO_LARGE')

  const headerType = clean(
    response.headers.get('content-type') || ''
  ).split(';')[0].toLowerCase()

  const mimeType = imageMimeFromMagic(buffer) || (
    headerType.startsWith('image/') ? headerType : ''
  )

  if (!mimeType) throw new Error('FETCHED_RESULT_NOT_IMAGE')

  return { buffer, mimeType }
}

async function downloadWantedResult(url = '') {
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'image/*,application/json,text/plain,*/*;q=0.8',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/WantedMeme'
    }
  })

  if (!response.ok) {
    throw new Error(`WANTED_HTTP_${response.status}`)
  }

  const contentType = clean(
    response.headers.get('content-type') || ''
  ).split(';')[0].toLowerCase()

  const raw = Buffer.from(await response.arrayBuffer())

  if (!raw.length) throw new Error('WANTED_RESULT_EMPTY')
  if (raw.length > MAX_IMAGE_BYTES) throw new Error('WANTED_RESULT_TOO_LARGE')

  const magicMime = imageMimeFromMagic(raw)
  if (magicMime) return { buffer: raw, mimeType: magicMime }

  if (contentType.startsWith('image/')) {
    return { buffer: raw, mimeType: contentType }
  }

  const text = raw.toString('utf8').trim()
  let json = null

  if (
    contentType.includes('application/json') ||
    contentType.includes('text/plain') ||
    raw[0] === 0x7b ||
    raw[0] === 0x5b
  ) {
    try { json = JSON.parse(text) } catch {}
  }

  if (json) {
    const nested = findImageLikeValue(json)

    if (nested) {
      const dataImage = decodeDataImage(nested)
      if (dataImage) return dataImage
      return await fetchImageBuffer(nested)
    }

    const apiError = clean(
      json?.message ||
      json?.error?.message ||
      json?.error ||
      json?.msg ||
      ''
    )

    throw new Error(
      apiError
        ? `WANTED_API_${apiError}`
        : 'WANTED_JSON_TANPA_GAMBAR'
    )
  }

  throw new Error('WANTED_RESULT_FORMAT_UNKNOWN')
}

function sourceCandidates(imgbb = {}) {
  const directUrls = Array.isArray(imgbb?.urls)
    ? imgbb.urls
    : [imgbb?.url].filter(Boolean)

  const out = []

  for (const direct of directUrls) {
    if (!/^https?:\/\//i.test(String(direct || ''))) continue

    // 1. Direct ImgBB URL first.
    out.push(String(direct))

    // 2. Some remote canvas hosts cannot resolve/fetch i.ibb.co directly.
    // Keep ImgBB as the actual storage, but pass it through a normalizing
    // HTTPS image proxy for the generator only. No Catbox is used.
    const noProtocol = String(direct).replace(/^https?:\/\//i, '')

    out.push(
      `https://images.weserv.nl/?url=${encodeURIComponent(noProtocol)}&output=jpg&q=92`
    )

    out.push(
      `https://wsrv.nl/?url=${encodeURIComponent(noProtocol)}&output=jpg&q=92`
    )
  }

  return out.filter((value, index, all) => all.indexOf(value) === index)
}

async function generateWantedFromImgBB(imgbb) {
  const candidates = sourceCandidates(imgbb)
  let lastError = null

  for (let index = 0; index < candidates.length; index++) {
    const candidate = candidates[index]
    const wantedUrl = buildResultUrl(candidate)

    try {
      const result = await retry(
        () => downloadWantedResult(wantedUrl),
        index === 0 ? 2 : 1,
        650
      )

      return {
        ...result,
        sourceCandidate: index + 1
      }
    } catch (error) {
      lastError = error
      console.warn(
        `[WANTED MEME SOURCE ${index + 1}/${candidates.length}]`,
        errText(error)
      )
    }
  }

  throw lastError || new Error('WANTED_ALL_SOURCE_FAILED')
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('rocket')} WANTED MEME</h1>
<p>${rich.emoji('sparkle')} Buat gambar <b>Wanted Meme</b> dari foto reply.</p>

<hr>

<table bordered striped>
<tr><th>${rich.emoji('code')} Command</th><td><code>${esc(prefix)}wantedmeme</code></td></tr>
<tr><th>${rich.emoji('tag')} Alias</th><td><code>${esc(prefix)}wanted</code></td></tr>
<tr><th>${rich.emoji('check')} Input</th><td><b>WAJIB REPLY FOTO</b></td></tr>
<tr><th>${rich.emoji('star')} Upload</th><td><b>IMGBB</b></td></tr>
<tr><th>${rich.emoji('module')} Mode</th><td><b>GUEST MODE</b></td></tr>
</table>

<details open>
<summary>${rich.emoji('info')} CONTOH</summary>
<p>Reply foto lalu kirim <code>${esc(prefix)}wantedmeme</code></p>
<p>Atau reply foto lalu kirim <code>${esc(prefix)}wanted</code></p>
</details>

<blockquote>${rich.emoji('check')} Foto reply akan diupload ke <b>IMGBB</b>, lalu diproses oleh API wanted, setelah itu hasilnya bisa diambil lewat tombol.</blockquote>

<footer>${rich.emoji('check')} WANTED MEME • Celine Veyra</footer>`.trim()
}

function resultHtml(rich) {
  return buildResultHtml({
    emoji: 'rocket',
    title: 'WANTED MEME',
    subtitle: `${rich.emoji('check')} Poster wanted berhasil dibuat — gambar &amp; info menyatu dalam satu pesan.`,
    rows: [
      ['module', 'Status', 'READY'],
      ['star', 'Uploader', 'IMGBB'],
      ['tag', 'Output', 'WANTED POSTER']
    ],
    note: `${rich.emoji('sparkle')} Tekan <b>AMBIL FOTO</b> untuk mengirim poster polos tanpa teks.`,
    footer: `${rich.emoji('check')} WANTED MEME • Celine Veyra`
  })
}

function errorHtml(rich, prefix = '.', error = '') {
  return `
<h1>${rich.emoji('cancel')} WANTED MEME</h1>
<p>${rich.emoji('time')} Gagal membuat gambar Wanted Meme.</p>
<table bordered striped>
<tr><th>${rich.emoji('code')} Format</th><td><code>${esc(prefix)}wantedmeme</code></td></tr>
<tr><th>${rich.emoji('tag')} Alias</th><td><code>${esc(prefix)}wanted</code></td></tr>
<tr><th>${rich.emoji('check')} Input</th><td><b>REPLY FOTO</b></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<blockquote>${rich.emoji('info')} Pastikan command dipakai sambil reply foto. Coba lagi beberapa saat lagi bila API sedang sibuk.</blockquote>
<footer>${rich.emoji('cancel')} WANTED MEME • FAILED</footer>`.trim()
}

export async function run(ctx) {
  const { client, self, msg, prefix, rich } = ctx

  const reply = await getReplyMessage(client, msg)
  if (!reply || !isImageMessage(reply)) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'WANTED MEME',
      description: 'Reply foto lalu jalankan command wantedmeme.'
    })
  }

  const pending = await sendPending(msg, client, '⏳ Membuat Wanted Meme…')

  try {
    validateImgBbKey()

    const mime = mimeOf(reply)
    const ext = extOfMime(mime)
    const imageBuffer = await downloadReplyImage(client, reply)

    const sourceUpload = await retry(
      () => uploadImgBB(imageBuffer, `wanted_source.${ext}`, mime),
      2
    )

    // Coba direct ImgBB dulu, lalu varian proxy-normalized (tanpa Catbox).
    const wantedResult = await generateWantedFromImgBB(sourceUpload)
    const resultExt = extOfMime(wantedResult.mimeType)
    const fileName = `wanted_${Date.now()}.${resultExt}`

    let resultUrl = ''
    try {
      const finalUpload = await retry(
        () => uploadImgBB(wantedResult.buffer, `wanted_result.${resultExt}`, wantedResult.mimeType),
        2
      )
      resultUrl = finalUpload.url
    } catch (e) {
      console.warn('[WANTED] upload hasil IMGBB gagal (pakai buffer lokal):', errText(e))
    }

    const callbackData = registerMediaAction({
      ownerId: self?.id,
      chatId: msg?.chat?.id,
      kind: 'photo',
      url: resultUrl || undefined,
      buffer: wantedResult.buffer,
      fileName,
      mimeType: wantedResult.mimeType,
      label: 'Wanted Meme',
      ttlMs: 30 * 60_000
    })

    const out = await sendRichPhoto(ctx, {
      buffer: wantedResult.buffer,
      mime: wantedResult.mimeType,
      fileName,
      html: resultHtml(rich),
      title: 'WANTED MEME',
      description: 'Poster wanted siap diambil.',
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
    console.error('[WANTED MEME ERROR]', error?.stack || error?.message || error)
    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'WANTED MEME • Gagal',
      description: 'Belum bisa membuat wanted meme sekarang.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['wantedmeme', 'wanted'], run, {
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    aliases: meta.aliases
  })
}
