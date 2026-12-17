export const meta = {
  title: 'EDIT FOTO',
  description: 'Reply foto + prompt untuk edit AI. Hasil dikirim 1 Rich Message berisi foto + caption.',
  usage: '{prefix}editfoto <prompt> reply foto',
  category: 'Image AI',
  emoji: 'premium',
  aliases: ['editimg', 'aiedit']
}

const MAX_INPUT_BYTES = Math.max(
  2 * 1024 * 1024,
  Number(process.env.EDITFOTO_MAX_INPUT_BYTES || 20 * 1024 * 1024)
)

const MAX_RESULT_BYTES = Math.max(
  2 * 1024 * 1024,
  Number(process.env.EDITFOTO_MAX_RESULT_BYTES || 25 * 1024 * 1024)
)

const API_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.EDITFOTO_API_TIMEOUT_MS || 120000)
)

const UPLOAD_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.EDITFOTO_UPLOAD_TIMEOUT_MS || 60000)
)

const EXTRA_API_BASES = String(
  process.env.EDITFOTO_API_BASES || ''
)
  .split(',')
  .map((x) => x.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const API_BASES = [
  ...EXTRA_API_BASES,
  'https://api-faa.my.id/faa',
  'https://www.api-faa.my.id/faa'
]

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function privateErr(error) {
  return String(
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
    .replace(/api-faa\.my\.id/gi, '[PRIVATE]')
    .replace(/files\.catbox\.moe/gi, '[PRIVATE]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 170)
}

class StageError extends Error {
  constructor(stage, message, details = []) {
    super(String(message || stage || 'UNKNOWN_ERROR'))
    this.name = 'StageError'
    this.stage = String(stage || 'UNKNOWN')
    this.details = Array.isArray(details) ? details : [String(details)]
  }
}

function isPhoto(message) {
  const type = String(message?.media?.type || '').toLowerCase()
  if (type === 'photo') return true

  const mime = String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    ''
  ).toLowerCase()

  return (
    (type === 'document' && mime.startsWith('image/')) ||
    type === 'sticker'
  )
}

function mediaFileName(message, fallback = 'image.jpg') {
  const mime = String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    ''
  ).toLowerCase()

  let ext = 'jpg'
  if (mime.includes('png')) ext = 'png'
  else if (mime.includes('webp')) ext = 'webp'
  else if (mime.includes('jpeg') || mime.includes('jpg')) ext = 'jpg'

  return `editfoto_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}` || fallback
}

function mediaMime(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    'image/jpeg'
  )
}

