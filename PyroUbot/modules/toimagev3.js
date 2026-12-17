export const meta = {
  title: 'TO Image Styles V3',
  description: 'Image-style commands dengan alur uploader lama yang sudah work, Full Rich + premium emoji.',
  usage: '{prefix}<command> reply foto',
  category: 'Image AI',
  emoji: 'premium'
}

const STYLES = Object.freeze([
  {
    "name": "tostreetwear",
    "endpoint": "tostreetwear",
    "endpoints": [
      "tostreetwear"
    ],
    "title": "STREETWEAR STYLE",
    "desc": "Mengubah gambar menjadi streetwear.",
    "icon": "premium",
    "prompt": "Transform the outfit and styling into modern streetwear while preserving the same person, facial identity, pose, and background.",
    "aliases": []
  },
  {
    "name": "totato",
    "endpoint": "totato",
    "endpoints": [
      "totato"
    ],
    "title": "TATTOO STYLE",
    "desc": "Menambahkan tato pada area kulit yang terlihat.",
    "icon": "premium",
    "aliases": [
      "totato"
    ],
    "prompt": "Add realistic artistic tattoos to visible adult skin areas while preserving identity, pose, clothing, and background."
  },
  {
    "name": "totrain",
    "endpoint": "totrain",
    "endpoints": [
      "totrain"
    ],
    "title": "TRAIN STYLE",
    "desc": "Mengubah gambar menjadi berfoto di sebelah kereta.",
    "icon": "folder",
    "prompt": "Place the same person naturally beside a train in a realistic travel-photo scene while preserving facial identity, pose, and clothing.",
    "aliases": []
  },
  {
    "name": "totua",
    "endpoint": "totua",
    "endpoints": [
      "totua"
    ],
    "title": "OLDER STYLE",
    "desc": "Mengubah penampilan menjadi versi lebih tua yang realistis.",
    "icon": "premium",
    "prompt": "Age the person naturally and realistically with subtle wrinkles and mature features while preserving identity, pose, clothing, and background.",
    "aliases": []
  },
  {
    "name": "toturky",
    "endpoint": "toturky",
    "endpoints": [
      "toturky"
    ],
    "title": "TURKY STYLE",
    "desc": "Mengubah gambar menjadi kamu di Turky.",
    "icon": "folder",
    "prompt": "Place the same person naturally in a realistic Turkey travel-photo scene while preserving facial identity, pose, and clothing.",
    "aliases": []
  },
  {
    "name": "tounderground",
    "endpoint": "tounderground",
    "endpoints": [
      "tounderground"
    ],
    "title": "UNDERGROUND STYLE",
    "desc": "Mengubah gambar menjadi gaya underground.",
    "icon": "premium",
    "prompt": "Transform the scene into an underground urban aesthetic with cinematic lighting while preserving the same person and identity.",
    "aliases": []
  },
  {
    "name": "toviking",
    "endpoint": "toviking",
    "endpoints": [
      "toviking"
    ],
    "title": "VIKING STYLE",
    "desc": "Mengubah gambar menjadi karakter Viking.",
    "icon": "premium",
    "prompt": "Transform the subject into a fictional Viking-inspired character with period-style clothing while preserving recognizable facial identity and pose.",
    "aliases": []
  },
  {
    "name": "tovintage",
    "endpoint": "tovintage",
    "endpoints": [
      "tovintage"
    ],
    "title": "VINTAGE STYLE",
    "desc": "Mengubah gambar menjadi gaya vintage.",
    "icon": "star",
    "prompt": "Transform the image into a high-quality vintage photograph aesthetic while preserving person identity, pose, composition, and scene.",
    "aliases": []
  }
])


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
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 170)
}

class StageError extends Error {
  constructor(stage, message, details = []) {
    super(String(message || stage || 'UNKNOWN_ERROR'))
    this.name = 'StageError'
    this.stage = String(stage || 'UNKNOWN')
    this.details = Array.isArray(details)
      ? details
      : [String(details)]
  }
}

function isPhoto(message) {
  const type = String(
    message?.media?.type || ''
  ).toLowerCase()

  if (type === 'photo') {
    return true
  }

  const mime = String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    ''
  ).toLowerCase()

  return (
    type === 'document' &&
    mime.startsWith('image/')
  )
}

