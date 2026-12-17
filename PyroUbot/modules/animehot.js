import { createHash } from 'node:crypto'
import { InputMedia } from '@mtcute/node'
import { createRichPayload, deleteRichPayload } from '../core/rich-bridge.js'

export const meta = {
  title: 'ANIME HOT',
  description: 'Ambil gambar Anime Hot random dengan anti-duplikat.',
  usage: '{prefix}animehot',
  category: 'Random',
  emoji: 'premium',
  aliases: ['animehot']
}

const API_BASE = String(
  process.env.ANIMEHOT_API ||
  'http://api.ikyyxd.my.id/random/animehot'
).trim()

const API_TIMEOUT_MS = Math.max(
  8000,
  Number(process.env.ANIMEHOT_TIMEOUT_MS || 25000)
)

const IMAGE_TIMEOUT_MS = Math.max(
  8000,
  Number(process.env.ANIMEHOT_IMAGE_TIMEOUT_MS || 25000)
)

const MAX_IMAGE_BYTES = Math.max(
  100 * 1024,
  Math.min(
    15 * 1024 * 1024,
    Number(process.env.ANIMEHOT_MAX_BYTES || 8 * 1024 * 1024)
  )
)

const MAX_RETRY = Math.max(
  3,
  Math.min(12, Number(process.env.ANIMEHOT_MAX_RETRY || 7))
)

const HISTORY_LIMIT = Math.max(
  5,
  Math.min(50, Number(process.env.ANIMEHOT_HISTORY_LIMIT || 20))
)

const HISTORY_KEY = Symbol.for('celine.animehot.history.v1')

function clean(value = '') {
  return String(value ?? '').trim()
}

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function randomInt(min, max) {
  const a = Math.ceil(Number(min) || 0)
  const b = Math.floor(Number(max) || a)
  return Math.floor(Math.random() * (b - a + 1)) + a
}

function normalizeUrl(value = '', base = '') {
  const raw = clean(value)
  if (!raw) return ''

  try {
    const url = base ? new URL(raw, base) : new URL(raw)
    if (!/^https?:$/i.test(url.protocol)) return ''
    return url.toString()
  } catch {
    return ''
  }
}

function getHistoryStore() {
  if (globalThis[HISTORY_KEY] instanceof Map) {
    return globalThis[HISTORY_KEY]
  }

  const map = new Map()
  globalThis[HISTORY_KEY] = map
  return map
}

function getHistory(bucket) {
  const store = getHistoryStore()
  const key = String(bucket || 'global')
  const current = store.get(key)
  return Array.isArray(current) ? current : []
}

function hasHistory(bucket, hash) {
  return getHistory(bucket).includes(String(hash))
}

function pushHistory(bucket, hash) {
  const store = getHistoryStore()
  const key = String(bucket || 'global')
  const list = getHistory(key)

  const next = [
    String(hash),
    ...list.filter((x) => x !== String(hash))
  ].slice(0, HISTORY_LIMIT)

  store.set(key, next)
}

function sha1(buffer) {
  return createHash('sha1')
    .update(buffer)
    .digest('hex')
}

function resolveImageUrlFromJson(payload) {
  if (!payload || typeof payload !== 'object') return ''

  const candidates = [
    payload?.url,
    payload?.result,
    payload?.image,
    payload?.img,
    payload?.src,
    payload?.data?.url,
    payload?.data?.image,
    payload?.data?.img,
    payload?.data?.src,
    payload?.result?.url,
    payload?.result?.image,
    payload?.result?.img,
    payload?.result?.src
  ]

  for (const item of candidates) {
    const url = normalizeUrl(item)
    if (url) return url
  }

  return ''
}

