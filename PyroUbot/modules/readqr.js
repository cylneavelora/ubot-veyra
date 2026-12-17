/**
 * .readqr — Baca isi QR dari foto (lokal sharp+jsQR)
 */
import sharp from 'sharp'
import jsQR from 'jsqr'
import { readQrFromImageBuffer } from '../core/helpers/qris-emv.js'

export const meta = {
  title: 'Read QR',
  description: 'Baca teks dari gambar QR Code.',
  usage: '{prefix}readqr (reply foto QR)',
  category: 'Tools',
  emoji: 'search',
  aliases: ['scanqr', 'bacaqr']
}

function esc(v=''){return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}

async function getReply(client, msg) {
  try { return await client.getReplyTo(msg) } catch { return null }
}

function isImage(m) {
  if (!m?.media) return false
  const t = String(m.media.type || '').toLowerCase()
  const mime = String(m.media.mimeType || m.media.mime_type || '').toLowerCase()
  return t === 'photo' || mime.startsWith('image/')
}

export async function execute(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  const replied = await getReply(client, msg)
  const target = (replied && isImage(replied)) ? replied : (isImage(msg) ? msg : null)
  if (!target) return client.sendText(msg.chat.id, `Reply foto QR lalu ketik ${prefix}readqr`, { replyTo: msg.id })
  try {
    const buf = Buffer.from(await client.downloadAsBuffer(target.media))
    let text = ''
    try { text = await readQrFromImageBuffer(buf) } catch {
      const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      const r = jsQR(new Uint8ClampedArray(data), info.width, info.height, { inversionAttempts: 'attemptBoth' })
      text = r?.data || ''
    }
    if (!text) throw new Error('QR tidak terbaca')
    const html = `<h2>📷 Read QR</h2>
<pre>${esc(text)}</pre>
<footer>${esc(process.env.WATERMARK_TEXT || 'Userbot by @celineveyra')}</footer>`
    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      return client.sendText(msg.chat.id, text.slice(0, 3500), { replyTo: msg.id })
    }
  } catch (e) {
    return client.sendText(msg.chat.id, `❌ ${String(e?.message || e).slice(0, 180)}`, { replyTo: msg.id })
  }
}

export default function register({ registry }) {
  if (registry.get('readqr')) return
  registry.register(['readqr','scanqr','bacaqr'], execute, {
    primary: 'readqr', title: meta.title, description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji, aliases: meta.aliases
  })
}
