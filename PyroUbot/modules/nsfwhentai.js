import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'NSFW / HENTAI',
  description: 'Kirim satu media random NSFW/HENTAI (foto, GIF, atau video).',
  usage: '{prefix}nsfw',
  category: 'Media',
  emoji: 'premium'
}

// ======================= PREMIUM EMOJI =======================
const PREMIUM = Object.freeze({
  topMedal: '6258291392116691626',
  topStar: '4936468614967460670',
  cap: '5424942942122964312',
  giftTop: '5280933624990955096',
  moon: '5267231541150369367',
  ghost: '5976451562229210124',
  glow: '5350830008665400761',
  mushroom: '5210694082019482951',
  thumbs1: '5350797680446567268',
  alphabet: '5211102980085932649',
  blackCat: '5211187127085198061',
  rice: '5188256863627535342',
  skullBottom: '5264872878255391549',
  puzzle: '5425077563577890102',
  alien: '6097933166008341599',
  grin: '5190715139699010788',
  starBtn: '5348425153397160578',
  candy: '5395471503603037530',
  thumbs2: '5463075238029848646',
  keyboard: '5190500356974472463',
  laugh: '6100521570998948264',
  mntb: '4956259055468282692',
  mntb1: '4972059574430335804',
  mntb2: '6035353718684129368',
  mntb3: '5805523262691611326',
  mntb4: '5474141032289441762',
  mntb5: '5467836213572424390',
  mntb6: '5416081784641168838',
  mntb7: '4956395910306202687',
  mntb8: '5228740817337727023'
})

// id premium + fallback unicode (dipakai kalau akun tidak Premium)
const EMOJI = Object.freeze({
  title:  { id: PREMIUM.topStar, fallback: '🎴' },
  type:   { id: PREMIUM.mntb1,   fallback: '🎞️' },
  res:    { id: PREMIUM.mntb2,   fallback: '📐' },
  size:   { id: PREMIUM.mntb3,   fallback: '💾' },
  lock:   { id: PREMIUM.ghost,   fallback: '🔒' },
  footer: { id: PREMIUM.glow,    fallback: '⚡' }
})

// ========================= KONFIGURASI ========================
const NSFW_ENABLED      = process.env.NSFW_ENABLED !== '0'   // '0' = matikan total
const TIMEOUT_MS        = Math.max(5000, Number(process.env.NSFW_TIMEOUT_MS || 30000))
const MAX_BYTES         = 20 * 1024 * 1024
const USE_SPOILER       = process.env.NSFW_SPOILER !== '0'   // blur sampai di-tap
const SOURCE_ROW        = process.env.NSFW_SOURCE_ROW === '1' // default: sembunyikan
const MAX_SOURCE_TRIES  = 6

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) CelineUserbot/NsfwImage'

// Tag yang bikin sumber langsung dilewati (jangan sampai lolos ke chat)
const BANNED_TAGS = new Set([
  'loli', 'lolicon', 'shota', 'shotacon', 'child', 'children', 'kids',
  'toddler', 'infant', 'baby', 'underage', 'minor', 'pedo', 'cub',
  'kindergarten', 'elementary_school', 'oppai_loli'
])