function mediaFileName(
  message,
  fallback = 'image.jpg'
) {
  const mime = String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    ''
  ).toLowerCase()

  let ext = 'jpg'

  if (mime.includes('png')) {
    ext = 'png'
  } else if (mime.includes('webp')) {
    ext = 'webp'
  } else if (
    mime.includes('jpeg') ||
    mime.includes('jpg')
  ) {
    ext = 'jpg'
  }

  return (
    `to_style_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}` ||
    fallback
  )
}

function mediaMime(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    'image/jpeg'
  )
}

async function repliedMessage(
  client,
  msg
) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

async function downloadTelegramMedia(
  client,
  message
) {
  try {
    if (!message?.media) {
      throw new Error(
        'PHOTO_NOT_FOUND'
      )
    }

    const bytes =
      await client.downloadAsBuffer(
        message.media
      )

    const buffer =
      Buffer.from(bytes)

    if (!buffer.length) {
      throw new Error(
        'PHOTO_EMPTY'
      )
    }

    if (
      buffer.length >
      MAX_INPUT_BYTES
    ) {
      throw new Error(
        'PHOTO_TOO_LARGE'
      )
    }

    return buffer
  } catch (error) {
    throw new StageError(
      'DOWNLOAD_TELEGRAM',
      privateErr(error)
    )
  }
}

async function readResponseTextSafe(
  response,
  limit = 400
) {
  try {
    return String(
      await response.text()
    )
      .trim()
      .slice(0, limit)
  } catch {
    return ''
  }
}

async function uploadCatbox(
  buffer,
  fileName,
  mime
) {
  const form = new FormData()

  form.append(
    'reqtype',
    'fileupload'
  )

  form.append(
    'fileToUpload',
    new Blob(
      [buffer],
      { type: mime }
    ),
    fileName
  )

  const response =
    await fetch(
      'https://catbox.moe/user/api.php',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 RaraaUserbot/5.4'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `HTTP_${response.status}`
    )
  }

  const url =
    String(
      await response.text()
    ).trim()

  if (
    !/^https?:\/\//i.test(url)
  ) {
    throw new Error(
      'INVALID_RESPONSE'
    )
  }

  return url
}

async function uploadTmpFiles(
  buffer,
  fileName,
  mime
) {
  const form = new FormData()

  form.append(
    'file',
    new Blob(
      [buffer],
      { type: mime }
    ),
    fileName
  )

  const response =
    await fetch(
      'https://tmpfiles.org/api/v1/upload',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 RaraaUserbot/5.4'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `HTTP_${response.status}`
    )
  }

  const data =
    await response.json()

  let url =
    String(
      data?.data?.url ||
      data?.url ||
      ''
    ).trim()

  if (!url) {
    throw new Error(
      'URL_NOT_FOUND'
    )
  }

  url = url
    .replace(
      /^http:\/\//i,
      'https://'
    )
    .replace(
      'https://tmpfiles.org/',
      'https://tmpfiles.org/dl/'
    )
    .replace(
      '/dl/dl/',
      '/dl/'
    )

  return url
}

async function uploadUguu(
  buffer,
  fileName,
  mime
) {
  const form = new FormData()

  form.append(
    'files[]',
    new Blob(
      [buffer],
      { type: mime }
    ),
    fileName
  )

  const response =
    await fetch(
      'https://uguu.se/upload.php',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 RaraaUserbot/5.4'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `HTTP_${response.status}`
    )
  }

  const data =
    await response.json()
      .catch(() => null)

  const url =
    String(
      data?.files?.[0]?.url ||
      data?.url ||
      ''
    ).trim()

  if (
    !/^https?:\/\//i.test(url)
  ) {
    throw new Error(
      'URL_NOT_FOUND'
    )
  }

  return url
}

async function uploadTelegraph(
  buffer,
  fileName,
  mime
) {
  const form = new FormData()

  form.append(
    'file',
    new Blob(
      [buffer],
      { type: mime }
    ),
    fileName
  )

  const response =
    await fetch(
      'https://telegra.ph/upload',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 RaraaUserbot/5.4'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `HTTP_${response.status}`
    )
  }

  const data =
    await response.json()
      .catch(() => null)

  const src =
    String(
      data?.[0]?.src || ''
    ).trim()

  if (!src) {
    throw new Error(
      'URL_NOT_FOUND'
    )
  }

  return src.startsWith('http')
    ? src
    : `https://telegra.ph${src}`
}