async function fetchImageBuffer(url, timeoutMs = IMAGE_TIMEOUT_MS) {
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'image/*,*/*;q=0.8',
      'Cache-Control': 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/AnimeHot'
    }
  })

  if (!response.ok) {
    throw new Error(`ANIMEHOT_IMAGE_HTTP_${response.status}`)
  }

  const mime = clean(
    response.headers.get('content-type')
  ).split(';')[0].toLowerCase()

  if (!mime.startsWith('image/')) {
    throw new Error('ANIMEHOT_RESULT_NOT_IMAGE')
  }

  const arrayBuffer = await response.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  if (!buffer.length) {
    throw new Error('ANIMEHOT_IMAGE_EMPTY')
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('ANIMEHOT_IMAGE_TOO_LARGE')
  }

  const ext =
    mime.includes('png') ? 'png' :
    mime.includes('webp') ? 'webp' :
    mime.includes('gif') ? 'gif' : 'jpg'

  return {
    buffer,
    mime,
    fileName: `animehot.${ext}`
  }
}

async function fetchOneRandomImage() {
  const endpoint = new URL(API_BASE)
  endpoint.searchParams.set('_t', String(Date.now()))
  endpoint.searchParams.set('_r', String(randomInt(100000, 999999999)))

  const response = await fetch(endpoint.toString(), {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json,image/*,*/*',
      'Cache-Control': 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/AnimeHot'
    }
  })

  if (!response.ok) {
    throw new Error(`ANIMEHOT_HTTP_${response.status}`)
  }

  const contentType = clean(
    response.headers.get('content-type')
  ).split(';')[0].toLowerCase()

  if (contentType.startsWith('image/')) {
    const arrayBuffer = await response.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    if (!buffer.length) {
      throw new Error('ANIMEHOT_IMAGE_EMPTY')
    }

    if (buffer.length > MAX_IMAGE_BYTES) {
      throw new Error('ANIMEHOT_IMAGE_TOO_LARGE')
    }

    const ext =
      contentType.includes('png') ? 'png' :
      contentType.includes('webp') ? 'webp' :
      contentType.includes('gif') ? 'gif' : 'jpg'

    return {
      buffer,
      mime: contentType,
      fileName: `animehot.${ext}`
    }
  }

  if (
    contentType.includes('application/json') ||
    contentType.includes('text/json')
  ) {
    const json = await response.json().catch(() => null)
    const imageUrl = resolveImageUrlFromJson(json)

    if (!imageUrl) {
      throw new Error('ANIMEHOT_JSON_URL_EMPTY')
    }

    return fetchImageBuffer(imageUrl, IMAGE_TIMEOUT_MS)
  }

  const rawText = clean(await response.text().catch(() => ''))
  const imageUrl = normalizeUrl(rawText)

  if (imageUrl) {
    return fetchImageBuffer(imageUrl, IMAGE_TIMEOUT_MS)
  }

  throw new Error('ANIMEHOT_RESPONSE_UNKNOWN')
}

async function fetchUniqueRandomImage(bucket) {
  let lastResult = null

  for (let i = 0; i < MAX_RETRY; i++) {
    const result = await fetchOneRandomImage()
    const hash = sha1(result.buffer)
    lastResult = { ...result, hash }

    if (!hasHistory(bucket, hash)) {
      pushHistory(bucket, hash)
      return lastResult
    }
  }

  if (lastResult) {
    pushHistory(bucket, lastResult.hash)
    return lastResult
  }

  throw new Error('ANIMEHOT_DUPLICATE_ONLY')
}

function stripCustomEmoji(html = '') {
  return String(html || '')
    .replace(/<tg-emoji\b[^>]*>/gi, '')
    .replace(/<\/tg-emoji>/gi, '')
}

function botApiErrorText(payload, status = 0) {
  return clean(
    payload?.description ||
    payload?.error ||
    `BOT_API_HTTP_${status || 'UNKNOWN'}`
  )
}

