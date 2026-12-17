import { InputMedia } from '@mtcute/node'
import { registerMediaAction } from '../core/helpers/media-actions.js'


async function fetchImageBuffer(imageUrl = '', timeoutMs = 25000) {
  const response = await fetch(imageUrl, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'image/*,*/*',
      'User-Agent': 'CelineUserbot/Canvas'
    }
  })
  if (!response.ok) throw new Error(`IMAGE_HTTP_${response.status}`)
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length || buffer.length < 200) throw new Error('IMAGE_EMPTY')
  return buffer
}

async function sendResultPhoto(ctx, buffer, fileName = 'result.jpg') {
  const client =
    ctx.client ||
    ctx.conn ||
    ctx.self?.client ||
    (ctx.self && typeof ctx.self.sendMedia === 'function' ? ctx.self : null) ||
    ctx.tg ||
    null
  const msg = ctx.msg
  if (!client || !msg?.chat?.id || !buffer?.length) {
    console.error('[sendResultPhoto] missing client/msg/buffer', {
      hasClient: Boolean(client),
      hasMsg: Boolean(msg?.chat?.id),
      buf: buffer?.length || 0
    })
    return false
  }
  try {
    if (typeof client.sendMedia === 'function') {
      await client.sendMedia(
        msg.chat.id,
        InputMedia.photo(buffer, { fileName }),
        { replyTo: msg.id }
      )
      return true
    }
    if (typeof client.sendPhoto === 'function') {
      await client.sendPhoto(msg.chat.id, buffer, { replyTo: msg.id })
      return true
    }
    console.error('[sendResultPhoto] no sendMedia/sendPhoto on client')
    return false
  } catch (e) {
    console.error('[sendResultPhoto]', e?.message || e)
    return false
  }
}

export const meta = {
  title: 'QUOTED WINDOWS',
  description: 'Buat gambar quoted windows / windows media player dari text yang kamu kirim.',
  usage: '{prefix}quotedwindows <text>',
  category: 'Canvas',
  emoji: 'premium',
  aliases: ['quotedwindows', 'windows', 'quotedwind']
}

const API_BASE = String(
  process.env.QUOTED_WINDOWS_API ||
  'http://api.ikyyxd.my.id/canvas/iqw'
).trim()

const FETCH_TIMEOUT_MS = Math.max(
  5000,
  Number(process.env.QUOTED_WINDOWS_TIMEOUT_MS || 20000)
)

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function clean(value = '') {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

function errText(error) {
  return clean(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .slice(0, 220)
}

function buildImageUrl(text = '') {
  const endpoint = new URL(API_BASE)
  endpoint.searchParams.set('text', text)
  return endpoint.toString()
}

async function ensureImageOk(imageUrl = '') {
  const response = await fetch(imageUrl, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      Accept: 'image/*,*/*',
      'User-Agent': 'CelineUserbot/QuotedWindows'
    }
  })

  if (!response.ok) {
    throw new Error(`QUOTED_WINDOWS_HTTP_${response.status}`)
  }

  const contentType = String(response.headers.get('content-type') || '').toLowerCase()
  if (contentType && !contentType.startsWith('image/')) {
    throw new Error('QUOTED_WINDOWS_RESPONSE_BUKAN_GAMBAR')
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) {
    throw new Error('QUOTED_WINDOWS_IMAGE_EMPTY')
  }

  return true
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('rocket')} QUOTED WINDOWS</h1>
<p>${rich.emoji('sparkle')} Buat gambar <b>quoted windows / windows media player</b> dari text yang kamu kirim.</p>

<hr>

<table bordered striped>
<tr><th>${rich.emoji('code')} Command</th><td><code>${esc(prefix)}quotedwindows halo</code></td></tr>
<tr><th>${rich.emoji('tag')} Alias 1</th><td><code>${esc(prefix)}windows halo</code></td></tr>
<tr><th>${rich.emoji('tag')} Alias 2</th><td><code>${esc(prefix)}quotedwind halo</code></td></tr>
<tr><th>${rich.emoji('info')} Input</th><td><b>TEXT SAJA</b></td></tr>
<tr><th>${rich.emoji('check')} Output</th><td><b>Rich message + tombol AMBIL FOTO</b></td></tr>
</table>

<details open>
<summary>${rich.emoji('folder')} CONTOH PAKAI</summary>
<p><code>${esc(prefix)}quotedwindows halo</code></p>
<p><code>${esc(prefix)}windows celine open fast</code></p>
<p><code>${esc(prefix)}quotedwind userbot rich prem free</code></p>
</details>