async function repliedMessage(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

async function downloadTelegramMedia(client, message) {
  try {
    if (!message?.media) throw new Error('PHOTO_NOT_FOUND')

    const bytes = await client.downloadAsBuffer(message.media)
    const buffer = Buffer.from(bytes)

    if (!buffer.length) throw new Error('PHOTO_EMPTY')
    if (buffer.length > MAX_INPUT_BYTES) throw new Error('PHOTO_TOO_LARGE')

    return buffer
  } catch (error) {
    throw new StageError('DOWNLOAD_TELEGRAM', privateErr(error))
  }
}

async function readResponseTextSafe(response, limit = 200) {
  try {
    return String(await response.text()).trim().slice(0, limit)
  } catch {
    return ''
  }
}

async function uploadCatbox(buffer, fileName, mime) {
  const form = new FormData()
  form.append('reqtype', 'fileupload')
  form.append('fileToUpload', new Blob([buffer], { type: mime }), fileName)

  const response = await fetch('https://catbox.moe/user/api.php', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4' }
  })

  if (!response.ok) throw new Error(`HTTP_${response.status}`)

  const url = String(await response.text()).trim()
  if (!/^https?:\/\//i.test(url)) throw new Error('INVALID_RESPONSE')
  return url
}

async function uploadTmpFiles(buffer, fileName, mime) {
  const form = new FormData()
  form.append('file', new Blob([buffer], { type: mime }), fileName)

  const response = await fetch('https://tmpfiles.org/api/v1/upload', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4' }
  })

  if (!response.ok) throw new Error(`HTTP_${response.status}`)

  const data = await response.json()
  let url = String(data?.data?.url || data?.url || '').trim()
  if (!url) throw new Error('URL_NOT_FOUND')

  url = url
    .replace(/^http:\/\//i, 'https://')
    .replace('https://tmpfiles.org/', 'https://tmpfiles.org/dl/')
    .replace('/dl/dl/', '/dl/')

  return url
}

async function uploadUguu(buffer, fileName, mime) {
  const form = new FormData()
  form.append('files[]', new Blob([buffer], { type: mime }), fileName)

  const response = await fetch('https://uguu.se/upload.php', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4' }
  })

  if (!response.ok) throw new Error(`HTTP_${response.status}`)

  const data = await response.json().catch(() => null)
  const url = String(data?.files?.[0]?.url || data?.url || '').trim()
  if (!/^https?:\/\//i.test(url)) throw new Error('URL_NOT_FOUND')
  return url
}

async function uploadTelegraph(buffer, fileName, mime) {
  const form = new FormData()
  form.append('file', new Blob([buffer], { type: mime }), fileName)

  const response = await fetch('https://telegra.ph/upload', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4' }
  })

  if (!response.ok) throw new Error(`HTTP_${response.status}`)

  const data = await response.json().catch(() => null)
  const src = String(data?.[0]?.src || '').trim()
  if (!src) throw new Error('URL_NOT_FOUND')

  return src.startsWith('http') ? src : `https://telegra.ph${src}`
}

async function uploadLitterbox(buffer, fileName, mime) {
  const form = new FormData()
  form.append('reqtype', 'fileupload')
  form.append('time', '1h')
  form.append('fileToUpload', new Blob([buffer], { type: mime }), fileName)

  const response = await fetch(
    'https://litterbox.catbox.moe/resources/internals/api.php',
    {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
      headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4' }
    }
  )

  if (!response.ok) throw new Error(`HTTP_${response.status}`)

  const url = String(await response.text()).trim()
  if (!/^https?:\/\//i.test(url)) throw new Error('INVALID_RESPONSE')
  return url
}

const UPLOADERS = [
  ['catbox', uploadCatbox],
  ['telegraph', uploadTelegraph],
  ['litterbox', uploadLitterbox],
  ['tmpfiles', uploadTmpFiles],
  ['uguu', uploadUguu]
]

async function uploadWithFallback(buffer, fileName, mime) {
  const errors = []

  for (const [name, fn] of UPLOADERS) {
    try {
      const url = await fn(buffer, fileName, mime)
      if (/^https?:\/\//i.test(url)) {
        return { provider: name, url, errors }
      }
      throw new Error('INVALID_URL')
    } catch (error) {
      errors.push(`${name}:${privateErr(error)}`)
    }
  }

  throw new StageError('UPLOAD_IMAGE', 'SEMUA_UPLOAD_PROVIDER_GAGAL', errors)
}

function findImageValue(value, depth = 0) {
  if (depth > 7 || value === null || value === undefined) return ''

  if (typeof value === 'string') {
    const text = value.trim()
    if (/^https?:\/\/\S+/i.test(text)) return text
    if (/^data:image\/[^;]+;base64,/i.test(text)) return text
    if (/^[A-Za-z0-9+/=]{500,}$/.test(text)) return `data:image/jpeg;base64,${text}`
    return ''
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findImageValue(item, depth + 1)
      if (found) return found
    }
    return ''
  }

  if (typeof value === 'object') {
    const preferred = [
      'result', 'results', 'url', 'urls', 'image', 'images',
      'imageUrl', 'image_url', 'output', 'outputUrl', 'output_url',
      'data', 'file', 'media', 'response'
    ]

    for (const key of preferred) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue
      const found = findImageValue(value[key], depth + 1)
      if (found) return found
    }

    for (const item of Object.values(value)) {
      const found = findImageValue(item, depth + 1)
      if (found) return found
    }
  }

  return ''
}