// ========================= SUMBER MEDIA =======================
// name hanya dipakai internal (TIDAK pernah dikirim ke chat / log).
const SOURCES = [
  { name: 's1', url: 'https://api.waifu.pics/nsfw/waifu', pick: (d) => d?.url },
  { name: 's2', url: 'https://api.waifu.pics/nsfw/neko',  pick: (d) => d?.url },
  { name: 's3', url: 'https://api.waifu.pics/nsfw/trap',  pick: (d) => d?.url },
  { name: 's4', url: 'https://api.purrbot.site/v2/img/nsfw/neko/gif',  pick: (d) => d?.link },
  { name: 's5', url: 'https://api.purrbot.site/v2/img/nsfw/neko/img',  pick: (d) => d?.link },
  { name: 's6', url: 'https://api.purrbot.site/v2/img/nsfw/waifu/gif', pick: (d) => d?.link },
  { name: 's7', url: 'https://api.purrbot.site/v2/img/nsfw/waifu/img', pick: (d) => d?.link },
  { name: 's8', url: 'https://nekobot.xyz/api/image?type=hentai',    pick: (d) => d?.message },
  { name: 's9', url: 'https://nekobot.xyz/api/image?type=hneko',     pick: (d) => d?.message },
  { name: 's10', url: 'https://nekobot.xyz/api/image?type=pgif',     pick: (d) => d?.message },
  { name: 's11', url: 'https://nekobot.xyz/api/image?type=hkitsune', pick: (d) => d?.message },
  {
    name: 's12',
    url: 'https://api.waifu.im/images?IsNsfw=True&IncludedTags=hentai&PageSize=1',
    pick: (d) => d?.items?.[0]?.url,
    tags: (d) => (d?.items?.[0]?.tags || []).map((t) => t?.slug || t?.name)
  },
  {
    name: 's13',
    url: 'https://konachan.net/post.json?limit=1&tags=rating:explicit+order:random+-loli+-shota+-child',
    pick: (d) => d?.[0]?.sample_url || d?.[0]?.file_url,
    tags: (d) => String(d?.[0]?.tags || '').split(' ')
  },
  {
    name: 's14',
    url: 'https://yande.re/post.json?limit=1&tags=rating:explicit+order:random+-loli+-shota+-child',
    pick: (d) => d?.[0]?.sample_url || d?.[0]?.file_url,
    tags: (d) => String(d?.[0]?.tags || '').split(' ')
  },
  {
    name: 's15',
    url: 'https://danbooru.donmai.us/posts.json?limit=1&tags=rating%3Aexplicit+order%3Arandom+-loli+-shota+-child',
    pick: (d) => d?.[0]?.large_file_url || d?.[0]?.file_url,
    tags: (d) => String(d?.[0]?.tag_string || '').split(' ')
  }
]

// ============================ HELPER ==========================
function errText(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220)
}

