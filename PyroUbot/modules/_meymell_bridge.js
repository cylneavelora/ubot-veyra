import { InputMedia } from '@mtcute/node'

// Hanya pendukung modul baru. Tidak mendaftarkan command apa pun.
export const meta = { title: 'Internal Helper', hidden: true }

const API_BASES = { faa: 'https://api-faa.my.id', deline: 'https://api.deline.web.id' }
globalThis.APIs ||= { ...API_BASES }
globalThis.APIs.faa ||= API_BASES.faa
globalThis.APIs.deline ||= API_BASES.deline
globalThis.wait ||= '⏳ Sedang diproses...'
globalThis.eror ||= '❌ Tidak dapat memproses permintaan.'

const MAX_BYTES = 18 * 1024 * 1024
const readable = (value) => typeof value === 'string' ? value : value == null ? '' : value instanceof Error ? value.message : JSON.stringify(value)
const clean = (value) => readable(value).replace(/\*(.*?)\*/gs, '$1').replace(/_(.*?)_/gs, '$1')

async function reply(ctx, text) {
  const content = clean(text).trim()
  if (!content) return
  const chat = ctx.msg?.chat?.id
  if (chat == null) throw new Error('Chat Telegram tidak tersedia')
  const pieces = content.match(/[\s\S]{1,3700}/g) || []
  let last
  for (const item of pieces) {
    if (typeof ctx.client?.sendText === 'function') last = await ctx.client.sendText(chat, item, { replyTo: ctx.msg?.id })
    else if (typeof ctx.msg?.replyText === 'function') last = await ctx.msg.replyText(item)
    else throw new Error('Telegram tidak mendukung pengiriman teks')
  }
  return last
}

async function downloadLimited(url) {
  if (!/^https:\/\//i.test(url)) throw new Error('URL media harus HTTPS')
  const res = await fetch(url, { signal: AbortSignal.timeout(25000), redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  if (Number(res.headers.get('content-length') || 0) > MAX_BYTES) throw new Error('Ukuran media melebihi 18 MB')
  const chunks = []
  let length = 0
  if (!res.body) return Buffer.from(await res.arrayBuffer())
  for await (const chunk of res.body) {
    length += chunk.length
    if (length > MAX_BYTES) { await res.body.cancel().catch(() => {}); throw new Error('Ukuran media melebihi 18 MB') }
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

async function media(ctx, type, item, filename = '', caption = '') {
  const chat = ctx.msg?.chat?.id
  if (chat == null) throw new Error('Chat Telegram tidak tersedia')
  let value = item?.url || item
  if (typeof value === 'string' && /^https?:\/\//i.test(value)) value = await downloadLimited(value)
  if (value instanceof Uint8Array && !Buffer.isBuffer(value)) value = Buffer.from(value)
  if (!value || (Buffer.isBuffer(value) && !value.length)) throw new Error('Media kosong')
  const factories = {
    image: InputMedia.photo,
    video: InputMedia.video,
    audio: InputMedia.audio,
    document: InputMedia.document,
    sticker: InputMedia.document
  }
  const factory = factories[type]
  if (!factory) throw new Error(`Tipe media belum didukung: ${type}`)
  const options = { fileName: filename || `${type}.${type === 'image' ? 'jpg' : type === 'video' ? 'mp4' : type === 'audio' ? 'mp3' : 'bin'}` }
  if (type === 'audio') options.fileMime = 'audio/mpeg'
  return ctx.client.sendMedia(chat, factory(value, options), {
    replyTo: ctx.msg?.id,
    caption: clean(caption).slice(0, 900)
  })
}

async function makeFakeMessage(ctx) {
  let replied = null
  if (typeof ctx.client?.getReplyTo === 'function' && ctx.msg) {
    try { replied = await ctx.client.getReplyTo(ctx.msg) } catch { /* tanpa reply */ }
  }
  const quoted = replied ? {
    text: String(replied.text || replied.caption || ''),
    message: replied,
    mimetype: replied.media?.mimeType || '',
    msg: { mimetype: replied.media?.mimeType || '' },
    sender: replied.sender?.id,
    download: async () => {
      if (typeof ctx.client?.downloadMedia !== 'function') throw new Error('Pengunduhan media tidak didukung')
      return ctx.client.downloadMedia(replied.media)
    }
  } : null
  return {
    chat: ctx.msg?.chat?.id,
    id: ctx.msg?.id,
    sender: ctx.msg?.sender?.id || ctx.self?.id,
    name: ctx.self?.displayName || ctx.self?.username || 'User',
    pushName: ctx.self?.displayName || ctx.self?.username || 'User',
    text: String(ctx.rawArgs || '').trim(),
    isGroup: /group|channel|supergroup/i.test(String(ctx.msg?.chat?.type || '')),
    isOwner: true,
    isAdmin: false,
    quoted,
    mentionedJid: [],
    react: async () => {},
    reply: message => reply(ctx, message)
  }
}

function makeConnection(ctx) {
  return {
    user: { jid: String(ctx.self?.id || '') },
    reply: (_chat, text) => reply(ctx, text),
    sendMessage: async (_chat, data = {}) => {
      if (typeof data === 'string') return reply(ctx, data)
      if (data?.react) return // Reaksi pada pesan berbeda antar versi MTcute.
      if (Object.prototype.hasOwnProperty.call(data, 'text')) return reply(ctx, data.text)
      for (const key of ['image', 'video', 'audio', 'document', 'sticker']) {
        if (data?.[key]) return media(ctx, key, data[key], data.fileName || '', data.caption || '')
      }
      throw new Error('Format pengiriman tidak didukung')
    },
    sendFile: (_chat, file, filename = '', caption = '') => {
      const key = String(filename || file || '').split('?')[0]
      const type = /\.(mp4|webm|mov)$/i.test(key) ? 'video'
        : /\.(mp3|wav|ogg|m4a|aac)$/i.test(key) ? 'audio'
        : /\.(pdf|zip|7z|txt|json|docx|xlsx)$/i.test(key) ? 'document'
        : 'image'
      return media(ctx, type, file, String(filename), caption)
    },
    getName: () => String(ctx.self?.displayName || ctx.self?.username || ctx.self?.id || 'User'),
    decodeJid: id => id,
  }
}

export async function runConvertedHandler(handler, ctx, options = {}) {
  const command = String(ctx.command || options.originalCommand || 'fitur').toLowerCase()
  if (typeof handler !== 'function') throw new Error(`Handler ${command} tidak tersedia`)
  const m = await makeFakeMessage(ctx)
  if (options.groupOnly && !m.isGroup) return reply(ctx, 'Perintah ini hanya untuk grup Telegram.')
  const text = String(ctx.rawArgs || '').trim()
  const args = Array.isArray(ctx.args) ? ctx.args : text.split(/\s+/).filter(Boolean)
  try {
    const result = await handler(m, {
      conn: makeConnection(ctx), text, args, command, usedPrefix: String(ctx.prefix || '.'),
      participants: [], groupMetadata: {}, isOwner: true, isAdmin: false, isROwner: true, isPrems: true,
      __dirname: process.cwd()
    })
    if (typeof result === 'string' && result.trim()) return reply(ctx, result)
    return result
  } catch (error) {
    const reason = String(error?.message || error || 'Kesalahan tidak diketahui')
      .replace(/(apikey|token|password)=[^\s&]+/gi, '$1=[TERSEMBUNYI]').slice(0, 240)
    console.error(`[MEYMELL:${command}]`, reason)
    return reply(ctx, `❌ ${command} gagal: ${reason}`)
  }
}