<footer>${rich.emoji('check')} QUOTED WINDOWS • Celine Veyra</footer>`.trim()
}

function resultHtml(rich, text = '', imageUrl = '') {
  return `
<figure>
<img src="${esc(imageUrl)}"/>
<figcaption>${rich.emoji('star')} HASIL QUOTED WINDOWS</figcaption>
</figure>

<h1>${rich.emoji('rocket')} QUOTED WINDOWS</h1>
<p>${rich.emoji('check')} Foto hasil berhasil dibuat dan langsung digabung ke rich message.</p>

<hr>

<h2>${rich.emoji('info')} INFORMASI</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Text</th><td><b>${esc(text)}</b></td></tr>
<tr><th>${rich.emoji('module')} Model</th><td><b>Windows Media Player Quote</b></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>READY</b></td></tr>
</table>

<blockquote>${rich.emoji('sparkle')} Foto hasil sudah dikirim otomatis di atas.</blockquote>

<footer>${rich.emoji('check')} QUOTED WINDOWS • Celine Veyra</footer>`.trim()
}

function errorHtml(rich, prefix = '.', error = '') {
  return `
<h1>${rich.emoji('cancel')} QUOTED WINDOWS</h1>
<p>${rich.emoji('time')} Gagal membuat gambar quoted windows.</p>

<table bordered striped>
<tr><th>${rich.emoji('code')} Format</th><td><code>${esc(prefix)}quotedwindows halo</code></td></tr>
<tr><th>${rich.emoji('tag')} Alias</th><td><code>${esc(prefix)}windows halo</code> / <code>${esc(prefix)}quotedwind halo</code></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>

<footer>${rich.emoji('cancel')} QUOTED WINDOWS • FAILED</footer>`.trim()
}

export async function run({ client, self, msg, prefix, rich, rawArgs }) {
  const text = clean(rawArgs)

  if (!text) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'QUOTED WINDOWS',
      description: 'Masukkan text untuk dibuat jadi quoted windows.'
    })
  }

  if (text.length > 250) {
    return rich.reply(`
<h1>${rich.emoji('cancel')} QUOTED WINDOWS</h1>
<p>Text terlalu panjang.</p>
<table bordered striped>
<tr><th>${rich.emoji('user')} Maksimal</th><td><b>250 karakter</b></td></tr>
<tr><th>${rich.emoji('info')} Text kamu</th><td><code>${esc(String(text.length))} karakter</code></td></tr>
</table>
<footer>${rich.emoji('cancel')} QUOTED WINDOWS • LIMIT</footer>`.trim(), {
      title: 'QUOTED WINDOWS • Limit',
      description: 'Text terlalu panjang.'
    })
  }

  try {
    const imageUrl = buildImageUrl(text)
    await ensureImageOk(imageUrl)
    let photoBuf = null
    try { photoBuf = await fetchImageBuffer(imageUrl) } catch (e) {
      console.error('[QUOTED WINDOWS] download buffer', e?.message || e)
    }

    const callbackData = registerMediaAction({
      ownerId: self?.id,
      chatId: msg?.chat?.id,
      kind: 'photo',
      url: imageUrl,
      fileName: `quoted_windows_${Date.now()}.jpg`,
      mimeType: 'image/jpeg',
      label: `QuotedWindows ${text.slice(0, 32)}`
    })

    // Kirim foto asli dulu agar user langsung melihat hasil (bukan hanya teks rich)
    if (photoBuf) {
      await sendResultPhoto({ client: client || self?.client || self, self, msg }, photoBuf, `quoted_windows_${Date.now()}.jpg`)
    }

    return rich.reply(resultHtml(rich, text, imageUrl), {
      title: 'QUOTED WINDOWS',
      description: text.slice(0, 120),
      thumbnailUrl: imageUrl,
      replyMarkup: {
        inline_keyboard: [[
          rich.button('AMBIL FOTO', {
            callbackData,
            style: 'success',
            emoji: 'rocket'
          })
        ]]
      }
    })
  } catch (error) {
    console.error('[QUOTED WINDOWS ERROR]', error?.stack || error?.message || error)
    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'QUOTED WINDOWS • Gagal',
      description: 'Belum bisa membuat gambar sekarang.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['quotedwindows', 'windows', 'quotedwind'], run, {
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    aliases: meta.aliases
  })
}
