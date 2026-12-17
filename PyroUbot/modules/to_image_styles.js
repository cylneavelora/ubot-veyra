import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'TO Image Styles',
  description: 'Image-style commands dengan alur source lama: reply foto -> public source URL -> api-faa -> hasil foto, plus multi-host retry dan Full Rich.',
  usage: '{prefix}tobotak reply foto • {prefix}toanime reply foto • {prefix}todiag reply foto',
  category: 'Image AI',
  emoji: 'premium'
}

const MAX_INPUT_BYTES = Math.max(
  2 * 1024 * 1024,
  Number(process.env.TO_STYLE_MAX_INPUT_BYTES || 20 * 1024 * 1024)
)

const MAX_RESULT_BYTES = Math.max(
  2 * 1024 * 1024,
  Number(process.env.TO_STYLE_MAX_RESULT_BYTES || 25 * 1024 * 1024)
)

const API_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.TO_STYLE_API_TIMEOUT_MS || 90000)
)

const UPLOAD_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.TO_STYLE_UPLOAD_TIMEOUT_MS || 60000)
)

const USMANTAP_API_KEY = String(
  process.env.USMANTAP_API_KEY ||
  process.env.TO_STYLE_USMANTAP_API_KEY ||
  ''
).trim()

const CUSTOM_API_TEMPLATE = String(
  process.env.TO_STYLE_API_TEMPLATE || ''
).trim()

