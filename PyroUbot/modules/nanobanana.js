export const meta = {
  title: 'Nano Banana',
  description: 'Reply foto lalu edit otomatis dengan AI Nano Banana memakai prompt custom.',
  usage: '{prefix}nanobanana prompt (reply foto)',
  category: 'AI Image',
  emoji: 'premium',
  aliases: ['promot']
}

const NANO_API = 'https://api-faa.my.id/faa/nano-banana'
const IMGBB_UPLOAD_URL = 'https://api.imgbb.com/1/upload'

// ============================================================
// ISI SENDIRI API KEY IMGBB / BIMG KAMU DI SINI.
// Bisa isi lebih dari satu key untuk fallback otomatis.
// ============================================================
const IMGBB_API_KEYS = [
  'fc2dde75653cec723d3480fea72f99cf'
]

const UPLOAD_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.NANOBANANA_UPLOAD_TIMEOUT_MS || 60000)
)

const API_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.NANOBANANA_API_TIMEOUT_MS || 180000)
)

const MAX_FILE_BYTES = Math.max(
  2 * 1024 * 1024,
  Number(process.env.NANOBANANA_MAX_INPUT_BYTES || 20 * 1024 * 1024)
)

const RICH_EMOJI = {
  stats: '5231200819986047254',
  fire: '5424972470023104089',
  check: '5206607081334906820',
  urgent: '5224607267797606837',
  news: '5456140674028019486',
  admin: '6269097065976961361',
  support: '6120933257044300971',
  sender: '5334998226636390258',
  red: '6122945749870187150',
  green: '5861665979968262792',
  bughdr: '6309739615649538026',
  proses: '5316698440434989602',
  effn: '6104969812792842196',
  effx: '5411590687663608498',
  cd: '6084396322444544568',
  dtk: '6044024639179460298',
  stusr: '5330237710655306682',
  pux: '6125115309650089324',
  fray: '6255963721705719771',
  ausr: '6120541225314426828',
  anam: '6012525821477000612',
  atps: '5857472077547703742',
  aver: '6282641460093260838',
  amode: '6266851803103499415',
  adev: '5830294593945475468',
  multi: '6064617293671831675'
}

const RICH_EMOJI_FALLBACK = {
  stats: '📊', fire: '🔥', check: '✅', urgent: '⚠️', news: '📰',
  admin: '🛡️', support: '💬', sender: '👤', red: '🔴', green: '🟢',
  bughdr: '🐞', proses: '⚙️', effn: '✨', effx: '💫', cd: '⏳',
  dtk: '⏱️', stusr: '👥', pux: '💎', fray: '⚡', ausr: '🙋',
  anam: '🏷️', atps: '📌', aver: '✅', amode: '🔧', adev: '🧑‍💻',
  multi: '🎯'
}

const CORE_EMOJI_POOL = [
  'premium','sparkle','star','check','folder','pay','time','status',
  'info','rocket','shield','chart','user','image','calendar','location',
  'success','warning','database','code','link'
]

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
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/<!doctype[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .replace(/<html[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220)
}

function customPremiumEmoji(key) {
  const id = RICH_EMOJI[key]
  if (!id) return ''
  return `<tg-emoji emoji-id="${id}">${RICH_EMOJI_FALLBACK[key] || '✨'}</tg-emoji>`
}

function shuffleArray(input = []) {
  const rows = [...input]
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[rows[i], rows[j]] = [rows[j], rows[i]]
  }
  return rows
}

function createPremiumEmojiDeck(rich) {
  const custom = Object.keys(RICH_EMOJI).map((key) => ({ type: 'custom', key }))
  const core = CORE_EMOJI_POOL.map((key) => ({ type: 'core', key }))
  let deck = shuffleArray([...custom, ...core])

  return function emoji() {
    if (!deck.length) deck = shuffleArray([...custom, ...core])
    const item = deck.shift()
    if (item?.type === 'custom') return customPremiumEmoji(item.key)
    try {
      return rich.emoji(item?.key || 'sparkle')
    } catch {
      return '✨'
    }
  }
}

function imgbbKeys() {
  return [...new Set(
    IMGBB_API_KEYS
      .map((value) => String(value || '').trim())
      .filter((value) => value && value !== 'ISI_API_KEY_IMGBB_KAMU')
  )]
}

