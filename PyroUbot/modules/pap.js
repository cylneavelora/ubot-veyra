import { InputMedia } from '@mtcute/node'
import { createHash } from 'node:crypto'

export const meta = {
  title: 'PAP Acak',
  description: 'Kirim satu foto PAP acak dari API, berbeda dengan papayang.',
  category: 'Random',
  usage: '{prefix}pap',
  emoji: 'image'
}

const PHOTO_API = process.env.MEYMELL_PAP_API_URL || 'https://api.nexadev.my.id/api/random/pap'
const MAX_SIZE = 12 * 1024 * 1024
const recent = new Map()

function isImage(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (buffer.length >= 8 && buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return { ext:'png', mime:'image/png' }
  if (buffer.length >= 12 && buffer.toString('ascii',0,4)==='RIFF' && buffer.toString('ascii',8,12)==='WEBP') return { ext:'webp', mime:'image/webp' }
  return null
}

async function downloadPhoto() {
  // Beberapa provider mengirim gambar langsung, sebagian mengembalikan JSON berisi URL.
  let url = PHOTO_API
  for (let attempt=0; attempt<2; attempt++) {
    if (!/^https:\/\//i.test(url) || /(?:localhost|127\.0\.0\.1|\[::1\]|169\.254\.|192\.168\.|10\.\d+\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(url)) {
      throw new Error('API_UNSAFE_URL')
    }
    const response = await fetch(url, { signal: AbortSignal.timeout(25000), headers: { Accept: 'image/*,application/json', 'Cache-Control': 'no-cache' }, cache: 'no-store' })
    if (!response.ok) throw new Error(`API_HTTP_${response.status}`)
    if (Number(response.headers.get('content-length') || 0) > MAX_SIZE) throw new Error('PHOTO_TOO_LARGE')
    const chunks=[]; let total=0
    if (!response.body) throw new Error('API_EMPTY')
    for await (const chunk of response.body) {
      total += chunk.length
      if (total > MAX_SIZE) throw new Error('PHOTO_TOO_LARGE')
      chunks.push(Buffer.from(chunk))
    }
    const data=Buffer.concat(chunks)
    const image=isImage(data)
    if(image) return {data,...image,hash:createHash('sha256').update(data).digest('hex')}
    if(attempt===0 && (/json/i.test(response.headers.get('content-type')||'') || data.subarray(0,1).toString()==='{')) {
      let obj
      try{obj=JSON.parse(data.toString('utf8'))}catch{throw new Error('API_NOT_IMAGE')}
      const value=obj.result||obj.data||obj
      const next=typeof value==='string' ? value : value.url || value.image || value.imageUrl || value.image_url || value.src
      if(typeof next!=='string')throw new Error('API_NOT_IMAGE')
      url=next
      continue
    }
    throw new Error('API_NOT_IMAGE')
  }
  throw new Error('API_NOT_IMAGE')
}

export async function execute({ client, msg, self }) {
  try {
    if (msg?.chat?.id == null) throw new Error('Chat tidak ditemukan')
    let photo = null
    const id = String(self?.id || msg.chat.id)
    for (let i=0;i<3;i++) {
      const value = await downloadPhoto()
      photo ||= value
      if (value.hash !== recent.get(id)) { photo = value; break }
    }
    recent.set(id, photo.hash)
    if (recent.size > 300) recent.delete(recent.keys().next().value)
    return await client.sendMedia(msg.chat.id,
      InputMedia.photo(photo.data, { fileName: `pap_${Date.now()}.${photo.ext}`, fileMime: photo.mime }),
      { caption: '📸 Random PAP', replyTo: msg.id })
  } catch (error) {
    console.error('[PAP]', error?.message || error)
    const reason = String(error?.message || '').includes('API_HTTP_') ? 'Layanan foto sedang bermasalah.'
      : String(error?.message || '').includes('API_NOT_IMAGE') ? 'API tidak mengembalikan foto.'
      : 'Foto belum bisa diambil. Silakan coba lagi nanti.'
    if (typeof msg?.replyText === 'function') return msg.replyText('❌ ' + reason)
    return client.sendText(msg.chat.id, '❌ ' + reason, { replyTo: msg.id })
  }
}

export default function register({ registry }) {
  if (registry.get('pap')) return
  registry.register(['pap'], execute, { primary: 'pap', description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