const EXTRA_API_BASES = String(
  process.env.TO_STYLE_API_BASES || ''
)
  .split(',')
  .map((x) => x.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const LEGACY_API_BASES = [
  ...EXTRA_API_BASES,
  'https://api-faa.my.id/faa',
  'https://www.api-faa.my.id/faa'
]

const RUNTIME_KEY = Symbol.for('raraa.to.image.styles.runtime.v45')
const runtime = globalThis[RUNTIME_KEY] ||= {
  togetherPending: new Map(),
  lastDiagnostic: new Map()
}

const STYLES = Object.freeze({
  toreal: {
    endpoint: 'toreal',
    title: 'REALISTIC',
    description: 'Mengubah foto menjadi gaya realistik.',
    icon: 'sparkle',
    prompt: 'Make this image look photorealistic and natural while preserving the same person, pose, composition, identity, clothing, and background structure.'
  },
  tomonyet: {
    endpoint: 'tomonyet',
    title: 'MONKEY STYLE',
    description: 'Mengubah wajah ke gaya monyet kartun.',
    icon: 'premium',
    prompt: 'Turn the face into a playful monkey-inspired cartoon character while keeping the composition, pose, clothing, and background recognizable. Keep it clearly fictional and humorous.'
  },
  tobabi: {
    endpoint: 'tobabi',
    title: 'PIG CARTOON STYLE',
    description: 'Mengubah wajah ke gaya babi kartun.',
    icon: 'premium',
    prompt: 'Turn the face into a playful pig-inspired cartoon character while keeping the composition, pose, clothing, and background recognizable. Keep it clearly fictional and humorous.'
  },
  todpr: {
    endpoint: 'todpr',
    title: 'DPR STYLE',
    description: 'Mengubah foto ke gaya formal DPR.',
    icon: 'shield',
    prompt: 'Create a formal Indonesian parliamentary portrait look: formal suit, professional official portrait atmosphere, polished lighting. Preserve the same person and facial identity.'
  },
  toanime: {
    endpoint: 'toanime',
    title: 'ANIME STYLE',
    description: 'Mengubah foto menjadi versi anime.',
    icon: 'star',
    prompt: 'Transform the image into a polished modern anime illustration while preserving the same person, pose, composition, clothing, and recognizable identity.'
  },
  topiramida: {
    endpoint: 'topiramida',
    title: 'PYRAMID STYLE',
    description: 'Mengubah foto ke suasana piramida.',
    icon: 'folder',
    prompt: 'Place the same person naturally in front of the Egyptian pyramids with realistic lighting and travel-photo composition. Preserve facial identity and clothing.'
  },
  topolaroid: {
    endpoint: 'topolaroid',
    title: 'POLAROID STYLE',
    description: 'Mengubah foto menjadi gaya polaroid.',
    icon: 'premium',
    prompt: 'Turn this into an authentic instant Polaroid-style photograph with white frame, soft film grain, gentle vintage tone, and preserved person identity.'
  },
  tojapanese: {
    endpoint: 'tojapanese',
    title: 'JAPANESE POSTER',
    description: 'Mengubah foto menjadi poster Jepang.',
    icon: 'star',
    prompt: 'Turn this image into a stylish Japanese poster aesthetic with tasteful typography-free composition, cinematic lighting, and preserved facial identity.'
  },
  tomekah: {
    endpoint: 'tomekah',
    title: 'MEKAH STYLE',
    description: 'Mengubah foto menjadi suasana Mekah.',
    icon: 'premium',
    prompt: 'Place the same person respectfully in a realistic Mecca pilgrimage travel-photo setting near the Grand Mosque, with natural lighting and preserved identity and clothing.'
  },
  toemotebatu: {
    endpoint: 'tomoai',
    title: 'EMOTE BATU',
    description: 'Mengubah foto ke gaya bersama emote batu.',
    icon: 'sparkle',
    prompt: 'Create a playful meme-style image where the same person poses beside a large expressive stone-face meme character. Preserve the person identity and composition.'
  },
  tohitam: {
    endpoint: 'tohitam',
    title: 'HITAM PUTIH',
    description: 'Mengubah foto menjadi hitam putih.',
    icon: 'database',
    local: 'grayscale',
    prompt: 'Convert this image to clean high-quality monochrome black and white while preserving all content and details.'
  },
  tobotak: {
    endpoint: 'tobotak',
    title: 'BOTAK STYLE',
    description: 'Mengubah rambut menjadi botak secara natural.',
    icon: 'premium',
    prompt: 'Make the person naturally bald by removing scalp hair only. Preserve the same face, identity, skin tone, pose, clothing, background, eyebrows, and facial hair.'
  },
  tohijab: {
    endpoint: 'tohijab',
    title: 'HIJAB STYLE',
    description: 'Menambahkan hijab secara natural.',
    icon: 'premium',
    prompt: 'Add a modest elegant hijab naturally around the head and neck while preserving the same face, identity, pose, clothing style, and background.'
  },
  tofigura: {
    endpoint: 'tofigura',
    title: 'FIGURE 1/7',
    description: 'Mengubah foto menjadi figur skala 1/7.',
    icon: 'folder',
    prompt: 'Transform the subject into a highly detailed 1/7 scale collectible figure displayed professionally, while preserving recognizable identity, outfit, colors, and pose.'
  }
})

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

  return type === 'document' && mime.startsWith('image/')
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

  return `to_style_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}` || fallback
}

function mediaMime(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    'image/jpeg'
  )
}

async function richInfo(rich, {
  title,
  icon = 'info',
  rows = [],
  quote = '',
  description = ''
}) {
  const body = rows.map(([rowIcon, label, value]) => `
<tr>
<th>${rich.emoji(rowIcon || 'dot')} ${esc(label)}</th>
<td>${value}</td>
</tr>`).join('')

  return rich.reply(`
<h2>${rich.emoji(icon)} ${esc(title)}</h2>
${body ? `<table bordered striped>${body}</table>` : ''}
${quote ? `<blockquote>${rich.emoji('sparkle')} ${quote}</blockquote>` : ''}`, {
    title,
    description: description || title
  })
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
    if (buffer.length > MAX_INPUT_BYTES) {
      throw new Error(`PHOTO_TOO_LARGE_${buffer.length}`)
    }

    return buffer
  } catch (error) {
    throw new StageError('DOWNLOAD_TELEGRAM', errText(error))
  }
}