async function getReply(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

function messageText(message) {
  return String(
    message?.text ||
    message?.message ||
    message?.caption ||
    message?.raw?.message ||
    ''
  ).trim()
}

function normalizePrompt(rawArgs = '', replied = null) {
  const text = String(rawArgs || '').trim()
  if (text) return text
  const replyText = messageText(replied)
  if (replyText) return replyText
  return ''
}

function isImage(message) {
  if (!message?.media) return false

  const type = String(
    message?.media?.type ||
    message?.media?.constructor?.name ||
    message?.raw?.media?._ ||
    ''
  ).toLowerCase()

  const mime = String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    message?.media?.document?.mimeType ||
    message?.media?.document?.mime_type ||
    ''
  ).toLowerCase()

  return (
    type.includes('photo') ||
    type.includes('messagemediaphoto') ||
    (type.includes('document') && mime.startsWith('image/')) ||
    mime.startsWith('image/')
  )
}

function mimeOf(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    message?.media?.document?.mimeType ||
    message?.media?.document?.mime_type ||
    'image/jpeg'
  ).toLowerCase()
}

function extFromMime(mime = '') {
  const value = String(mime || '').toLowerCase()
  if (value.includes('png')) return 'png'
  if (value.includes('webp')) return 'webp'
  if (value.includes('gif')) return 'gif'
  if (value.includes('bmp')) return 'bmp'
  if (value.includes('heic')) return 'heic'
  return 'jpg'
}

function fileNameFromMessage(message, mime) {
  const raw = String(
    message?.media?.fileName ||
    message?.media?.file_name ||
    message?.media?.document?.fileName ||
    message?.media?.document?.file_name ||
    ''
  ).trim()

  return raw || `nanobanana_${Date.now()}.${extFromMime(mime)}`
}

function formatBytes(bytes = 0) {
  const value = Number(bytes || 0)
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let size = value
  let index = 0
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024
    index++
  }
  const digits = index === 0 ? 0 : size >= 100 ? 0 : size >= 10 ? 1 : 2
  return `${size.toFixed(digits)} ${units[index]}`
}

function largestPhotoSize(message) {
  const sizes = [
    ...(message?.media?.photo?.sizes || []),
    ...(message?.photo?.sizes || []),
    ...(message?.raw?.media?.photo?.sizes || [])
  ]

  let best = null
  let bestArea = 0
  for (const size of sizes) {
    const width = Number(size?.w || size?.width || 0)
    const height = Number(size?.h || size?.height || 0)
    const area = width * height
    if (width > 0 && height > 0 && area >= bestArea) {
      best = { width, height }
      bestArea = area
    }
  }
  return best
}

function mediaDimensions(message) {
  const width = Number(message?.media?.width || message?.media?.w || message?.width || 0)
  const height = Number(message?.media?.height || message?.media?.h || message?.height || 0)
  if (width > 0 && height > 0) return { width, height }
  return largestPhotoSize(message) || { width: 0, height: 0 }
}

async function downloadReplyImage(client, message) {
  const buffer = Buffer.from(await client.downloadAsBuffer(message.media))
  if (!buffer.length) throw new Error('PHOTO_EMPTY')
  if (buffer.length > MAX_FILE_BYTES) throw new Error(`PHOTO_TOO_LARGE_${formatBytes(buffer.length)}`)
  return buffer
}

async function uploadImgBB(buffer, fileName, mime) {
  const keys = imgbbKeys()
  if (!keys.length) throw new Error('IMGBB_API_KEY_KOSONG')

  let lastError = null

  for (const key of keys) {
    try {
      const form = new FormData()
      form.append('key', key)
      form.append('name', fileName)
      form.append('image', buffer.toString('base64'))

      const response = await fetch(IMGBB_UPLOAD_URL, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
        headers: {
          'User-Agent': 'Mozilla/5.0 CelineUserbot/NanoBanana'
        }
      })

      const json = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(`IMGBB_HTTP_${response.status}`)
      }

      const ok = Boolean(json?.success || json?.status === 200)
      const url = String(
        json?.data?.display_url ||
        json?.data?.url ||
        json?.data?.image?.url ||
        ''
      ).trim()

      if (!ok || !/^https?:\/\//i.test(url)) {
        throw new Error(`IMGBB_INVALID_${String(json?.error?.message || json?.status || 'UNKNOWN')}`)
      }

      return {
        url,
        deleteUrl: String(json?.data?.delete_url || '').trim(),
        mime: mime || String(json?.data?.image?.mime || ''),
        width: Number(json?.data?.width || 0),
        height: Number(json?.data?.height || 0),
        size: Number(json?.data?.size || buffer.length || 0)
      }
    } catch (error) {
      lastError = error
    }
  }

  throw lastError || new Error('IMGBB_UPLOAD_GAGAL')
}

