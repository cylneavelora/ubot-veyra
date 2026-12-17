import { InputMedia } from '@mtcute/node'
import { run as runPlay, downloadAudio, finalizeAudio, sendAudioWithCover, ROHAN_KEY } from './play.js'

export const meta = {
  title: 'Music Rohan',
  description: 'Search & play musik, Pinterest, lirik, sticker, TikTok, YouTube (API Rohan).',
  usage: '{prefix}rohan',
  category: 'Music',
  emoji: 'search'
}

const env = (k, d = '') => String(process.env[k] ?? d).trim()
const base = () => (env('ROHAN_API_BASE') || 'https://rizkyrohan.ai.id').replace(/\/+$/, '')

// [command, judul, mode, kandidat nama endpoint]
// Nama endpoint bisa dipaksa lewat .env, contoh: ROHAN_EP_RSCPLAY=soundcloudplay
const MENUS = [
  ['rappleplay', 'Apple Music Play', 'audio', ['applemusicplay', 'applemusic-play', 'appleplay']],
  ['rapplesearch', 'Apple Music Search', 'list', ['applemusicsearch', 'applemusic-search', 'applesearch']],
  ['rpinterest', 'Pinterest Search', 'image', ['pinterestsearch', 'pinterest-search', 'pinterest']],
  ['rlyrics', 'Search Lyrics', 'lyrics', ['lyrics']],
  ['rscplay', 'SoundCloud Play', 'audio', ['soundcloudplay', 'soundcloud-play', 'scplay']],
  ['rscsearch', 'SoundCloud Search', 'list', ['soundcloudsearch', 'soundcloud-search', 'scsearch']],
  ['rspotifyplay', 'Spotify Play', 'audio', ['spotifyplay', 'spotify-play']],
  ['rspotify', 'Spotify Search', 'list', ['spotifysearch']],
  ['rsticker', 'Sticker Telegram Search', 'list', ['stickertelegramsearch', 'telegramsticker', 'stickersearch']],
  ['rtiktok', 'TikTok Search', 'list', ['tiktoksearch', 'tiktok-search', 'ttsearch']],
  ['rytplay', 'YT Play MP3', 'audio', ['ytplaymp3', 'ytplay', 'playmp3']],
  ['rytsearch', 'YT Search', 'list', ['ytsearch', 'yts', 'youtubesearch']]
]

const esc = (v = '') => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const isUrl = (v) => typeof v === 'string' && /^https?:\/\//i.test(v)

