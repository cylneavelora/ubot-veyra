import { sendPending, clearPending } from '../core/helpers/pending.js'
export const meta = {
  title: 'Tourl',
  description: 'Ubah foto/video Telegram menjadi direct URL. Foto via ImgBB, video via Catbox/Litterbox/0x0/file.io fallback.',
  usage: '{prefix}tourl / {prefix}tg (reply foto/video)',
  category: 'Tools',
  emoji: 'premium',
  aliases: ['tg']
}

const IMGBB_UPLOAD_URL = 'https://api.imgbb.com/1/upload'
const CATBOX_API = 'https://catbox.moe/user/api.php'

// ============================================================
// ISI API KEY IMGBB KAMU LANGSUNG DI SINI.
// Bisa isi lebih dari satu key untuk fallback.
// ============================================================
const IMGBB_API_KEYS = [
  'fc2dde75653cec723d3480fea72f99cf'
]

const UPLOAD_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.TOURL_UPLOAD_TIMEOUT_MS || 60000)
)

const MAX_FILE_BYTES = Math.max(
  5 * 1024 * 1024,
  Number(process.env.TOURL_MAX_FILE_BYTES || 200 * 1024 * 1024)
)

const RICH_EMOJI = {
  stats: "5231200819986047254",
  fire: "5424972470023104089",
  check: "5206607081334906820",
  urgent: "5224607267797606837",
  news: "5456140674028019486",
  admin: "6269097065976961361",
  support: "6120933257044300971",
  sender: "5334998226636390258",
  red: "6122945749870187150",
  green: "5861665979968262792",
  bughdr: "6309739615649538026",
  proses: "5316698440434989602",
  effn: "6104969812792842196",
  effx: "5411590687663608498",
  cd: "6084396322444544568",
  dtk: "6044024639179460298",
  stusr: "5330237710655306682",
  pux: "6125115309650089324",
  fray: "6255963721705719771",
  ausr: "6120541225314426828",
  anam: "6012525821477000612",
  atps: "5857472077547703742",
  aver: "6282641460093260838",
  amode: "6266851803103499415",
  adev: "5830294593945475468",
  multi: "6064617293671831675"
}

const RICH_EMOJI_FALLBACK = {
  stats: "📊", fire: "🔥", check: "✅", urgent: "⚠️", news: "📰",
  admin: "🛡️", support: "💬", sender: "👤", red: "🔴", green: "🟢",
  bughdr: "🐞", proses: "⚙️", effn: "✨", effx: "💫", cd: "⏳",
  dtk: "⏱️", stusr: "👥", pux: "💎", fray: "⚡", ausr: "🙋",
  anam: "🏷️", atps: "📌", aver: "✅", amode: "🔧", adev: "🧑‍💻",
  multi: "🎯"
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
  ).replace(/https?:\/\/\S+/gi, '[PRIVATE]')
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

function mediaMime(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    message?.media?.document?.mimeType ||
    message?.media?.document?.mime_type ||
    ''
  ).toLowerCase()
}

function mediaType(message) {
  return String(
    message?.media?.type ||
    message?.media?.constructor?.name ||
    message?.raw?.media?._ ||
    ''
  ).toLowerCase()
}

function classifyMedia(message) {
  if (!message?.media) return ''
  const mime = mediaMime(message)
  const type = mediaType(message)

  if (
    type.includes('photo') ||
    type.includes('messagemediaphoto') ||
    (mime.startsWith('image/') && mime !== 'image/gif')
  ) return 'photo'

  if (
    type.includes('video') ||
    type.includes('animation') ||
    mime.startsWith('video/') ||
    mime === 'image/gif'
  ) return 'video'

  return ''
}

function findDocumentAttribute(message, wanted = '') {
  const attrs = [
    ...(message?.media?.document?.attributes || []),
    ...(message?.raw?.media?.document?.attributes || [])
  ]
  const key = String(wanted || '').toLowerCase()

  return attrs.find((attr) => {
    const name = String(
      attr?._ ||
      attr?.constructor?.name ||
      attr?.type ||
      ''
    ).toLowerCase()
    return name.includes(key)
  }) || null
}