function findImageUrl(value, depth = 0) {
  if (depth > 8 || value == null) return ''

  if (typeof value === 'string') {
    const text = value.trim()
    if (/^https?:\/\/\S+/i.test(text)) return text
    const match = text.match(/https?:\/\/[^\s"'<>]+/i)
    return match?.[0] || ''
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findImageUrl(item, depth + 1)
      if (found) return found
    }
    return ''
  }

  if (typeof value === 'object') {
    const keys = [
      'result', 'image', 'image_url', 'imageUrl', 'url', 'output',
      'generated', 'generated_url', 'generatedUrl', 'data'
    ]

    for (const key of keys) {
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

async function callNanoBanana(sourceUrl, prompt) {
  const url = new URL(NANO_API)
  url.searchParams.set('url', sourceUrl)
  url.searchParams.set('prompt', prompt)

  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json,image/*,text/plain,*/*',
      'Cache-Control': 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/NanoBanana'
    }
  })

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(`NANO_HTTP_${response.status}_${text.slice(0, 120)}`)
  }

  const contentType = String(response.headers.get('content-type') || '').toLowerCase()

  if (contentType.startsWith('image/')) {
    const bytes = Buffer.from(await response.arrayBuffer())
    if (!bytes.length) throw new Error('NANO_IMAGE_EMPTY')
    return {
      mode: 'buffer',
      mime: contentType.split(';')[0] || 'image/jpeg',
      buffer: bytes
    }
  }

  if (contentType.includes('application/json')) {
    const json = await response.json().catch(() => null)
    const resultUrl = findImageUrl(json)
    if (!resultUrl) throw new Error('NANO_JSON_RESULT_INVALID')
    return {
      mode: 'url',
      resultUrl,
      raw: json
    }
  }

  const text = String(await response.text()).trim()
  const resultUrl = findImageUrl(text)
  if (!resultUrl) throw new Error(`NANO_TEXT_RESULT_INVALID_${text.slice(0, 120)}`)
  return {
    mode: 'url',
    resultUrl,
    raw: text
  }
}

function buildReplyMarkup(resultUrl) {
  return {
    inline_keyboard: [[
      {
        text: 'COPY RESULT LINK',
        copy_text: { text: resultUrl },
        style: 'primary',
        icon_custom_emoji_id: RICH_EMOJI.check
      }
    ]]
  }
}

function helpHtml(rich, prefix) {
  const emoji = createPremiumEmojiDeck(rich)
  return `
<h2>${emoji()} NANO BANANA ${emoji()}</h2>
<table bordered striped>
<tr><th>${emoji()} Command</th><td><code>${esc(prefix)}nanobanana prompt</code> / <code>${esc(prefix)}promot prompt</code></td></tr>
<tr><th>${emoji()} Source</th><td><b>REPLY FOTO</b></td></tr>
<tr><th>${emoji()} Upload</th><td><b>IMGBB / BIMG LINK</b></td></tr>
<tr><th>${emoji()} Output</th><td><b>HASIL FOTO AI + RICH CAPTION</b></td></tr>
</table>
<p>${emoji()} Reply foto, lalu kirim <code>${esc(prefix)}nanobanana ubah foto ini menjadi bagus dan tersenyum</code>.</p>
<footer>${emoji()} NANO BANANA • ${emoji()} AI IMAGE EDITOR</footer>`
}