async function callApi(command, candidates, query) {
  const key = ROHAN_KEY
  const forced = env(`ROHAN_EP_${command.toUpperCase()}`)
  for (const name of forced ? [forced] : candidates) {
    const u = new URL(`${base()}/api/${name}`)
    for (const p of ['query', 'q', 'judul', 'text']) u.searchParams.set(p, query)
    u.searchParams.set('key', key)
    let res
    try { res = await fetch(u, { signal: AbortSignal.timeout(60000) }) } catch (e) {
      throw new Error(`API Rohan tidak merespons (${e?.name || 'network'})`)
    }
    if (res.status === 404) continue
    const type = res.headers.get('content-type') || ''
    if (/^audio\//i.test(type)) return { directUrl: u.toString() }
    let data
    try { data = await res.json() } catch { throw new Error(`Respons bukan JSON (HTTP ${res.status})`) }
    if (!res.ok || data?.status === false) throw new Error(String(data?.message || data?.msg || data?.error || `HTTP ${res.status}`))
    return data.data ?? data.result ?? data.results ?? data
  }
  throw new Error(`Endpoint tidak ditemukan. Cek nama di ${base()}/docs lalu isi ROHAN_EP_${command.toUpperCase()} di .env`)
}

// ── pembaca respons yang toleran ─────────────────────────────────────────────
function findList(v, depth = 0) {
  if (Array.isArray(v)) return v
  if (!v || typeof v !== 'object' || depth > 3) return null
  for (const x of Object.values(v)) { const l = findList(x, depth + 1); if (l?.length) return l }
  return null
}

function pick(obj, keys) {
  for (const k of keys) {
    const v = obj?.[k]
    if (typeof v === 'string' && v.trim()) return v.trim()
    if (typeof v === 'number') return String(v)
    if (v && typeof v === 'object') { const n = v.name || v.title || v.nickname; if (n) return String(n) }
  }
  return ''
}

function allUrls(v, key = '', out = [], depth = 0) {
  if (depth > 6 || v == null) return out
  if (isUrl(v)) out.push({ key, url: v })
  else if (typeof v === 'object') for (const [k, x] of Object.entries(v)) allUrls(x, Array.isArray(v) ? key : k, out, depth + 1)
  return out
}

const TITLE = ['title', 'name', 'judul', 'trackName', 'caption', 'desc']
const ARTIST = ['artist', 'artists', 'author', 'channel', 'uploader', 'owner', 'artistName']
const LINK = ['url', 'link', 'spotify_url', 'permalink_url', 'webpage_url', 'play', 'trackViewUrl']

async function sendList(ctx, title, data) {
  const items = (findList(data) || (data && typeof data === 'object' ? [data] : [])).slice(0, 8)
  const rows = items.map((it, i) => {
    const o = typeof it === 'string' ? { url: it } : it
    const link = pick(o, LINK) || allUrls(o)[0]?.url || ''
    const artist = pick(o, ARTIST)
    return `<p><b>${i + 1}. ${esc(pick(o, TITLE) || 'Hasil')}</b>${artist ? `\n${esc(artist)}` : ''}${isUrl(link) ? `\n${esc(link)}` : ''}</p>`
  })
  if (!rows.length) throw new Error('Tidak ada hasil')
  return ctx.rich.reply(`<h2>${ctx.rich.emoji('premium')} ${esc(title)}</h2>${rows.join('')}`, { title, description: title })
}

async function sendImages(ctx, data) {
  const urls = [...new Set(allUrls(data).filter((x) => /pinimg|\.(jpe?g|png|webp)(\?|$)|image|media/i.test(`${x.key} ${x.url}`)).map((x) => x.url))].slice(0, 5)
  let sent = 0
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) })
      if (!res.ok || !/^image\//i.test(res.headers.get('content-type') || '')) continue
      const buf = Buffer.from(await res.arrayBuffer())
      await ctx.client.sendMedia(ctx.msg.chat.id, InputMedia.photo(buf, { fileName: 'pin.jpg' }), { replyTo: ctx.msg.id })
      if (++sent >= 3) break
    } catch {}
  }
  if (!sent) throw new Error('Gambar tidak ditemukan')
}

async function sendPlay(ctx, title, data, query) {
  const info = (Array.isArray(data) ? data[0] : data) || {}
  const meta_ = info.metadata || info.info || info
  const found = data?.directUrl ? [{ key: 'audio', url: data.directUrl }] : allUrls(info)
  const hint = (x) => /download|audio|mp3|dl|stream|media/i.test(x.key) || /\.(mp3|m4a|ogg)(\?|$)/i.test(x.url)
  // semua link selain gambar / halaman YouTube-Spotify; yang paling mirip audio dicoba dulu
  const good = found
    .filter((x) => !/thumb|cover|image|artwork|avatar/i.test(x.key) && !/youtu\.?be|open\.spotify|\.(jpe?g|png|webp)(\?|$)/i.test(x.url))
    .sort((a, b) => Number(hint(b)) - Number(hint(a)))
  const cover = found.find((x) => /thumb|cover|image|artwork/i.test(x.key))?.url || ''
  let last = 'Link audio tidak ada di respons'
  for (const { url } of good.slice(0, 3)) {
    try {
      const audio = await finalizeAudio(await downloadAudio(url), 0)
      const track = {
        title: pick(meta_, TITLE) || query,
        artist: pick(meta_, ARTIST) || title,
        duration: audio.duration,
        ext: audio.ext,
        coverUrl: cover
      }
      return await sendAudioWithCover(ctx.client, ctx.msg, track, { buffer: audio.buffer, contentType: audio.mime })
    } catch (e) { last = String(e?.message || e) }
  }
  throw new Error(last)
}

function sendLyrics(ctx, data) {
  const o = (Array.isArray(data) ? data[0] : data) || {}
  const text = typeof data === 'string' ? data : pick(o, ['lyrics', 'lirik', 'lyric', 'plainLyrics'])
  if (!text) throw new Error('Lirik tidak ditemukan')
  return ctx.rich.reply(`<h2>${ctx.rich.emoji('premium')} ${esc(pick(o, TITLE) || 'Lirik')}</h2><p>${esc(text.slice(0, 3500))}</p>`, { title: 'Lirik', description: 'Search Lyrics' })
}