async function downloadHttpImage(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4',
      Accept: 'image/*,*/*'
    },
    redirect: 'follow'
  })

  if (!response.ok) throw new Error(`RESULT_HTTP_${response.status}`)

  const contentType = String(response.headers.get('content-type') || '').toLowerCase()
  if (contentType.includes('text/html')) throw new Error('RESULT_HTML')

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('RESULT_EMPTY')
  if (buffer.length > MAX_RESULT_BYTES) throw new Error('RESULT_TOO_LARGE')

  return buffer
}

function imageKind(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return ''

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg'
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png'

  const gif = buffer.subarray(0, 6).toString('ascii')
  if (gif === 'GIF87a' || gif === 'GIF89a') return 'gif'

  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) return 'webp'

  return ''
}

function ensureImageBuffer(buffer, label = 'RESULT') {
  const kind = imageKind(buffer)
  if (kind) return { buffer, kind }
  throw new Error(`${label}_NOT_IMAGE`)
}

async function responseToImageBuffer(response) {
  const contentType = String(response.headers.get('content-type') || '').toLowerCase()

  if (
    contentType.includes('application/json') ||
    contentType.includes('+json') ||
    contentType.includes('text/json')
  ) {
    const data = await response.json()
    const found = findImageValue(data)
    if (!found) throw new Error('JSON_NO_IMAGE')

    if (/^data:image\/[^;]+;base64,/i.test(found)) {
      const base64 = found.split(',', 2)[1] || ''
      const buffer = Buffer.from(base64, 'base64')
      if (!buffer.length) throw new Error('BASE64_EMPTY')
      return buffer
    }

    return downloadHttpImage(found)
  }

  const raw = Buffer.from(await response.arrayBuffer())
  if (!raw.length) throw new Error('EMPTY_RESPONSE')

  const asText = raw.length < 4096 ? raw.toString('utf8').trim() : ''
  if (/^https?:\/\/\S+$/i.test(asText)) return downloadHttpImage(asText)

  if (raw.length > MAX_RESULT_BYTES) throw new Error('RESULT_TOO_LARGE')
  return ensureImageBuffer(raw, 'API_RESULT').buffer
}

function editApiUrl(base, sourceUrl, prompt) {
  const url = new URL(`${base}/editfoto`)
  url.searchParams.set('url', sourceUrl)
  url.searchParams.set('prompt', prompt)
  return url.toString()
}

async function fetchEditProvider(sourceUrl, prompt) {
  const errors = []

  for (const base of [...new Set(API_BASES)]) {
    const url = editApiUrl(base, sourceUrl, prompt)

    try {
      const response = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
        headers: {
          'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4',
          Accept: 'image/*,application/json,text/plain,*/*'
        },
        redirect: 'follow'
      })

      if (!response.ok) {
        const body = await readResponseTextSafe(response, 120)
        throw new Error(`HTTP_${response.status}_${body}`)
      }

      const buffer = await responseToImageBuffer(response)
      return { buffer, provider: base }
    } catch (error) {
      errors.push(`${base}:${privateErr(error)}`)
    }
  }

  throw new StageError('SOURCE_API', 'EDITFOTO_PROVIDER_GAGAL', errors)
}