function withCacheBuster(url) {
  const joiner = url.includes('?') ? '&' : '?'
  return `${url}${joiner}_=${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function shuffle(list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function safeTags(extractor, data) {
  try {
    const tags = extractor ? extractor(data) : []
    return Array.isArray(tags)
      ? tags.map((t) => String(t || '').toLowerCase()).filter(Boolean)
      : []
  } catch {
    return []
  }
}

function hasBannedTag(tags) {
  return tags.some((tag) => {
    const clean = tag.trim()
    if (!clean) return false
    if (BANNED_TAGS.has(clean)) return true
    return clean.startsWith('loli') || clean.startsWith('shota')
  })
}

const EXT_MIME = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  webp: 'image/webp', avif: 'image/avif',
  gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm'
}

function extOf(url) {
  try {
    const clean = String(url).split('#')[0].split('?')[0]
    const match = clean.match(/\.([a-z0-9]+)$/i)
    return match ? match[1].toLowerCase() : ''
  } catch {
    return ''
  }
}

function normalizeMime(contentType, url) {
  const ct = String(contentType || '').split(';')[0].trim().toLowerCase()
  if (ct && ct !== 'application/octet-stream' && ct !== 'binary/octet-stream') return ct
  return EXT_MIME[extOf(url)] || ct || 'application/octet-stream'
}

function isStillImage(mime) {
  return ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif', 'image/bmp']
    .includes(mime)
}

function isAnimation(mime, url) {
  return mime === 'image/gif' || extOf(url) === 'gif'
}

function isVideo(mime, url) {
  return mime.startsWith('video/') || ['mp4', 'webm', 'mkv', 'mov'].includes(extOf(url))
}

function extFromMime(mime) {
  if (mime.includes('png')) return 'png'
  if (mime.includes('webp')) return 'webp'
  if (mime.includes('avif')) return 'avif'
  if (mime.includes('gif')) return 'gif'
  if (mime.includes('mp4')) return 'mp4'
  if (mime.includes('webm')) return 'webm'
  return 'jpg'
}

// Baca resolusi langsung dari header file (tanpa decode penuh)
function readDimensions(buf) {
  try {
    if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
    }
    if (buf.length > 10 && buf.slice(0, 3).toString('ascii') === 'GIF') {
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) }
    }
    if (
      buf.length > 30 &&
      buf.slice(0, 4).toString('ascii') === 'RIFF' &&
      buf.slice(8, 12).toString('ascii') === 'WEBP'
    ) {
      const fmt = buf.slice(12, 16).toString('ascii')
      if (fmt === 'VP8X') {
        return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) }
      }
      if (fmt === 'VP8 ') {
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
      }
      if (fmt === 'VP8L') {
        const bits = buf.readUInt32LE(21)
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
      }
    }
    if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      const SOF = new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf])
      let off = 2
      while (off + 9 < buf.length) {
        if (buf[off] !== 0xff) { off++; continue }
        const marker = buf[off + 1]
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          off += 2
          continue
        }
        const len = buf.readUInt16BE(off + 2)
        if (SOF.has(marker)) {
          return { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) }
        }
        off += 2 + len
      }
    }
  } catch {
    /* dimensi opsional */
  }
  return null
}

function humanSize(bytes) {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

// ===================== PREMIUM CAPTION ========================
function emojiTag(key) {
  const e = EMOJI[key]
  return `<emoji id="${e.id}">${e.fallback}</emoji>`
}

function stripTags(text) {
  return String(text)
    .replace(/<emoji id="\d+">([^<]*)<\/emoji>/g, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[^>]+>/g, '')
    .trim()
}

let parserRef
let parserLoaded = false

async function loadParser() {
  if (parserLoaded) return parserRef
  parserLoaded = true

  try {
    const mod = await import('@mtcute/html-parser')
    if (typeof mod?.thtml === 'function') parserRef = { fn: mod.thtml, kind: 'thtml' }
    else if (typeof mod?.html === 'function') parserRef = { fn: mod.html, kind: 'html' }
    else parserRef = null
  } catch {
    parserRef = null
  }

  return parserRef
}

function buildCaptionHtml(media) {
  let kind = 'Foto'
  if (isVideo(media.mime, media.url)) kind = 'Video'
  else if (isAnimation(media.mime, media.url)) kind = 'GIF'

  const lines = [
    `${emojiTag('title')} <b>RANDOM NSFW</b>`,
    '━━━━━━━━━━━━━━',
    `${emojiTag('type')} <b>Tipe</b>     : ${kind}`
  ]

  if (media.dimensions?.width && media.dimensions?.height) {
    lines.push(`${emojiTag('res')} <b>Resolusi</b> : ${media.dimensions.width}×${media.dimensions.height}`)
  }

  lines.push(`${emojiTag('size')} <b>Ukuran</b>   : ${humanSize(media.buffer.length)}`)

  if (SOURCE_ROW) lines.push(`${emojiTag('lock')} <b>Sumber</b>   : Privat`)

  lines.push('━━━━━━━━━━━━━━')
  lines.push(`${emojiTag('footer')} <b>${String(process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra')}</b>`)

  return lines.join('\n')
}

async function buildCaption(media) {
  const htmlString = buildCaptionHtml(media)
  const parser = await loadParser()

  if (parser) {
    try {
      const input = parser.kind === 'html'
        ? htmlString.replace(/\n/g, '<br>')
        : htmlString
      const out = parser.fn(input)

      if (out && typeof out === 'object' && typeof out.text === 'string') {
        if (!out.text.includes('<emoji')) return out
      }
    } catch (error) {
      console.error('[NSFW CAPTION]', errText(error))
    }
  }

  return stripTags(htmlString)
}

// ============================ FETCH ===========================
async function fetchJson(url) {
  const response = await fetch(withCacheBuster(url), {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json, text/plain, */*',
      'Cache-Control': 'no-cache'
    }
  })

  if (!response.ok) throw new Error(`SOURCE_HTTP_${response.status}`)

  const text = await response.text()
  if (!text || !text.trim()) throw new Error('SOURCE_EMPTY')

  try {
    return JSON.parse(text)
  } catch {
    throw new Error('SOURCE_BAD_JSON')
  }
}

async function fetchMedia(imageUrl) {
  let referer
  try {
    referer = new URL(imageUrl).origin + '/'
  } catch {
    referer = undefined
  }

  const response = await fetch(withCacheBuster(imageUrl), {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'image/avif,image/webp,image/apng,image/*,video/*,*/*;q=0.8',
      ...(referer ? { Referer: referer } : {}),
      'Cache-Control': 'no-cache'
    }
  })

  if (!response.ok) throw new Error(`IMAGE_HTTP_${response.status}`)

  const mime = normalizeMime(response.headers.get('content-type'), imageUrl)

  const known =
    mime.startsWith('image/') || mime.startsWith('video/') ||
    isVideo(mime, imageUrl) || isAnimation(mime, imageUrl)

  if (!known) throw new Error(`IMAGE_CONTENT_TYPE_${mime || 'UNKNOWN'}`)

  const buffer = Buffer.from(await response.arrayBuffer())

  if (!buffer.length) throw new Error('IMAGE_EMPTY')
  if (buffer.length > MAX_BYTES) throw new Error('IMAGE_TOO_LARGE')

  return {
    buffer,
    mime,
    url: imageUrl,
    fileName: `meymell_nsfw_${Date.now()}.${extFromMime(mime)}`,
    dimensions: readDimensions(buffer)
  }
}

async function fetchRandomNsfw() {
  const order = shuffle(SOURCES).slice(0, MAX_SOURCE_TRIES)
  let lastError = null

  for (const source of order) {
    try {
      const data = await fetchJson(source.url)

      if (hasBannedTag(safeTags(source.tags, data))) {
        lastError = new Error('SOURCE_BANNED_TAG')
        continue
      }

      const imageUrl = source.pick(data)
      if (!imageUrl || typeof imageUrl !== 'string') {
        lastError = new Error('SOURCE_NO_URL')
        continue
      }

      const media = await fetchMedia(imageUrl)
      return media
    } catch (error) {
      lastError = error
      // tanpa nama sumber & tanpa URL, biar tidak bocor ke log
      console.error('[NSFW SOURCE]', errText(error))
    }
  }

  throw lastError || new Error('ALL_SOURCES_FAILED')
}

// ============================ KIRIM ===========================
function buildMedia(media, { spoiler, caption }) {
  const params = {
    fileName: media.fileName,
    fileMime: media.mime,
    fileSize: media.buffer.length
  }

  if (spoiler) params.spoiler = true
  if (caption) params.caption = caption

  if (isVideo(media.mime, media.url)) return InputMedia.auto(media.buffer, params)
  if (isAnimation(media.mime, media.url)) return InputMedia.animation(media.buffer, params)
  if (isStillImage(media.mime)) return InputMedia.photo(media.buffer, params)

  return InputMedia.auto(media.buffer, params)
}

function spoilerUnsupported(error) {
  return /spoiler/i.test(errText(error))
}

function photoUnsupported(error) {
  const text = errText(error)
  return /media_invalid|mediainvalid|photo_invalid|photo_invalid_dimensions|file_type_invalid|webp|avif/i.test(text)
}

async function replyText(client, msg, text) {
  try {
    return await msg.replyText(text)
  } catch {
    try {
      return await client.sendText(msg.chat.id, text, { replyTo: msg.id })
    } catch {
      return null
    }
  }
}

async function sendImage(client, msg, media) {
  const caption = await buildCaption(media)

  const send = (spoiler) =>
    client.sendMedia(msg.chat.id, buildMedia(media, { spoiler, caption }), { replyTo: msg.id })

  try {
    return await send(USE_SPOILER)
  } catch (error) {
    // Versi mtcute lama mungkin belum dukung spoiler → kirim ulang tanpa spoiler
    if (USE_SPOILER && spoilerUnsupported(error)) {
      console.error('[NSFW SPOILER FALLBACK]', errText(error))
      try {
        return await send(false)
      } catch (retryError) {
        error = retryError
      }
    }

    // Format tidak didukung sebagai foto (mis. webp/avif) → pakai auto
    if (photoUnsupported(error)) {
      console.error('[NSFW PHOTO FALLBACK]', errText(error))

      const params = {
        fileName: media.fileName,
        fileMime: media.mime,
        fileSize: media.buffer.length
      }
      if (USE_SPOILER) params.spoiler = true
      if (caption) params.caption = caption

      return await client.sendMedia(
        msg.chat.id,
        InputMedia.auto(media.buffer, params),
        { replyTo: msg.id }
      )
    }

    throw error
  }
}

async function sendError(client, msg, prefix, error) {
  return replyText(
    client,
    msg,
    `NSFW Image gagal.\n` +
      `Coba lagi: ${prefix}nsfw\n` +
      `Error: ${errText(error)}`
  )
}

// ============================= RUN ============================
export async function run({ client, msg, prefix }) {
  try {
    if (!NSFW_ENABLED) {
      return replyText(client, msg, 'Fitur NSFW sedang dimatikan.')
    }

    const media = await fetchRandomNsfw()
    return await sendImage(client, msg, media)
  } catch (error) {
    console.error('[NSFW IMAGE ERROR]', errText(error))
    return sendError(client, msg, prefix, error)
  }
}

export default function register({ registry }) {
  registry.register(['nsfw', 'hentai'], run, {
    primary: 'nsfw',
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