async function readResponseTextSafe(response, limit = 400) {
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

  if (!response.ok) {
    throw new Error(`HTTP_${response.status}_${await readResponseTextSafe(response, 120)}`)
  }

  const url = String(await response.text()).trim()
  if (!/^https?:\/\//i.test(url)) {
    throw new Error(`INVALID_RESPONSE_${url.slice(0, 100)}`)
  }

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

  if (!response.ok) {
    throw new Error(`HTTP_${response.status}_${await readResponseTextSafe(response, 120)}`)
  }

  const data = await response.json()
  let url = String(data?.data?.url || data?.url || '').trim()
  if (!url) throw new Error('URL_NOT_FOUND')

  // tmpfiles landing URLs must use /dl/ for direct file access.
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

  if (!response.ok) {
    throw new Error(`HTTP_${response.status}_${await readResponseTextSafe(response, 120)}`)
  }

  const data = await response.json().catch(() => null)
  const url = String(
    data?.files?.[0]?.url ||
    data?.url ||
    ''
  ).trim()

  if (!/^https?:\/\//i.test(url)) {
    throw new Error('URL_NOT_FOUND')
  }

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

  if (!response.ok) {
    throw new Error(
      `HTTP_${response.status}_${await readResponseTextSafe(response, 120)}`
    )
  }

  const data = await response.json().catch(() => null)
  const src = String(data?.[0]?.src || '').trim()

  if (!src) {
    throw new Error('URL_NOT_FOUND')
  }

  return src.startsWith('http')
    ? src
    : `https://telegra.ph${src}`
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

  if (!response.ok) {
    throw new Error(
      `HTTP_${response.status}_${await readResponseTextSafe(response, 120)}`
    )
  }

  const url = String(await response.text()).trim()

  if (!/^https?:\/\//i.test(url)) {
    throw new Error(`INVALID_RESPONSE_${url.slice(0, 100)}`)
  }

  return url
}

const UPLOADERS = [
  // Catbox diprioritaskan karena source bot lama juga memakai Catbox
  // di beberapa fitur media. Jika URL Catbox ditolak provider, pipeline
  // otomatis mencoba host berikutnya.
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
      errors.push(`${name}:${errText(error)}`)
    }
  }

  throw new StageError(
    'UPLOAD_IMAGE',
    'SEMUA_UPLOAD_PROVIDER_GAGAL',
    errors
  )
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
      'Accept': 'image/*,*/*'
    },
    redirect: 'follow'
  })

  if (!response.ok) {
    throw new Error(`RESULT_HTTP_${response.status}`)
  }

  const contentType = String(response.headers.get('content-type') || '').toLowerCase()
  if (contentType.includes('text/html')) {
    const body = await readResponseTextSafe(response, 200)
    throw new Error(`RESULT_HTML_${body.replace(/\s+/g, '_').slice(0, 120)}`)
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('RESULT_EMPTY')
  if (buffer.length > MAX_RESULT_BYTES) {
    throw new Error(`RESULT_TOO_LARGE_${buffer.length}`)
  }

  return buffer
}

function imageKind(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return ''

  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg'
  }

  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png'
  }

  // GIF
  const gif = buffer.subarray(0, 6).toString('ascii')
  if (gif === 'GIF87a' || gif === 'GIF89a') return 'gif'

  // WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp'
  }

  return ''
}

function ensureImageBuffer(buffer, label = 'RESULT') {
  const kind = imageKind(buffer)
  if (kind) return { buffer, kind }

  const preview = Buffer.isBuffer(buffer)
    ? buffer.subarray(0, 300).toString('utf8').replace(/\s+/g, ' ').trim()
    : ''

  throw new Error(
    `${label}_NOT_IMAGE_${preview.slice(0, 160) || 'UNKNOWN_BINARY'}`
  )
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

    if (!found) {
      throw new Error(`JSON_NO_IMAGE_${JSON.stringify(data).slice(0, 180)}`)
    }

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

  // Some APIs return a plain result URL as text/plain.
  const asText = raw.length < 4096 ? raw.toString('utf8').trim() : ''
  if (/^https?:\/\/\S+$/i.test(asText)) {
    return downloadHttpImage(asText)
  }

  if (raw.length > MAX_RESULT_BYTES) {
    throw new Error(`RESULT_TOO_LARGE_${raw.length}`)
  }

  return ensureImageBuffer(raw, 'API_RESULT').buffer
}

