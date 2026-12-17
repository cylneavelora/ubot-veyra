/**
 * Media reply → Rich Message.
 *
 * Saat command dijalankan sebagai REPLY ke pesan yang berisi foto/video (GIF juga),
 * media tersebut diunduh lewat akun userbot, di-upload sekali ke Bot API (untuk dapat file_id),
 * lalu ditempel ke Rich Message sebagai:
 *    <figure><img src="tg://photo?id=ID"/></figure>   atau   <video src="tg://video?id=ID"></video>
 * dengan daftar `media` di payload (pola yang sama dengan modul waifu / promptvideo).
 * File sementara di chat bot langsung dihapus.
 */
import { config } from '../../config.js'

const MAX_PHOTO_BYTES = 10 * 1024 * 1024 // batas upload foto Bot API
const MAX_VIDEO_BYTES = 50 * 1024 * 1024 // batas upload video Bot API
const UPLOAD_TIMEOUT_MS = 60_000

const safeId = () => `rm${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** 'photo' | 'video' | null (tidak didukung: stiker, audio, dokumen biasa, dll) */
export function detectMediaKind(message) {
  const m = message?.media
  if (!m) return null
  const type = String(m.type || '').toLowerCase()
  const mime = String(m.mimeType || '').toLowerCase()
  if (type === 'photo') return 'photo'
  if (type === 'video') return 'video' // termasuk animasi/GIF (mp4)
  if (type === 'sticker' || type === 'voice' || type === 'audio') return null
  if (mime.startsWith('video/')) return 'video'
  if (/^image\/(jpeg|jpg|png)$/.test(mime)) return 'photo'
  return null
}

async function botApi(token, method, form) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS)
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(String(data?.description || `BOT_API_HTTP_${res.status}`).slice(0, 160))
  }
  return data.result
}

/**
 * @returns {Promise<null | {kind:'photo'|'video', id:string, html:string, media:object[]}>}
 *  null = reply tidak punya media yang didukung.
 *  melempar Error('MEDIA_...') untuk kegagalan nyata (terlalu besar, upload gagal).
 */
export async function prepareReplyMedia({ client, manager, self, replied }) {
  const kind = detectMediaKind(replied)
  if (!kind) return null

  const token = String(manager?.controlUI?.token || process.env.BOT_TOKEN || config.botToken || '').trim()
  if (!token) throw new Error('MEDIA_BOT_TOKEN_KOSONG')

  const limit = kind === 'photo' ? MAX_PHOTO_BYTES : MAX_VIDEO_BYTES
  const declared = Number(replied.media?.fileSize || 0)
  if (declared > limit) throw new Error(`MEDIA_TERLALU_BESAR (${(declared / 1048576).toFixed(1)} MB, maks ${limit / 1048576} MB)`)

  const buffer = Buffer.from(await client.downloadAsBuffer(replied.media))
  if (!buffer.length) throw new Error('MEDIA_KOSONG')
  if (buffer.length > limit) throw new Error(`MEDIA_TERLALU_BESAR (${(buffer.length / 1048576).toFixed(1)} MB, maks ${limit / 1048576} MB)`)

  // Upload sementara ke chat privat pemilik userbot (sama pola QRIS), lalu hapus.
  const targets = [...new Set([Number(self?.id || 0), Number(config.ownerId || 0)].filter(Boolean))]
  let lastError = null
  for (const chatId of targets) {
    try {
      const form = new FormData()
      form.append('chat_id', String(chatId))
      form.append('disable_notification', 'true')
      let sent
      if (kind === 'photo') {
        const mime = String(replied.media?.mimeType || 'image/jpeg')
        form.append('photo', new Blob([buffer], { type: mime }), `rich_${Date.now()}.${mime.includes('png') ? 'png' : 'jpg'}`)
        sent = await botApi(token, 'sendPhoto', form)
      } else {
        form.append('supports_streaming', 'true')
        form.append('video', new Blob([buffer], { type: 'video/mp4' }), `rich_${Date.now()}.mp4`)
        sent = await botApi(token, 'sendVideo', form)
      }

      const fileId = kind === 'photo'
        ? String((sent.photo || []).at(-1)?.file_id || '')
        : String(sent.video?.file_id || sent.animation?.file_id || sent.document?.file_id || '')
      if (sent?.message_id) {
        // hapus file sementara (best effort)
        const del = new FormData()
        del.append('chat_id', String(chatId))
        del.append('message_id', String(sent.message_id))
        botApi(token, 'deleteMessage', del).catch(() => {})
      }
      if (!fileId) throw new Error('MEDIA_FILE_ID_KOSONG')

      const id = safeId()
      if (kind === 'photo') {
        return {
          kind, id,
          html: `<figure><img src="tg://photo?id=${id}"/></figure>`,
          media: [{ id, media: { type: 'photo', media: fileId } }]
        }
      }
      const inputMedia = { type: 'video', media: fileId, supports_streaming: true }
      const v = sent.video || sent.animation || {}
      if (v.width > 0) inputMedia.width = v.width
      if (v.height > 0) inputMedia.height = v.height
      if (v.duration > 0) inputMedia.duration = v.duration
      return {
        kind, id,
        html: `<video src="tg://video?id=${id}"></video>`,
        media: [{ id, media: inputMedia }]
      }
    } catch (error) {
      lastError = error
      console.warn(`[RICH MEDIA] upload ke chat ${chatId} gagal: ${error?.message || error}`)
    }
  }
  throw new Error(`MEDIA_UPLOAD_GAGAL: ${String(lastError?.message || 'bot belum pernah di-/start oleh akun ini').slice(0, 120)}`)
}

/**
 * Upload BUFFER foto (hasil generate / canvas) ke Bot API → siap ditempel ke Rich Message.
 * Hasil: gambar + teks dalam SATU pesan (tanpa kirim foto terpisah).
 *
 * @returns {Promise<{id:string, html:string, media:object[], fileId:string}>}
 */
export async function prepareBufferPhoto({ manager, self, buffer, mime = 'image/jpeg', fileName = '' }) {
  if (!buffer?.length) throw new Error('MEDIA_KOSONG')
  if (buffer.length > MAX_PHOTO_BYTES) {
    throw new Error(`MEDIA_TERLALU_BESAR (${(buffer.length / 1048576).toFixed(1)} MB, maks ${MAX_PHOTO_BYTES / 1048576} MB)`)
  }

  const token = String(manager?.controlUI?.token || process.env.BOT_TOKEN || config.botToken || '').trim()
  if (!token) throw new Error('MEDIA_BOT_TOKEN_KOSONG')

  const type = String(mime || 'image/jpeg').toLowerCase().split(';')[0]
  const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg'
  const name = fileName || `rich_${Date.now()}.${ext}`

  const targets = [...new Set([Number(self?.id || 0), Number(config.ownerId || 0)].filter(Boolean))]
  let lastError = null
  for (const chatId of targets) {
    try {
      const form = new FormData()
      form.append('chat_id', String(chatId))
      form.append('disable_notification', 'true')
      form.append('photo', new Blob([buffer], { type }), name)
      const sent = await botApi(token, 'sendPhoto', form)
      const fileId = String((sent.photo || []).at(-1)?.file_id || '')
      if (sent?.message_id) {
        const del = new FormData()
        del.append('chat_id', String(chatId))
        del.append('message_id', String(sent.message_id))
        botApi(token, 'deleteMessage', del).catch(() => {})
      }
      if (!fileId) throw new Error('MEDIA_FILE_ID_KOSONG')
      const id = safeId()
      return {
        id,
        fileId,
        html: `<figure><img src="tg://photo?id=${id}"/></figure>`,
        media: [{ id, media: { type: 'photo', media: fileId } }]
      }
    } catch (error) {
      lastError = error
      console.warn(`[RICH PHOTO] upload ke chat ${chatId} gagal: ${error?.message || error}`)
    }
  }
  throw new Error(`MEDIA_UPLOAD_GAGAL: ${String(lastError?.message || 'bot belum pernah di-/start oleh akun ini').slice(0, 120)}`)
}