async function uploadPhotoToControlBot({ manager, self, media }) {
  const token = clean(manager?.controlUI?.token)
  const ownerId = Number(self?.id || 0)

  if (!token || !ownerId || !media?.buffer?.length) {
    throw new Error('ANIMEHOT_GUEST_UPLOAD_NOT_READY')
  }

  const form = new FormData()
  form.append('chat_id', String(ownerId))
  form.append('disable_notification', 'true')
  form.append(
    'photo',
    new Blob([media.buffer], {
      type: media.mime || 'image/jpeg'
    }),
    media.fileName || 'animehot.jpg'
  )

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendPhoto`,
    {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS)
    }
  )

  const payload = await response.json().catch(() => null)
  if (!response.ok || payload?.ok !== true) {
    throw new Error(botApiErrorText(payload, response.status))
  }

  const photos = Array.isArray(payload?.result?.photo)
    ? payload.result.photo
    : []
  const fileId = clean(photos.at(-1)?.file_id)
  const messageId = Number(payload?.result?.message_id || 0)

  if (!fileId) {
    throw new Error('ANIMEHOT_GUEST_FILE_ID_EMPTY')
  }

  return {
    fileId,
    chatId: ownerId,
    messageId
  }
}

async function deleteTempBotPhoto(manager, uploaded) {
  if (!manager?.controlUI || !uploaded?.chatId || !uploaded?.messageId) {
    return false
  }

  try {
    await manager.controlUI.call('deleteMessage', {
      chat_id: uploaded.chatId,
      message_id: uploaded.messageId
    })
    return true
  } catch {
    return false
  }
}

async function sendGuestRichPhoto({
  client,
  msg,
  self,
  manager,
  rich,
  media
}) {
  if (
    !manager ||
    typeof manager._sendGuestBridge !== 'function' ||
    manager.controlBotSupportsGuest !== true ||
    !manager?.controlUI?.token
  ) {
    return false
  }

  const ownerId = Number(self?.id || 0)
  if (!ownerId) return false

  // Hindari upload sementara kalau core sudah tahu chat ini tidak cocok untuk Guest.
  if (
    typeof manager._guestCanTry === 'function' &&
    !manager._guestCanTry(msg, ownerId)
  ) {
    return false
  }

  let uploaded = null
  let payloadKey = ''

  try {
    // InputRichMessageContent pada Guest/Inline hanya boleh memakai media yang
    // sudah pernah di-upload oleh BOT_TOKEN. Upload ini hanya staging untuk
    // mendapatkan file_id, lalu pesannya langsung dibersihkan.
    uploaded = await uploadPhotoToControlBot({
      manager,
      self,
      media
    })

    payloadKey = createRichPayload(
      ownerId,
      {
        html: resultHtml(rich),
        title: 'ANIME HOT',
        description: 'Anime Hot random.',
        media: [
          {
            id: 'animehot',
            media: {
              type: 'photo',
              media: uploaded.fileId
            }
          }
        ]
      },
      60_000
    )

    await manager._sendGuestBridge(
      client,
      msg,
      ownerId,
      `ubrichguest:${ownerId}:${payloadKey}`
    )

    return true
  } catch (error) {
    console.warn(
      '[ANIMEHOT GUEST FALLBACK]',
      error?.message || error
    )
    return false
  } finally {
    if (payloadKey) deleteRichPayload(payloadKey)
    if (uploaded) {
      await deleteTempBotPhoto(manager, uploaded).catch(() => {})
    }
  }
}

async function sendNativeRichPhoto({ client, msg, rich, media }) {
  if (typeof client?.sendRichMessage !== 'function') return false

  const html = resultHtml(rich)
  const params = {
    content: {
      type: 'html',
      content: html,
      attachments: {
        animehot: InputMedia.photo(media.buffer, {
          fileName: media.fileName || 'animehot.jpg',
          fileMime: media.mime || 'image/jpeg',
          fileSize: media.buffer.length
        })
      }
    },
    replyTo: msg.id
  }

  try {
    await client.sendRichMessage(msg.chat.id, params)
    return true
  } catch {
    try {
      await client.sendRichMessage(msg.chat.id, {
        ...params,
        content: {
          ...params.content,
          content: stripCustomEmoji(html)
        }
      })
      return true
    } catch {
      return false
    }
  }
}

async function sendPhotoCaptionFallback({ client, msg, media }) {
  await client.sendMedia(
    msg.chat.id,
    InputMedia.photo(media.buffer, {
      fileName: media.fileName || 'animehot.jpg',
      fileMime: media.mime || 'image/jpeg',
      fileSize: media.buffer.length
    }),
    {
      replyTo: msg.id,
      caption:
        '<b>🔥 ANIME HOT</b>\n\n' +
        '✨ Random picture for you.\n' +
        '<i>Ketik animehot lagi untuk gambar berikutnya.</i>',
      parseMode: 'html'
    }
  )

  return true
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('premium')} ANIME HOT</h1>
<p>${rich.emoji('sparkle')} Ambil <b>1 gambar anime random</b> setiap kali command dipakai.</p>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('module')} Command</th><td><code>${esc(prefix)}animehot</code></td></tr>
<tr><th>${rich.emoji('image')} Hasil</th><td><b>1 FOTO RANDOM</b></td></tr>
<tr><th>${rich.emoji('refresh')} Random</th><td><b>AKTIF</b></td></tr>
</table>
<blockquote>${rich.emoji('info')} Ketik command tanpa tambahan teks.</blockquote>
<footer>${rich.emoji('sparkle')} ANIME HOT • RANDOM DROP</footer>`.trim()
}