function largestPhotoSize(message) {
  const sizes = [
    ...(message?.media?.photo?.sizes || []),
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

function mediaDimensions(message, kind) {
  if (kind === 'photo') {
    return largestPhotoSize(message) || {
      width: Number(message?.media?.width || message?.media?.w || 0),
      height: Number(message?.media?.height || message?.media?.h || 0)
    }
  }

  const attr = findDocumentAttribute(message, 'video')
  return {
    width: Number(attr?.w || attr?.width || message?.media?.width || 0),
    height: Number(attr?.h || attr?.height || message?.media?.height || 0)
  }
}

function mediaDuration(message, kind) {
  if (kind !== 'video') return 0
  const attr = findDocumentAttribute(message, 'video')
  return Number(attr?.duration || message?.media?.duration || 0)
}

function extensionFromMime(mime, kind) {
  const value = String(mime || '').toLowerCase()
  const table = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'video/x-matroska': 'mkv'
  }
  return table[value] || (kind === 'photo' ? 'jpg' : 'mp4')
}

function fileNameFromMessage(message, kind, mime) {
  const name = String(
    message?.media?.fileName ||
    message?.media?.file_name ||
    message?.media?.document?.fileName ||
    message?.media?.document?.file_name ||
    ''
  ).trim()

  if (name) return name
  return `telegram_${kind}_${Date.now()}.${extensionFromMime(mime, kind)}`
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

function formatDuration(seconds = 0) {
  const total = Math.max(0, Math.round(Number(seconds || 0)))
  if (!total) return '-'

  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60

  if (hours > 0) {
    return [hours, String(minutes).padStart(2,'0'), String(secs).padStart(2,'0')].join(':')
  }

  return [minutes, String(secs).padStart(2,'0')].join(':')
}

async function downloadTelegramMedia(client, message) {
  const buffer = Buffer.from(
    await client.downloadAsBuffer(message.media)
  )

  if (!buffer.length) throw new Error('MEDIA_EMPTY')
  if (buffer.length > MAX_FILE_BYTES) {
    throw new Error(`FILE_TOO_LARGE_${formatBytes(buffer.length)}`)
  }

  return buffer
}

async function uploadImgBB({ buffer, fileName, mime }) {
  const keys = imgbbKeys()
  if (!keys.length) {
    throw new Error('IMGBB_API_KEY_BELUM_DIISI_DI_CODE')
  }

  let lastError = 'IMGBB_UPLOAD_FAILED'

  for (const key of keys) {
    try {
      const form = new FormData()

      form.append(
        'image',
        new Blob([buffer], { type: mime || 'image/jpeg' }),
        fileName || 'upload.jpg'
      )

      form.append(
        'name',
        String(fileName || `tourl_${Date.now()}`)
          .replace(/\.[a-z0-9]+$/i, '')
      )

      const endpoint = new URL(IMGBB_UPLOAD_URL)
      endpoint.searchParams.set('key', key)

      const response = await fetch(endpoint, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 CelineUserbot/TourlImgBB'
        }
      })

      const json = await response.json().catch(() => null)

      if (!response.ok || json?.success !== true) {
        throw new Error(
          String(
            json?.error?.message ||
            json?.error?.code ||
            `IMGBB_HTTP_${response.status}`
          )
        )
      }

      const directUrl = String(
        json?.data?.url ||
        json?.data?.display_url ||
        json?.data?.image?.url ||
        ''
      ).trim()

      if (!/^https?:\/\//i.test(directUrl)) {
        throw new Error('IMGBB_DIRECT_URL_INVALID')
      }

      return { url: directUrl, host: 'IMGBB' }
    } catch (error) {
      lastError = errText(error)
    }
  }

  throw new Error(`IMGBB_UPLOAD_FAILED: ${lastError}`)
}

function isHttpUrl(value = '') {
  return /^https?:\/\//i.test(String(value || '').trim())
}

function normalizeUploadName(fileName = '', mime = '', kind = 'video') {
  const raw = String(fileName || '').trim() || `telegram_${kind}_${Date.now()}`
  const safe = raw.replace(/[^\w.\-()+ ]+/g, '_').slice(0, 80)
  if (/\.[a-z0-9]{2,5}$/i.test(safe)) return safe
  const ext =
    mime.includes('webm') ? 'webm' :
    mime.includes('quicktime') ? 'mov' :
    mime.includes('matroska') ? 'mkv' :
    mime.includes('gif') ? 'gif' :
    'mp4'
  return `${safe}.${ext}`
}