async function uploadLitterbox(
  buffer,
  fileName,
  mime
) {
  const form = new FormData()

  form.append(
    'reqtype',
    'fileupload'
  )

  form.append(
    'time',
    '1h'
  )

  form.append(
    'fileToUpload',
    new Blob(
      [buffer],
      { type: mime }
    ),
    fileName
  )

  const response =
    await fetch(
      'https://litterbox.catbox.moe/resources/internals/api.php',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 RaraaUserbot/5.4'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `HTTP_${response.status}`
    )
  }

  const url =
    String(
      await response.text()
    ).trim()

  if (
    !/^https?:\/\//i.test(url)
  ) {
    throw new Error(
      'INVALID_RESPONSE'
    )
  }

  return url
}

const UPLOADERS = [
  ['catbox', uploadCatbox],
  ['telegraph', uploadTelegraph],
  ['litterbox', uploadLitterbox],
  ['tmpfiles', uploadTmpFiles],
  ['uguu', uploadUguu]
]

async function uploadWithFallback(
  buffer,
  fileName,
  mime
) {
  const errors = []

  for (
    const [name, fn]
    of UPLOADERS
  ) {
    try {
      const url =
        await fn(
          buffer,
          fileName,
          mime
        )

      if (
        /^https?:\/\//i.test(url)
      ) {
        return {
          provider: name,
          url,
          errors
        }
      }

      throw new Error(
        'INVALID_URL'
      )
    } catch (error) {
      errors.push(
        `${name}:${privateErr(error)}`
      )
    }
  }

  throw new StageError(
    'UPLOAD_IMAGE',
    'SEMUA_UPLOAD_PROVIDER_GAGAL',
    errors
  )
}

function findImageValue(
  value,
  depth = 0
) {
  if (
    depth > 7 ||
    value === null ||
    value === undefined
  ) {
    return ''
  }

  if (
    typeof value === 'string'
  ) {
    const text =
      value.trim()

    if (
      /^https?:\/\/\S+/i.test(text)
    ) {
      return text
    }

    if (
      /^data:image\/[^;]+;base64,/i.test(text)
    ) {
      return text
    }

    if (
      /^[A-Za-z0-9+/=]{500,}$/.test(text)
    ) {
      return (
        `data:image/jpeg;base64,${text}`
      )
    }

    return ''
  }

  if (
    Array.isArray(value)
  ) {
    for (
      const item of value
    ) {
      const found =
        findImageValue(
          item,
          depth + 1
        )

      if (found) {
        return found
      }
    }

    return ''
  }

  if (
    typeof value === 'object'
  ) {
    const preferred = [
      'result',
      'results',
      'url',
      'urls',
      'image',
      'images',
      'imageUrl',
      'image_url',
      'output',
      'outputUrl',
      'output_url',
      'data',
      'file',
      'media',
      'response'
    ]

    for (
      const key of preferred
    ) {
      if (
        !Object.prototype
          .hasOwnProperty
          .call(value, key)
      ) {
        continue
      }

      const found =
        findImageValue(
          value[key],
          depth + 1
        )

      if (found) {
        return found
      }
    }

    for (
      const item
      of Object.values(value)
    ) {
      const found =
        findImageValue(
          item,
          depth + 1
        )

      if (found) {
        return found
      }
    }
  }

  return ''
}

async function downloadHttpImage(
  url
) {
  const response =
    await fetch(
      url,
      {
        signal:
          AbortSignal.timeout(
            API_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 RaraaUserbot/5.4',
          Accept:
            'image/*,*/*'
        },
        redirect: 'follow'
      }
    )

  if (!response.ok) {
    throw new Error(
      `RESULT_HTTP_${response.status}`
    )
  }

  const contentType =
    String(
      response.headers.get(
        'content-type'
      ) || ''
    ).toLowerCase()

  if (
    contentType.includes(
      'text/html'
    )
  ) {
    throw new Error(
      'RESULT_HTML'
    )
  }

  const buffer =
    Buffer.from(
      await response.arrayBuffer()
    )

  if (!buffer.length) {
    throw new Error(
      'RESULT_EMPTY'
    )
  }

  if (
    buffer.length >
    MAX_RESULT_BYTES
  ) {
    throw new Error(
      'RESULT_TOO_LARGE'
    )
  }

  return buffer
}

