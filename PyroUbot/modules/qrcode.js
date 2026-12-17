import { InputMedia } from '@mtcute/node'
export const meta = { title: 'QR Code', description: 'Buat gambar QR Code dari teks.', usage: '{prefix}qrcode <teks>', category: 'Tools', emoji: 'image' }
export async function execute({ client, msg, rawArgs, prefix }) {
  const value = String(rawArgs || '').trim()
  if (!value) return client.sendText(msg.chat.id, 'Contoh: '+prefix+'qrcode contoh123', { replyTo:msg.id })
  if (value.length > 800) return client.sendText(msg.chat.id, 'Teks terlalu panjang (maksimal 800 karakter).', { replyTo:msg.id })
  try {
    const url = 'https://quickchart.io/qr?size=400&text='+encodeURIComponent(value)
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
    if (!response.ok) throw new Error('HTTP '+response.status)
    const len = Number(response.headers.get('content-length') || 0)
    if (len > 6 * 1024 * 1024) throw new Error('Gambar terlalu besar')
    const bytes = Buffer.from(await response.arrayBuffer())
    if (bytes.length < 10 || bytes.length > 6 * 1024 * 1024) throw new Error('Gambar tidak valid')
    if (!(bytes[0] === 0x89 && bytes[1] === 0x50) && !(bytes[0]===0xff && bytes[1]===0xd8)) throw new Error('API tidak mengembalikan gambar')
    return client.sendMedia(msg.chat.id, InputMedia.photo(bytes, { fileName:'qrcode.png' }), { caption:'QR Code: '+value.slice(0,500), replyTo:msg.id })
  } catch (error) {
    console.error('[qrcode]',error?.message || error)
    return client.sendText(msg.chat.id,'❌ Gagal membuat QR Code. Coba lagi nanti.',{ replyTo:msg.id })
  }
}

export default function register({ registry }) {
  if (registry.get('qrcode')) return
  registry.register(['qrcode'], execute, { primary: 'qrcode', description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