async function postMultipart(url, fields, { timeoutMs = UPLOAD_TIMEOUT_MS } = {}) {
  const form = new FormData()
  for (const [key, value] of fields) {
    if (value && typeof value === 'object' && value.blob) {
      form.append(key, value.blob, value.name)
    } else {
      form.append(key, value)
    }
  }
  const response = await fetch(url, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: '*/*'
    }
  })
  const text = String(await response.text()).trim()
  return { ok: response.ok, status: response.status, text }
}

async function uploadCatbox({ buffer, fileName, mime }) {
  const name = normalizeUploadName(fileName, mime, 'video')
  const type = mime || 'video/mp4'
  const blob = new Blob([buffer], { type })
  const errors = []

  // 1) Catbox permanent
  try {
    const res = await postMultipart(CATBOX_API, [
      ['reqtype', 'fileupload'],
      ['fileToUpload', { blob, name }]
    ])
    const url = res.text.split(/\s+/)[0]
    if (res.ok && isHttpUrl(url) && /catbox\.moe/i.test(url)) {
      return { url, host: 'CATBOX' }
    }
    errors.push(`catbox:${res.status}:${String(res.text).slice(0, 120)}`)
  } catch (e) {
    errors.push(`catbox:${e?.message || e}`)
  }

  // 2) Litterbox (temporary 72h) — same ecosystem, often more reliable for video
  try {
    const res = await postMultipart('https://litterbox.catbox.moe/resources/internals/api.php', [
      ['reqtype', 'fileupload'],
      ['time', '72h'],
      ['fileToUpload', { blob, name }]
    ])
    const url = res.text.split(/\s+/)[0]
    if (res.ok && isHttpUrl(url)) {
      return { url, host: 'LITTERBOX_72H' }
    }
    errors.push(`litterbox:${res.status}:${String(res.text).slice(0, 120)}`)
  } catch (e) {
    errors.push(`litterbox:${e?.message || e}`)
  }

  // 3) 0x0.st
  try {
    const res = await postMultipart('https://0x0.st', [
      ['file', { blob, name }]
    ])
    const url = res.text.split(/\s+/)[0]
    if (isHttpUrl(url)) {
      return { url, host: '0X0' }
    }
    errors.push(`0x0:${res.status}:${String(res.text).slice(0, 120)}`)
  } catch (e) {
    errors.push(`0x0:${e?.message || e}`)
  }

  // 4) file.io (temporary)
  try {
    const res = await postMultipart('https://file.io', [
      ['file', { blob, name }]
    ])
    let url = ''
    try {
      const json = JSON.parse(res.text)
      url = String(json?.link || json?.url || '')
    } catch {
      url = res.text.split(/\s+/)[0]
    }
    if (isHttpUrl(url)) {
      return { url, host: 'FILEIO' }
    }
    errors.push(`fileio:${res.status}:${String(res.text).slice(0, 120)}`)
  } catch (e) {
    errors.push(`fileio:${e?.message || e}`)
  }

  throw new Error(`CATBOX_DIRECT_URL_INVALID | ${errors.join(' | ')}`.slice(0, 280))
}

function buildCopyKeyboard(url) {
  return {
    inline_keyboard: [[
      {
        text: 'COPY LINK',
        copy_text: { text: url },
        style: 'primary',
        icon_custom_emoji_id: RICH_EMOJI.check
      }
    ]]
  }
}