function resultHtml(rich) {
  return `
<figure>
<img src="tg://photo?id=animehot"/>
<figcaption>${rich.emoji('premium')} <b>ANIME HOT</b></figcaption>
</figure>
<h1>${rich.emoji('premium')} ANIME HOT</h1>
<p>${rich.emoji('sparkle')} Random anime pilihan untuk kamu.</p>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('image')} Media</th><td><b>PHOTO</b></td></tr>
<tr><th>${rich.emoji('refresh')} Mode</th><td><b>RANDOM</b></td></tr>
<tr><th>${rich.emoji('check')} Anti Sama</th><td><b>AKTIF</b></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>READY</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('sparkle')} NEXT DROP</summary>
<p>Ketik <b>animehot</b> lagi untuk mengambil gambar random berikutnya.</p>
</details>
<footer>${rich.emoji('premium')} ANIME HOT • RANDOM • MEYMELL</footer>`.trim()
}

function errorHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('cancel')} ANIME HOT</h1>
<p>${rich.emoji('time')} Gambar belum bisa diambil sekarang.</p>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('module')} Command</th><td><code>${esc(prefix)}animehot</code></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>COBA LAGI</b></td></tr>
</table>
<blockquote>${rich.emoji('refresh')} Ulangi command beberapa saat lagi.</blockquote>`.trim()
}

export async function run({
  client,
  self,
  manager,
  prefix,
  rich,
  msg,
  rawArgs
}) {
  if (clean(rawArgs)) {
    return rich.reply(
      usageHtml(rich, prefix),
      {
        title: 'ANIME HOT',
        description: 'Command ini tidak memakai argumen.'
      }
    )
  }

  try {
    const bucket = String(msg?.chat?.id || 'global')
    const media = await fetchUniqueRandomImage(bucket)

    // Prioritas utama: kirim foto + Rich Message dalam satu pesan.
    const guestSent = await sendGuestRichPhoto({
      client,
      msg,
      self,
      manager,
      rich,
      media
    })

    if (guestSent) return true

    // Fallback Rich attachment, tetap satu pesan.
    const nativeRichSent = await sendNativeRichPhoto({
      client,
      msg,
      rich,
      media
    })

    if (nativeRichSent) return true

    // Fallback terakhir: satu foto + caption HTML.
    return sendPhotoCaptionFallback({
      client,
      msg,
      media
    })
  } catch (error) {
    console.error(
      '[ANIMEHOT ERROR]',
      error?.stack || error?.message || error
    )

    return rich.reply(
      errorHtml(rich, prefix),
      {
        title: 'ANIME HOT • Gagal',
        description: 'Belum bisa mengambil gambar saat ini.'
      }
    )
  }
}

export default function register({ registry }) {
  registry.register(
    ['animehot'],
    run,
    {
      title: meta.title,
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji,
      aliases: meta.aliases
    }
  )
}