function legacyUrl(base, endpoint, sourceUrl) {
  return `${base}/${endpoint}?url=${encodeURIComponent(sourceUrl)}`
}

function customTemplateUrl(template, endpoint, sourceUrl) {
  return template
    .replaceAll('{endpoint}', encodeURIComponent(endpoint))
    .replaceAll('{url}', encodeURIComponent(sourceUrl))
}

async function fetchLegacyProvider(spec, sourceUrl) {
  const errors = []
  const urls = []

  if (CUSTOM_API_TEMPLATE) {
    urls.push([
      'custom-template',
      customTemplateUrl(CUSTOM_API_TEMPLATE, spec.endpoint, sourceUrl)
    ])
  }

  for (const base of [...new Set(LEGACY_API_BASES)]) {
    urls.push([base, legacyUrl(base, spec.endpoint, sourceUrl)])
  }

  for (const [name, url] of urls) {
    try {
      const response = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
        headers: {
          'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4',
          'Accept': 'image/*,application/json,text/plain,*/*'
        },
        redirect: 'follow'
      })

      if (!response.ok) {
        const body = await readResponseTextSafe(response, 180)
        throw new Error(`HTTP_${response.status}_${body}`)
      }

      const buffer = await responseToImageBuffer(response)
      return {
        buffer,
        provider: name,
        mode: 'legacy-url'
      }
    } catch (error) {
      errors.push(`${name}:${errText(error)}`)
    }
  }

  throw new StageError(
    'SOURCE_API',
    'LEGACY_PROVIDER_GAGAL',
    errors
  )
}

async function fetchUsmantapProvider(spec, sourceBuffer, fileName, mime) {
  if (!USMANTAP_API_KEY) {
    throw new StageError('AI_FALLBACK', 'USMANTAP_API_KEY_BELUM_DISET')
  }

  const form = new FormData()
  form.append('image', new Blob([sourceBuffer], { type: mime }), fileName)
  form.append('prompt', spec.prompt)

  const response = await fetch('https://usmantap.com/api/ai-image-editing', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(Math.max(API_TIMEOUT_MS, 120000)),
    headers: {
      'X-Api-Key': USMANTAP_API_KEY,
      'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4',
      'Accept': 'application/json,image/*,*/*'
    }
  })

  if (!response.ok) {
    const body = await readResponseTextSafe(response, 220)
    throw new StageError(
      'AI_FALLBACK',
      `USMANTAP_HTTP_${response.status}_${body}`
    )
  }

  try {
    return {
      buffer: await responseToImageBuffer(response),
      provider: 'usmantap-ai',
      mode: 'ai-edit'
    }
  } catch (error) {
    throw new StageError('AI_FALLBACK', errText(error))
  }
}

async function processProviderChain(spec, sourceBuffer, message) {
  const fileName = mediaFileName(message)
  const mime = mediaMime(message)
  const errors = []

  // PENTING V44:
  // Jangan berhenti pada uploader pertama yang sukses.
  // Source lama cuma butuh URL publik yang bisa di-fetch api-faa.
  // Karena tiap image host bisa diterima/ditolak berbeda oleh provider,
  // kita coba pasangan UPLOADER -> API satu per satu.
  for (const [uploadName, uploadFn] of UPLOADERS) {
    let sourceUrl = ''

    try {
      sourceUrl = await uploadFn(
        sourceBuffer,
        fileName,
        mime
      )
    } catch (error) {
      errors.push(`UPLOAD_${uploadName}:${errText(error)}`)
      continue
    }

    try {
      const legacy = await fetchLegacyProvider(
        spec,
        sourceUrl
      )

      return {
        ...legacy,
        uploadProvider: uploadName,
        uploadUrl: sourceUrl
      }
    } catch (error) {
      errors.push(
        `API_${uploadName}:${error?.stage || 'SOURCE_API'}:${errText(error)}`,
        ...(error?.details || []).map((item) =>
          `${uploadName}:${String(item).slice(0, 260)}`
        )
      )
    }
  }

  // Optional generic AI fallback stays available, but ONLY after the exact
  // legacy source flow above has tried every public image host.
  if (USMANTAP_API_KEY && spec.prompt) {
    try {
      const ai = await fetchUsmantapProvider(
        spec,
        sourceBuffer,
        fileName,
        mime
      )

      return {
        ...ai,
        uploadProvider: 'direct-multipart',
        uploadUrl: ''
      }
    } catch (error) {
      errors.push(
        `AI:${error?.stage || 'AI_FALLBACK'}:${errText(error)}`,
        ...(error?.details || [])
      )
    }
  }

  throw new StageError(
    'ALL_PROVIDERS',
    'SEMUA_SOURCE_URL_DAN_PROVIDER_GAGAL',
    errors
  )
}