function successHtml({ rich, resultUrl, sourceUrl, prompt, inputSize, outputSize, width, height }) {
  const emoji = createPremiumEmojiDeck(rich)
  const resolution = width > 0 && height > 0 ? `${width} × ${height}px` : '-'

  return `
<img src="${esc(resultUrl)}"/>
<h2>${emoji()} 「 NANO BANANA BERHASIL 」 ${emoji()}</h2>
<p>${emoji()} <b>AI EDIT RESULT</b></p>
<table bordered striped>
<tr><th>${emoji()} Prompt</th><td><b>${esc(prompt)}</b></td></tr>
<tr><th>${emoji()} Input</th><td><b>IMGBB / BIMG LINK READY</b></td></tr>
<tr><th>${emoji()} Resolusi</th><td><b>${esc(resolution)}</b></td></tr>
<tr><th>${emoji()} Ukuran Input</th><td><b>${esc(formatBytes(inputSize))}</b></td></tr>
<tr><th>${emoji()} Ukuran Output</th><td><b>${esc(formatBytes(outputSize))}</b></td></tr>
<tr><th>${emoji()} Status</th><td><b>DONE • AI GENERATED</b></td></tr>
</table>
<p>${emoji()} <b>SOURCE LINK</b></p>
<p><code>${esc(sourceUrl)}</code></p>
<p>${emoji()} <b>RESULT LINK</b></p>
<p><code>${esc(resultUrl)}</code></p>
<footer>${emoji()} NANO BANANA • ${emoji()} READY • ${emoji()} EDIT COMPLETE</footer>`
}

function errorHtml(rich, prefix, error) {
  const emoji = createPremiumEmojiDeck(rich)
  return `
<h2>${emoji()} NANO BANANA GAGAL</h2>
<table bordered striped>
<tr><th>${emoji()} Format</th><td><code>${esc(prefix)}nanobanana prompt</code></td></tr>
<tr><th>${emoji()} Alias</th><td><code>${esc(prefix)}promot prompt</code></td></tr>
<tr><th>${emoji()} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<p>${emoji()} Reply foto lalu isi prompt edit AI yang diinginkan.</p>
<footer>${emoji()} NANO BANANA • FAILED</footer>`
}

export async function run({ client, msg, prefix, rawArgs, rich }) {
  const replied = await getReply(client, msg)
  const prompt = normalizePrompt(rawArgs, replied)

  if (!replied || !isImage(replied) || !prompt) {
    return rich.reply(helpHtml(rich, prefix), {
      title: 'Nano Banana',
      description: 'Reply foto + isi prompt edit AI'
    })
  }

  try {
    const mime = mimeOf(replied) || 'image/jpeg'
    const dimensions = mediaDimensions(replied)
    const fileName = fileNameFromMessage(replied, mime)
    const inputBuffer = await downloadReplyImage(client, replied)
    const sourceUpload = await uploadImgBB(inputBuffer, fileName, mime)

    const generated = await callNanoBanana(sourceUpload.url, prompt)

    let resultUrl = ''
    let outputSize = 0
    let outputWidth = 0
    let outputHeight = 0

    if (generated.mode === 'buffer') {
      const outputMime = generated.mime || 'image/jpeg'
      const outputName = `nanobanana_result_${Date.now()}.${extFromMime(outputMime)}`
      const outputUpload = await uploadImgBB(generated.buffer, outputName, outputMime)
      resultUrl = outputUpload.url
      outputSize = Number(outputUpload.size || generated.buffer.length || 0)
      outputWidth = Number(outputUpload.width || dimensions.width || 0)
      outputHeight = Number(outputUpload.height || dimensions.height || 0)
    } else {
      resultUrl = String(generated.resultUrl || '').trim()
      outputSize = 0
      outputWidth = dimensions.width
      outputHeight = dimensions.height
    }

    if (!/^https?:\/\//i.test(resultUrl)) {
      throw new Error('NANO_RESULT_URL_INVALID')
    }

    return rich.reply(successHtml({
      rich,
      resultUrl,
      sourceUrl: sourceUpload.url,
      prompt,
      inputSize: inputBuffer.length,
      outputSize,
      width: outputWidth,
      height: outputHeight
    }), {
      title: 'Nano Banana • Success',
      description: 'AI image result ready',
      thumbnailUrl: resultUrl,
      replyMarkup: buildReplyMarkup(resultUrl)
    })
  } catch (error) {
    console.error('[NANO BANANA ERROR]', error?.stack || error?.message || error)
    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'Nano Banana Gagal',
      description: errText(error)
    })
  }
}

export default function register({ registry }) {
  registry.register(['nanobanana', 'promot'], run, {
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