function helpHtml(rich, prefix) {
  const emoji = createPremiumEmojiDeck(rich)
  const wm = String(process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra')
  return `
<h2>${emoji()} Cara Pakai .tourl</h2>
<p>Ubah foto/video Telegram menjadi direct URL (ImgBB / Catbox).</p>
<pre>${esc(prefix)}tourl</pre>
<blockquote>${emoji()} Reply foto atau video, lalu ketik perintah di atas (alias: <code>${esc(prefix)}tg</code>).</blockquote>
<blockquote>${emoji()} Foto → ImgBB • Video → Catbox • Tombol COPY LINK otomatis.</blockquote>
<blockquote>${esc(wm)}</blockquote>`
}

function resultHtml({
  rich,
  url,
  kind,
  mime,
  fileName,
  size,
  width,
  height,
  duration,
  host
}) {
  const emoji = createPremiumEmojiDeck(rich)
  const resolution =
    width > 0 && height > 0
      ? `${width} × ${height}px`
      : '-'

  const preview =
    kind === 'photo'
      ? `<figure><img src="${esc(url)}"/><figcaption>Preview</figcaption></figure>`
      : `<figure><video src="${esc(url)}"></video><figcaption>Preview</figcaption></figure>`

  return `
${preview}
<h2>${emoji()} 「 TO URL BERHASIL 」</h2>

<p>${emoji()} <b>MEDIA INFORMATION</b></p>

<table bordered striped>
<tr><th>${emoji()} Type</th><td><b>${kind === 'photo' ? 'PHOTO / IMAGE' : 'VIDEO'}</b></td></tr>
<tr><th>${emoji()} MIME</th><td><code>${esc(mime || '-')}</code></td></tr>
<tr><th>${emoji()} Ukuran</th><td><b>${esc(formatBytes(size))}</b></td></tr>
<tr><th>${emoji()} Resolusi</th><td><b>${esc(resolution)}</b></td></tr>
${kind === 'video'
  ? `<tr><th>${emoji()} Durasi</th><td><b>${esc(formatDuration(duration))}</b></td></tr>`
  : ''}
<tr><th>${emoji()} File</th><td><code>${esc(fileName)}</code></td></tr>
<tr><th>${emoji()} Host</th><td><b>${esc(host)}</b></td></tr>
<tr><th>${emoji()} Status</th><td><b>READY • DIRECT URL</b></td></tr>
</table>

<p>${emoji()} <b>DIRECT LINK</b></p>
<p><code>${esc(url)}</code></p>

<footer>${emoji()} ${esc(host)} • ${emoji()} DIRECT URL • ${emoji()} READY TO COPY</footer>`
}

function errorHtml(rich, prefix, error) {
  const emoji = createPremiumEmojiDeck(rich)

  return `
<h2>${emoji()} TO URL GAGAL</h2>

<table bordered striped>
<tr><th>${emoji()} Command</th><td><code>${esc(prefix)}tourl</code> / <code>${esc(prefix)}tg</code></td></tr>
<tr><th>${emoji()} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>

<p>${emoji()} Reply foto atau video yang ingin diubah menjadi direct link.</p>

<footer>${emoji()} TO URL • UPLOAD FAILED</footer>`
}

export async function run({
  client,
  msg,
  prefix,
  rich
}) {
  const replied = await getReply(client, msg)

  if (!replied) {
    return rich.reply(helpHtml(rich, prefix), {
      title: 'TO URL',
      description: 'Reply foto/video'
    })
  }

  const pending = await sendPending(msg, client, 'Memproses Tourl…')

  const kind = classifyMedia(replied)

  if (kind !== 'photo' && kind !== 'video') {
    return rich.reply(helpHtml(rich, prefix), {
      title: 'TO URL',
      description: 'Media harus foto atau video'
    })
  }

  try {
    const mime =
      mediaMime(replied) ||
      (kind === 'photo' ? 'image/jpeg' : 'video/mp4')

    const dimensions = mediaDimensions(replied, kind)
    const duration = mediaDuration(replied, kind)
    const buffer = await downloadTelegramMedia(client, replied)
    const fileName = fileNameFromMessage(replied, kind, mime)

    const uploaded =
      kind === 'photo'
        ? await uploadImgBB({ buffer, fileName, mime })
        : await uploadCatbox({ buffer, fileName, mime })

    const replyMarkup = buildCopyKeyboard(uploaded.url)

    await clearPending(client, pending)

    return rich.reply(
      resultHtml({
        rich,
        url: uploaded.url,
        kind,
        mime,
        fileName,
        size: buffer.length,
        width: dimensions.width,
        height: dimensions.height,
        duration,
        host: uploaded.host
      }),
      {
        title:
          kind === 'photo'
            ? 'TO URL • ImgBB'
            : 'TO URL • Catbox',
        description:
          `${formatBytes(buffer.length)} • Direct URL`,
        ...(kind === 'photo'
          ? { thumbnailUrl: uploaded.url }
          : {}),
        replyMarkup
      }
    )
  } catch (error) {
    console.error('[TOURL ERROR]', error?.stack || error?.message || error)

    await clearPending(client, pending)

    return rich.reply(
      errorHtml(rich, prefix, error),
      {
        title: 'TO URL Gagal',
        description: errText(error)
      }
    )
  }
}

export default function register({ registry }) {
  registry.register(
    ['tourl', 'tg', 'celtourl', 'celtg'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