function imageKind(buffer) {
  if (
    !Buffer.isBuffer(buffer) ||
    buffer.length < 12
  ) {
    return ''
  }

  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpeg'
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png'
  }

  const gif =
    buffer.subarray(
      0,
      6
    ).toString('ascii')

  if (
    gif === 'GIF87a' ||
    gif === 'GIF89a'
  ) {
    return 'gif'
  }

  if (
    buffer
      .subarray(0, 4)
      .toString('ascii') ===
      'RIFF' &&
    buffer
      .subarray(8, 12)
      .toString('ascii') ===
      'WEBP'
  ) {
    return 'webp'
  }

  return ''
}

function ensureImageBuffer(
  buffer,
  label = 'RESULT'
) {
  const kind =
    imageKind(buffer)

  if (kind) {
    return {
      buffer,
      kind
    }
  }

  throw new Error(
    `${label}_NOT_IMAGE`
  )
}

async function responseToImageBuffer(
  response
) {
  const contentType =
    String(
      response.headers.get(
        'content-type'
      ) || ''
    ).toLowerCase()

  if (
    contentType.includes(
      'application/json'
    ) ||
    contentType.includes(
      '+json'
    ) ||
    contentType.includes(
      'text/json'
    )
  ) {
    const data =
      await response.json()

    const found =
      findImageValue(data)

    if (!found) {
      throw new Error(
        'JSON_NO_IMAGE'
      )
    }

    if (
      /^data:image\/[^;]+;base64,/i
        .test(found)
    ) {
      const base64 =
        found.split(
          ',',
          2
        )[1] || ''

      const buffer =
        Buffer.from(
          base64,
          'base64'
        )

      if (!buffer.length) {
        throw new Error(
          'BASE64_EMPTY'
        )
      }

      return buffer
    }

    return downloadHttpImage(
      found
    )
  }

  const raw =
    Buffer.from(
      await response.arrayBuffer()
    )

  if (!raw.length) {
    throw new Error(
      'EMPTY_RESPONSE'
    )
  }

  const asText =
    raw.length < 4096
      ? raw
          .toString('utf8')
          .trim()
      : ''

  if (
    /^https?:\/\/\S+$/i
      .test(asText)
  ) {
    return downloadHttpImage(
      asText
    )
  }

  if (
    raw.length >
    MAX_RESULT_BYTES
  ) {
    throw new Error(
      'RESULT_TOO_LARGE'
    )
  }

  return ensureImageBuffer(
    raw,
    'API_RESULT'
  ).buffer
}

function legacyUrl(
  base,
  endpoint,
  sourceUrl
) {
  return (
    `${base}/${endpoint}` +
    `?url=${encodeURIComponent(sourceUrl)}`
  )
}

function customTemplateUrl(
  template,
  endpoint,
  sourceUrl
) {
  return template
    .replaceAll(
      '{endpoint}',
      encodeURIComponent(endpoint)
    )
    .replaceAll(
      '{url}',
      encodeURIComponent(sourceUrl)
    )
}