async function sendResultPhoto(client, msg, buffer) {
  const errors = []

  try {
    return await client.replyMedia(
      msg,
      InputMedia.photo(buffer)
    )
  } catch (error) {
    errors.push(`replyMedia:${errText(error)}`)
  }

  try {
    return await client.sendMedia(
      msg.chat.id,
      InputMedia.photo(buffer),
      { replyTo: msg.id }
    )
  } catch (error) {
    errors.push(`sendMedia:${errText(error)}`)
  }

  throw new StageError(
    'SEND_TELEGRAM',
    'PHOTO_RESULT_SEND_FAILED',
    errors
  )
}

function diagnosticRows(rich, error) {
  const details = Array.isArray(error?.details)
    ? error.details.slice(0, 8)
    : []

  return [
    ['warning', 'Stage', `<code>${esc(error?.stage || 'UNKNOWN')}</code>`],
    ['code', 'Error', `<code>${esc(errText(error))}</code>`],
    ...details.map((item, index) => [
      index % 2 ? 'dot' : 'info',
      `Detail ${index + 1}`,
      `<code>${esc(String(item).slice(0, 260))}</code>`
    ])
  ]
}

async function processOnePhoto(ctx, spec) {
  const { client, msg, self, prefix, rich } = ctx
  const replied = await repliedMessage(client, msg)

  if (!replied || !isPhoto(replied)) {
    return richInfo(rich, {
      title: `${spec.title} • FORMAT`,
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(prefix)}${esc(ctx.command)}</code>`],
        ['folder', 'Source', '<b>Reply satu foto atau image document.</b>'],
        ['premium', 'Output', '<b>FOTO HASIL DARI USERBOT</b>']
      ],
      quote: 'Reply foto yang ingin diproses lalu jalankan command.'
    })
  }

  await richInfo(rich, {
    title: `${spec.title} • PROCESSING`,
    icon: 'refresh',
    rows: [
      ['premium', 'Userbot', self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`],
      ['folder', 'Input', '<b>PHOTO</b>'],
      ['status', 'Status', '<b>PROSES MENGUBAH FOTO...</b>'],
      ['check', 'Info', '<b>MOHON TUNGGU SEBENTAR</b>']
    ],
    quote: 'Foto sedang diproses. Detail alur internal dan source API disembunyikan untuk tampilan yang lebih rapi.'
  })

  try {
    const sourceBuffer = await downloadTelegramMedia(client, replied)
    const result = await processProviderChain(spec, sourceBuffer, replied)

    await sendResultPhoto(client, msg, result.buffer)

    runtime.lastDiagnostic.set(String(self.id), {
      at: new Date().toISOString(),
      command: ctx.command,
      ok: true,
      provider: result.provider,
      uploadProvider: result.uploadProvider,
      mode: result.mode
    })

    return richInfo(rich, {
      title: `${spec.title} • SELESAI`,
      icon: 'success',
      rows: [
        ['premium', 'Userbot', self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`],
        ['code', 'Command', `<code>${esc(prefix)}${esc(ctx.command)}</code>`],
        ['check', 'Result', '<b>PHOTO TERKIRIM</b>'],
        ['status', 'Status', '<b>DONE</b>']
      ],
      quote: 'Hasil foto berhasil dikirim oleh akun userbot ke chat yang sama.'
    })
  } catch (error) {
    runtime.lastDiagnostic.set(String(self.id), {
      at: new Date().toISOString(),
      command: ctx.command,
      ok: false,
      stage: error?.stage || 'UNKNOWN',
      error: errText(error),
      details: error?.details || []
    })

    return richInfo(rich, {
      title: `${spec.title} • GAGAL`,
      icon: 'cancel',
      rows: [
        ['code', 'Command', `<code>${esc(prefix)}${esc(ctx.command)}</code>`],
        ...diagnosticRows(rich, error)
      ],
      quote: 'Proses belum berhasil. Coba ulangi dengan foto lain atau kirim ulang foto yang lebih jelas.'
    })
  }
}

async function getPhotoGroup(client, replied) {
  if (!replied) return []

  try {
    const group = await client.getMessageGroup(replied)
    if (Array.isArray(group) && group.length) {
      return group.filter(isPhoto)
    }
  } catch {}

  return isPhoto(replied) ? [replied] : []
}

async function processTogether(ctx) {
  const { client, msg, self, prefix, rich } = ctx
  const key = String(self.id)
  const replied = await repliedMessage(client, msg)

  if (!replied || !isPhoto(replied)) {
    return richInfo(rich, {
      title: 'TOBERSAMAV2 • FORMAT',
      icon: 'warning',
      rows: [
        ['code', 'Cara 1', `<code>${esc(prefix)}tobersamav2</code> reply salah satu foto album 2 foto`],
        ['code', 'Cara 2', `<code>${esc(prefix)}tobersamav2</code> reply foto pertama, lalu ulangi pada foto kedua`],
        ['premium', 'Output', '<b>1 FOTO GABUNGAN</b>']
      ]
    })
  }

  let photos = await getPhotoGroup(client, replied)

  if (photos.length >= 2) {
    photos = photos.slice(0, 2)
    runtime.togetherPending.delete(key)
  } else {
    const pending = runtime.togetherPending.get(key)

    if (
      !pending ||
      Number(pending.chatId) !== Number(msg.chat.id) ||
      Number(pending.messageId) === Number(replied.id)
    ) {
      runtime.togetherPending.set(key, {
        chatId: Number(msg.chat.id),
        messageId: Number(replied.id),
        createdAt: Date.now()
      })

      return richInfo(rich, {
        title: 'TOBERSAMAV2 • FOTO 1 TERSIMPAN',
        icon: 'success',
        rows: [
          ['check', 'Foto Pertama', '<b>TERSIMPAN</b>'],
          ['code', 'Berikutnya', `<code>${esc(prefix)}tobersamav2</code> reply foto kedua`]
        ]
      })
    }

    let first = null
    try {
      const rows = await client.getMessages(pending.chatId, pending.messageId)
      first = Array.isArray(rows) ? rows[0] : rows
    } catch {}

    if (!first || !isPhoto(first)) {
      runtime.togetherPending.delete(key)
      return richInfo(rich, {
        title: 'TOBERSAMAV2 • FOTO 1 HILANG',
        icon: 'cancel',
        rows: [['warning', 'Status', '<b>SOURCE FOTO PERTAMA TIDAK TERSEDIA</b>']]
      })
    }

    photos = [first, replied]
    runtime.togetherPending.delete(key)
  }

  try {
    const buffers = await Promise.all(
      photos.map((photo) => downloadTelegramMedia(client, photo))
    )

    const uploaded = []
    for (let index = 0; index < buffers.length; index++) {
      uploaded.push(await uploadWithFallback(
        buffers[index],
        `tobersama_${index + 1}_${Date.now()}.jpg`,
        'image/jpeg'
      ))
    }

    const errors = []
    let resultBuffer = null
    let provider = ''

    for (const base of [...new Set(LEGACY_API_BASES)]) {
      const apiUrl = `${base}/tobersamav2?url1=${encodeURIComponent(uploaded[0].url)}&url2=${encodeURIComponent(uploaded[1].url)}`
      try {
        const response = await fetch(apiUrl, {
          signal: AbortSignal.timeout(API_TIMEOUT_MS),
          headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.4' }
        })
        if (!response.ok) throw new Error(`HTTP_${response.status}`)
        resultBuffer = await responseToImageBuffer(response)
        provider = base
        break
      } catch (error) {
        errors.push(`${base}:${errText(error)}`)
      }
    }

    if (!resultBuffer) {
      throw new StageError('SOURCE_API', 'TOBERSAMAV2_PROVIDER_GAGAL', errors)
    }

    await sendResultPhoto(client, msg, resultBuffer)

    return richInfo(rich, {
      title: 'TOBERSAMAV2 • SELESAI',
      icon: 'success',
      rows: [
        ['database', 'Input', '<b>2 FOTO</b>'],
        ['check', 'Result', '<b>FOTO GABUNGAN TERKIRIM</b>'],
        ['database', 'Provider', `<code>${esc(provider)}</code>`]
      ]
    })
  } catch (error) {
    return richInfo(rich, {
      title: 'TOBERSAMAV2 • GAGAL',
      icon: 'cancel',
      rows: diagnosticRows(rich, error)
    })
  }
}

async function toDiag(ctx) {
  const { client, msg, self, rich } = ctx
  const replied = await repliedMessage(client, msg)

  const previous = runtime.lastDiagnostic.get(String(self.id))

  if (!replied || !isPhoto(replied)) {
    return richInfo(rich, {
      title: 'TO IMAGE DIAGNOSTIC',
      icon: 'database',
      rows: [
        ['info', 'AI Fallback', `<b>${USMANTAP_API_KEY ? 'READY' : 'OFF'}</b>`],
        ['database', 'API Base', `<b>${LEGACY_API_BASES.length}</b> configured`],
        ['upload', 'Uploader', `<b>${UPLOADERS.length}</b> provider publik`],
        ...(previous ? [
          ['status', 'Last Status', `<b>${previous.ok ? 'SUCCESS' : 'FAILED'}</b>`],
          ['code', 'Last Command', `<code>${esc(previous.command || '-')}</code>`],
          ['warning', 'Last Stage', `<code>${esc(previous.stage || previous.provider || '-')}</code>`]
        ] : [])
      ],
      quote: 'Untuk test jaringan nyata, reply satu foto lalu jalankan command ini lagi.'
    })
  }

  const rows = []

  try {
    const buffer = await downloadTelegramMedia(client, replied)
    rows.push(['check', 'Telegram Download', `<b>OK</b> • <code>${buffer.length} bytes</code>`])

    for (const [name, fn] of UPLOADERS) {
      try {
        const url = await fn(buffer, `diag_${Date.now()}.jpg`, 'image/jpeg')
        rows.push(['success', `Upload ${name}`, `<b>OK</b><br><code>${esc(url.slice(0, 90))}</code>`])
      } catch (error) {
        rows.push(['cancel', `Upload ${name}`, `<code>${esc(errText(error)).slice(0, 180)}</code>`])
      }
    }
  } catch (error) {
    rows.push(['cancel', 'Telegram Download', `<code>${esc(errText(error))}</code>`])
  }

  rows.push(['info', 'AI Fallback Key', `<b>${USMANTAP_API_KEY ? 'READY' : 'BELUM DISET'}</b>`])

  return richInfo(rich, {
    title: 'TO IMAGE DIAGNOSTIC',
    icon: 'database',
    rows,
    quote: 'Diagnostic ini tidak mengubah foto. Hasilnya menunjukkan stage mana yang gagal di panel.'
  })
}

export default function register({ registry }) {
  for (const [command, spec] of Object.entries(STYLES)) {
    const names = command === 'todpr'
      ? ['todpr', 'todpt']
      : command

    registry.register(names, (ctx) => processOnePhoto(ctx, spec), {
      description: spec.description,
      usage: `{prefix}${command} reply foto`,
      emoji: spec.icon
    })
  }

  registry.register('tobersamav2', processTogether, {
    description: 'Menggabungkan dua foto menjadi satu hasil.',
    usage: '{prefix}tobersamav2 reply album 2 foto atau dua tahap',
    emoji: 'premium'
  })

  registry.register(['todiag', 'tofix', 'totest'], toDiag, {
    description: 'Diagnostic upload/provider untuk fitur TO image.',
    usage: '{prefix}todiag reply foto',
    emoji: 'database'
  })
}