async function processProviderChain(sourceBuffer, message, prompt) {
  const fileName = mediaFileName(message)
  const mime = mediaMime(message)
  const errors = []

  // Sama seperti toimagev1 yang work:
  // uploader -> GET API menggunakan URL source -> jika gagal lanjut uploader berikutnya.
  for (const [uploadName, uploadFn] of UPLOADERS) {
    let sourceUrl = ''

    try {
      sourceUrl = await uploadFn(sourceBuffer, fileName, mime)
    } catch (error) {
      errors.push(`UPLOAD_${uploadName}:${privateErr(error)}`)
      continue
    }

    try {
      const result = await fetchEditProvider(sourceUrl, prompt)
      return {
        ...result,
        uploadProvider: uploadName
      }
    } catch (error) {
      errors.push(`API_${uploadName}:${error?.stage || 'SOURCE_API'}:${privateErr(error)}`)
    }
  }

  throw new StageError('ALL_PROVIDERS', 'SEMUA_SOURCE_URL_DAN_PROVIDER_GAGAL', errors)
}

function resultExtension(buffer) {
  const kind = imageKind(buffer)
  if (kind === 'png') return { ext: 'png', mime: 'image/png' }
  if (kind === 'webp') return { ext: 'webp', mime: 'image/webp' }
  if (kind === 'gif') return { ext: 'gif', mime: 'image/gif' }
  return { ext: 'jpg', mime: 'image/jpeg' }
}

async function publishResultImage(buffer) {
  const info = resultExtension(buffer)
  return uploadWithFallback(
    buffer,
    `editfoto_result_${Date.now()}.${info.ext}`,
    info.mime
  )
}

function helpHtml(rich, prefix) {
  return `
<h2>${rich.emoji('premium')} EDIT FOTO</h2>
<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Cara Pakai</th>
  <td>Reply foto lalu ketik <code>${esc(prefix)}editfoto &lt;prompt&gt;</code></td>
</tr>
<tr>
  <th>${rich.emoji('sparkle')} Contoh</th>
  <td><code>${esc(prefix)}editfoto matanya merem</code></td>
</tr>
</table>
<blockquote>${rich.emoji('info')} Foto akan diupload otomatis lalu diedit sesuai prompt.</blockquote>`
}

function successHtml(rich, prompt, resultUrl) {
  return `
<figure>
<img src="${esc(resultUrl)}"/>
<figcaption>${rich.emoji('premium')} <b>EDIT FOTO</b> • ${rich.emoji('sparkle')} <b>SUCCESS</b></figcaption>
</figure>

<table bordered striped>
<tr>
  <th>${rich.emoji('sparkle')} Prompt</th>
  <td>${esc(prompt)}</td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>BERHASIL</b></td>
</tr>
</table>`
}

function errorHtml(rich, prefix, error) {
  return `
<h2>${rich.emoji('cancel')} EDIT FOTO GAGAL</h2>
<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}editfoto &lt;prompt&gt;</code></td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(privateErr(error))}</code></td>
</tr>
</table>
<blockquote>${rich.emoji('time')} Coba ulangi beberapa saat lagi atau gunakan foto lain.</blockquote>`
}

export async function run({
  client,
  msg,
  rawArgs,
  prefix,
  rich
}) {
  const prompt = String(rawArgs || '').trim()
  const replied = await repliedMessage(client, msg)

  if (!replied || !isPhoto(replied) || !prompt) {
    return rich.reply(helpHtml(rich, prefix), {
      title: 'Edit Foto • Format',
      description: `Reply foto lalu ${prefix}editfoto <prompt>`
    })
  }

  try {
    const sourceBuffer = await downloadTelegramMedia(client, replied)
    const result = await processProviderChain(sourceBuffer, replied, prompt)
    const published = await publishResultImage(result.buffer)

    // CUMA 1 notifikasi final: foto + caption Rich jadi satu.
    // rich.reply akan memakai jalur Guest Rich dari core userbot.
    return rich.reply(successHtml(rich, prompt, published.url), {
      title: 'Edit Foto',
      description: 'AI image result',
      thumbnailUrl: published.url
    })
  } catch (error) {
    console.error('[EDITFOTO ERROR]', privateErr(error))

    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'Edit Foto Gagal',
      description: 'Edit foto gagal'
    })
  }
}

export default function register({ registry }) {
  registry.register(
    ['editfoto', 'editimg', 'aiedit'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