async function fetchLegacyProvider(
  spec,
  sourceUrl
) {
  const errors = []

  const endpoints =
    Array.isArray(spec.endpoints) &&
    spec.endpoints.length
      ? spec.endpoints
      : [spec.endpoint]

  for (
    const endpoint of endpoints
  ) {
    const urls = []

    if (CUSTOM_API_TEMPLATE) {
      urls.push([
        'custom-template',
        customTemplateUrl(
          CUSTOM_API_TEMPLATE,
          endpoint,
          sourceUrl
        )
      ])
    }

    for (
      const base
      of [
        ...new Set(
          LEGACY_API_BASES
        )
      ]
    ) {
      urls.push([
        base,
        legacyUrl(
          base,
          endpoint,
          sourceUrl
        )
      ])
    }

    for (
      const [name, url]
      of urls
    ) {
      try {
        const response =
          await fetch(
            url,
            {
              method: 'GET',
              signal:
                AbortSignal.timeout(
                  API_TIMEOUT_MS
                ),
              headers: {
                'User-Agent':
                  'Mozilla/5.0 RaraaUserbot/5.4',
                Accept:
                  'image/*,application/json,text/plain,*/*'
              },
              redirect:
                'follow'
            }
          )

        if (!response.ok) {
          throw new Error(
            `HTTP_${response.status}`
          )
        }

        const buffer =
          await responseToImageBuffer(
            response
          )

        return {
          buffer,
          provider: name,
          endpoint,
          mode:
            'legacy-url'
        }
      } catch (error) {
        errors.push(
          `${endpoint}:${name}:${privateErr(error)}`
        )
      }
    }
  }

  throw new StageError(
    'SOURCE_API',
    'LEGACY_PROVIDER_GAGAL',
    errors
  )
}

async function fetchUsmantapProvider(
  spec,
  sourceBuffer,
  fileName,
  mime
) {
  if (!USMANTAP_API_KEY) {
    throw new StageError(
      'AI_FALLBACK',
      'USMANTAP_API_KEY_BELUM_DISET'
    )
  }

  const form =
    new FormData()

  form.append(
    'image',
    new Blob(
      [sourceBuffer],
      { type: mime }
    ),
    fileName
  )

  form.append(
    'prompt',
    spec.prompt
  )

  const response =
    await fetch(
      'https://usmantap.com/api/ai-image-editing',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            Math.max(
              API_TIMEOUT_MS,
              120000
            )
          ),
        headers: {
          'X-Api-Key':
            USMANTAP_API_KEY,
          'User-Agent':
            'Mozilla/5.0 RaraaUserbot/5.4',
          Accept:
            'application/json,image/*,*/*'
        }
      }
    )

  if (!response.ok) {
    throw new StageError(
      'AI_FALLBACK',
      `USMANTAP_HTTP_${response.status}`
    )
  }

  try {
    return {
      buffer:
        await responseToImageBuffer(
          response
        ),
      provider:
        'usmantap-ai',
      mode:
        'ai-edit'
    }
  } catch (error) {
    throw new StageError(
      'AI_FALLBACK',
      privateErr(error)
    )
  }
}

async function processProviderChain(
  spec,
  sourceBuffer,
  message
) {
  const fileName =
    mediaFileName(message)

  const mime =
    mediaMime(message)

  const errors = []

  // Sama dengan file referensi yang sudah work:
  // UPLOADER -> API ?url= -> bila gagal lanjut uploader berikutnya.
  for (
    const [uploadName, uploadFn]
    of UPLOADERS
  ) {
    let sourceUrl = ''

    try {
      sourceUrl =
        await uploadFn(
          sourceBuffer,
          fileName,
          mime
        )
    } catch (error) {
      errors.push(
        `UPLOAD_${uploadName}:${privateErr(error)}`
      )
      continue
    }

    try {
      const legacy =
        await fetchLegacyProvider(
          spec,
          sourceUrl
        )

      return {
        ...legacy,
        uploadProvider:
          uploadName
      }
    } catch (error) {
      errors.push(
        `API_${uploadName}:${error?.stage || 'SOURCE_API'}:${privateErr(error)}`
      )
    }
  }

  if (
    USMANTAP_API_KEY &&
    spec.prompt
  ) {
    try {
      const ai =
        await fetchUsmantapProvider(
          spec,
          sourceBuffer,
          fileName,
          mime
        )

      return {
        ...ai,
        uploadProvider:
          'direct-multipart'
      }
    } catch (error) {
      errors.push(
        `AI:${privateErr(error)}`
      )
    }
  }

  throw new StageError(
    'ALL_PROVIDERS',
    'SEMUA_SOURCE_URL_DAN_PROVIDER_GAGAL',
    errors
  )
}

function resultExtension(
  buffer
) {
  const kind =
    imageKind(buffer)

  if (kind === 'png') {
    return {
      ext: 'png',
      mime: 'image/png'
    }
  }

  if (kind === 'webp') {
    return {
      ext: 'webp',
      mime: 'image/webp'
    }
  }

  if (kind === 'gif') {
    return {
      ext: 'gif',
      mime: 'image/gif'
    }
  }

  return {
    ext: 'jpg',
    mime: 'image/jpeg'
  }
}

