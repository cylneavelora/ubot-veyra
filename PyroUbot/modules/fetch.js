/**
 * .fetch / .get — Ambil konten URL publik (aman, anti SSRF)
 */
import dns from 'node:dns/promises'
import net from 'node:net'
import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'Fetch URL',
  description: 'Unduh / preview konten dari URL publik.',
  usage: '{prefix}fetch <url>',
  category: 'Tools',
  emoji: 'link',
  aliases: ['get', 'wget']
}

const MAX_BYTES = 12 * 1024 * 1024
const MAX_TEXT = 3500

function privateV4(ip) {
  const [a, b] = ip.split('.').map(Number)
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224
}

async function assertPublic(urlStr) {
  const u = new URL(urlStr)
  if (!/^https?:$/.test(u.protocol)) throw new Error('Hanya http/https')
  const host = u.hostname
  if (host === 'localhost' || host.endsWith('.local')) throw new Error('Host lokal dilarang')
  let ips = []
  try {
    const r = await dns.lookup(host, { all: true })
    ips = r.map((x) => x.address)
  } catch {
    throw new Error('DNS gagal')
  }
  for (const ip of ips) {
    if (net.isIPv4(ip) && privateV4(ip)) throw new Error('IP privat dilarang')
    if (net.isIPv6(ip)) {
      const v = ip.toLowerCase()
      if (v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) throw new Error('IP privat dilarang')
    }
  }
  return u
}

export async function execute(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  const urlStr = String(ctx.rawArgs || '').trim().split(/\s+/)[0]
  if (!urlStr) return client.sendText(msg.chat.id, `Contoh: ${prefix}fetch https://example.com`, { replyTo: msg.id })
  try {
    const u = await assertPublic(urlStr)
    const res = await fetch(u.toString(), {
      redirect: 'follow',
      signal: AbortSignal.timeout(25000),
      headers: { 'User-Agent': 'CelineUbot-Fetch/1.0' }
    })
    const ctype = String(res.headers.get('content-type') || '')
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length > MAX_BYTES) throw new Error('File terlalu besar')
    if (/^image\//i.test(ctype)) {
      return client.sendMedia(msg.chat.id, InputMedia.photo(buf, { fileName: 'fetch.jpg' }), { replyTo: msg.id, caption: u.toString() })
    }
    if (/^video\//i.test(ctype)) {
      return client.sendMedia(msg.chat.id, InputMedia.video(buf, { fileName: 'fetch.mp4' }), { replyTo: msg.id, caption: u.toString() })
    }
    if (/^application\/(pdf|zip|octet)/i.test(ctype) || buf[0] === 0x25 && buf[1] === 0x50) {
      return client.sendMedia(msg.chat.id, InputMedia.document(buf, { fileName: 'fetch.bin' }), { replyTo: msg.id, caption: u.toString() })
    }
    const text = buf.toString('utf8').slice(0, MAX_TEXT)
    return client.sendText(msg.chat.id, `HTTP ${res.status} | ${ctype}\n\n${text}`, { replyTo: msg.id })
  } catch (e) {
    return client.sendText(msg.chat.id, `❌ ${String(e?.message || e).slice(0, 180)}`, { replyTo: msg.id })
  }
}

export default function register({ registry }) {
  if (registry.get('fetch')) return
  registry.register(['fetch', 'get', 'wget'], execute, {
    primary: 'fetch', title: meta.title, description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji, aliases: meta.aliases
  })
}