// .rohantes → tampilkan jawaban asli API Rohan (key disensor) untuk mencari penyebab error
async function diagnose(ctx) {
  const q = String(ctx.rawArgs || '').trim() || 'about you'
  const tests = [
    ['ytdl', { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', type: 'Audio' }],
    ['spotifyplay', { query: q }]
  ]
  await ctx.client.sendText(ctx.msg.chat.id, 'Sedang mengetes API Rohan...', { replyTo: ctx.msg.id })
  for (const [name, params] of tests) {
    const u = new URL(`${base()}/api/${name}`)
    for (const [k, v] of Object.entries({ ...params, key: ROHAN_KEY })) u.searchParams.set(k, v)
    let out
    try {
      const res = await fetch(u, { signal: AbortSignal.timeout(60000) })
      const type = res.headers.get('content-type') || ''
      out = `HTTP ${res.status} ${type}\n${/json|text/i.test(type) ? (await res.text()).slice(0, 1200) : '(bukan teks)'}`
    } catch (e) { out = String(e?.message || e) }
    await ctx.client.sendText(ctx.msg.chat.id, `/api/${name}\n${out.replaceAll(ROHAN_KEY, '***')}`, { replyTo: ctx.msg.id })
  }
}

export default function register({ registry }) {
  const reply = (ctx, html, title) => ctx.rich.reply(html, { title, description: title })
  registry.register('rohantes', diagnose, { primary: 'rohantes', description: 'Tes koneksi API Rohan', category: meta.category, emoji: meta.emoji, usage: '{prefix}rohantes' })

  registry.register('rohan', (ctx) => reply(ctx,
    `<h2>${ctx.rich.emoji('premium')} MENU ROHAN</h2>${MENUS.map(([c, t]) => `<p><code>${esc(ctx.prefix)}${c}</code> - ${esc(t)}</p>`).join('')}`,
    'Menu Rohan'), { primary: 'rohan', description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })

  for (const [command, title, mode, candidates] of MENUS) {
    registry.register(command, async (ctx) => {
      const query = String(ctx.rawArgs || '').trim()
      if (!query) return reply(ctx, `<h2>${esc(title)}</h2><p>Contoh: <code>${esc(ctx.prefix)}${command} kata kunci</code></p>`, title)
      // YT Play = cari di YouTube lalu Rohan ytdl (type=Audio), sama dengan mesin .play
      if (command === 'rytplay') return runPlay(ctx)
      try {
        const what = mode === 'audio' || mode === 'list' && /music|spotify|soundcloud/i.test(title) ? 'musik' : mode === 'image' ? 'gambar' : mode === 'lyrics' ? 'lirik' : /sticker/i.test(title) ? 'sticker' : 'video'
        await reply(ctx, `<h2>${ctx.rich.emoji('refresh')} SEDANG MENCARI ${what.toUpperCase()}...</h2><p><code>${esc(query)}</code></p><p>Tunggu sebentar ya.</p>`, `Mencari ${what}...`).catch(() => {})
        const data = await callApi(command, candidates, query)
        if (mode === 'audio') return await sendPlay(ctx, title, data, query)
        if (mode === 'image') return await sendImages(ctx, data)
        if (mode === 'lyrics') return await sendLyrics(ctx, data)
        return await sendList(ctx, title, data)
      } catch (e) {
        // jangan pernah menampilkan API key di pesan error
        const msg = String(e?.message || e).replaceAll(ROHAN_KEY, '***').slice(0, 300)
        // Play gagal di API Rohan → jangan berhenti, coba lewat mesin .play (sumber YouTube)
        if (mode === 'audio') return runPlay(ctx)
        const html = `<h2>${ctx.rich.emoji('cancel')} ${esc(title)} GAGAL</h2><p><code>${esc(msg)}</code></p>`
        return reply(ctx, html, title).catch(() => ctx.client.sendText(ctx.msg.chat.id, `${title} gagal: ${msg}`, { replyTo: ctx.msg.id }))
      }
    }, { primary: command, description: title, category: meta.category, emoji: meta.emoji, usage: `{prefix}${command} <kata kunci>` })
  }
}