async function publishResultImage(
  spec,
  buffer
) {
  const info =
    resultExtension(buffer)

  return uploadWithFallback(
    buffer,
    `result_${spec.endpoint}_${Date.now()}.${info.ext}`,
    info.mime
  )
}

function formatHtml(
  rich,
  prefix,
  def
) {
  return `
<h2>${rich.emoji('warning')} ${esc(def.title)} • FORMAT</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}${esc(def.name)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('folder')} Source</th>
  <td><b>REPLY SATU FOTO / IMAGE DOCUMENT</b></td>
</tr>
<tr>
  <th>${rich.emoji('premium')} Output</th>
  <td><b>FULL RICH PHOTO + CAPTION</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Reply foto yang ingin diproses lalu jalankan command.</blockquote>`
}

function successHtml(
  rich,
  def,
  self,
  resultUrl
) {
  const user =
    self?.username
      ? `<b>@${esc(self.username)}</b>`
      : `<code>${Number(self?.id || 0)}</code>`

  return `
<figure>
<img src="${esc(resultUrl)}"/>
<figcaption>${rich.emoji('premium')} <b>${esc(def.title)}</b> • ${rich.emoji('sparkle')} <b>AI IMAGE RESULT</b></figcaption>
</figure>

<h2>${rich.emoji(def.icon || 'premium')} ${esc(def.title)}</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Userbot</th>
  <td>${user}</td>
</tr>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(def.name)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('check')} Result</th>
  <td><b>PHOTO + RICH CAPTION</b></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>SUCCESS</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} ${esc(def.desc)}</blockquote>

<footer>${rich.emoji('premium')} FULL RICH IMAGE • PREMIUM EMOJI</footer>`
}

function errorHtml(
  rich,
  prefix,
  def,
  error
) {
  const stage =
    String(
      error?.stage ||
      'PROCESS'
    )

  return `
<h2>${rich.emoji('cancel')} ${esc(def.title)} • GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}${esc(def.name)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Stage</th>
  <td><code>${esc(stage)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>FAILED</b></td>
</tr>
</table>

<blockquote>${rich.emoji('time')} Proses belum berhasil. Coba ulangi dengan foto lain atau beberapa saat lagi.</blockquote>`
}

async function executeFilter(
  def,
  {
    client,
    msg,
    self,
    prefix,
    rich
  }
) {
  const replied =
    await repliedMessage(
      client,
      msg
    )

  if (
    !replied ||
    !isPhoto(replied)
  ) {
    return rich.reply(
      formatHtml(
        rich,
        prefix,
        def
      ),
      {
        title:
          `${def.title} • Format`,
        description:
          `Reply foto lalu ${prefix}${def.name}`
      }
    )
  }

  try {
    const sourceBuffer =
      await downloadTelegramMedia(
        client,
        replied
      )

    const result =
      await processProviderChain(
        def,
        sourceBuffer,
        replied
      )

    const published =
      await publishResultImage(
        def,
        result.buffer
      )

    // Satu message final: foto + caption Rich.
    // rich.reply pada core userbot akan memakai jalur Guest Rich.
    return rich.reply(
      successHtml(
        rich,
        def,
        self,
        published.url
      ),
      {
        title:
          def.title,
        description:
          'Full Rich image result',
        thumbnailUrl:
          published.url
      }
    )
  } catch (error) {
    console.error(
      `[${def.name.toUpperCase()} ERROR]`,
      privateErr(error)
    )

    return rich.reply(
      errorHtml(
        rich,
        prefix,
        def,
        error
      ),
      {
        title:
          `${def.title} Gagal`,
        description:
          'Image filter gagal'
      }
    )
  }
}


export default function register({ registry }) {
  for (const def of STYLES) {
    registry.register(
      [def.name, ...(Array.isArray(def.aliases) ? def.aliases : [])],
      (ctx) => executeFilter(def, ctx),
      {
        description: def.desc,
        usage: `{prefix}${def.name} reply foto`,
        category: meta.category,
        emoji: def.icon || meta.emoji
      }
    )
  }
}
