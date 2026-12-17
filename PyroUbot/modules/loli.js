import { createHash } from 'node:crypto'
import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'Random Anime Girl',
  description: 'Ambil 1 foto anime girl random langsung dari API setiap command dan kirim oleh akun userbot sendiri.',
  usage: '{prefix}animegirl',
  category: 'Fun',
  emoji: 'premium',
  aliases: ['anime', 'ceweanime']
}

const API_ENDPOINT = 'https://api-faa.my.id/faa/waifu'

const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.ANIMEGIRL_API_TIMEOUT_MS || 30000)
)

const RANDOM_ATTEMPTS = Math.max(
  2,
  Math.min(8, Number(process.env.ANIMEGIRL_RANDOM_ATTEMPTS || 5))
)

const STATE_KEY = Symbol.for('celine.animegirl.last-photo.v1')

if (!globalThis[STATE_KEY]) {
  globalThis[STATE_KEY] = {
    lastHash: new Map()
  }
}

const state = globalThis[STATE_KEY]

const sleep = (ms) =>
  new Promise((resolve) =>
    setTimeout(resolve, Math.max(0, Number(ms) || 0))
  )

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function errText(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[API]')
    .slice(0, 180)
}

function hashBuffer(buffer) {
  return createHash('sha256')
    .update(buffer)
    .digest('hex')
}

function sniffImage(buffer, contentType = '') {
  const type = String(contentType || '').toLowerCase()

  if (
    buffer?.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([
        0x89, 0x50, 0x4e, 0x47,
        0x0d, 0x0a, 0x1a, 0x0a
      ])
    )
  ) {
    return {
      mime: 'image/png',
      ext: 'png'
    }
  }

  if (
    buffer?.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return {
      mime: 'image/jpeg',
      ext: 'jpg'
    }
  }

  if (
    buffer?.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return {
      mime: 'image/webp',
      ext: 'webp'
    }
  }

  if (type.includes('png')) {
    return {
      mime: 'image/png',
      ext: 'png'
    }
  }

  if (type.includes('webp')) {
    return {
      mime: 'image/webp',
      ext: 'webp'
    }
  }

  if (
    type.includes('jpeg') ||
    type.includes('jpg')
  ) {
    return {
      mime: 'image/jpeg',
      ext: 'jpg'
    }
  }

  return null
}

function apiHeaders() {
  return {
    Accept:
      'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
    'Accept-Language':
      'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
    Referer: 'https://api-faa.my.id/',
    'User-Agent':
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ' +
      'AppleWebKit/605.1.15 (KHTML, like Gecko) ' +
      'Version/18.0 Mobile/15E148 Safari/604.1'
  }
}

async function fetchPhotoOnce() {
  // PENTING:
  // Selalu request endpoint ASLI persis.
  // Tidak ada ?t=, ?r=, ?_= atau cache-buster lain.
  const response = await fetch(
    API_ENDPOINT,
    {
      method: 'GET',
      signal:
        AbortSignal.timeout(
          API_TIMEOUT_MS
        ),
      redirect: 'follow',
      cache: 'no-store',
      headers: apiHeaders()
    }
  )

  if (!response.ok) {
    const error = new Error(
      `PHOTO_HTTP_${response.status}`
    )
    error.status = response.status
    throw error
  }

  const contentType = String(
    response.headers.get(
      'content-type'
    ) || ''
  ).toLowerCase()

  const buffer = Buffer.from(
    await response.arrayBuffer()
  )

  if (!buffer.length) {
    throw new Error('PHOTO_EMPTY')
  }

  const image =
    sniffImage(
      buffer,
      contentType
    )

  if (!image) {
    throw new Error(
      'API_RESPONSE_NOT_IMAGE'
    )
  }

  return {
    buffer,
    ...image,
    hash: hashBuffer(buffer)
  }
}

async function fetchRandomPhoto(userId) {
  const key = String(userId)
  const previousHash =
    state.lastHash.get(key) || ''

  let firstValid = null
  let lastError = null

  for (
    let attempt = 1;
    attempt <= RANDOM_ATTEMPTS;
    attempt++
  ) {
    try {
      // Setiap attempt BENAR-BENAR request API lagi.
      const photo =
        await fetchPhotoOnce()

      if (!firstValid) {
        firstValid = photo
      }

      // Kalau berbeda dari hasil terakhir,
      // langsung gunakan.
      if (
        !previousHash ||
        photo.hash !== previousHash
      ) {
        state.lastHash.set(
          key,
          photo.hash
        )

        return photo
      }

      // Provider kebetulan kasih foto sama.
      // Request ulang ke endpoint ASLI,
      // bukan menambah query param.
      if (
        attempt <
        RANDOM_ATTEMPTS
      ) {
        await sleep(
          450 +
          attempt * 180
        )
      }
    } catch (error) {
      lastError = error

      const status =
        Number(
          error?.status || 0
        )

      if (
        status === 429 ||
        status >= 500
      ) {
        await sleep(
          900 +
          attempt * 450
        )
      } else {
        await sleep(
          400 +
          attempt * 180
        )
      }
    }
  }

  // Jangan bikin fitur gagal cuma gara-gara
  // API mengembalikan foto yang sama berkali-kali.
  // Kalau ada minimal satu foto VALID, tetap kirim.
  if (firstValid) {
    state.lastHash.set(
      key,
      firstValid.hash
    )

    return firstValid
  }

  throw (
    lastError ||
    new Error(
      'PHOTO_NOT_AVAILABLE'
    )
  )
}

function stripCustomEmoji(html = '') {
  return String(html || '')
    .replace(
      /<tg-emoji\b[^>]*>/gi,
      ''
    )
    .replace(
      /<\/tg-emoji>/gi,
      ''
    )
}

function resultHtml(
  rich,
  self
) {
  const user =
    self?.username
      ? `<b>@${esc(self.username)}</b>`
      : `<code>${Number(self?.id || 0)}</code>`

  return `
<figure>
<img src="tg://photo?id=animegirl"/>
<figcaption>${rich.emoji('premium')} <b>RANDOM ANIME GIRL</b> • ${rich.emoji('sparkle')} <b>RANDOM PHOTO</b></figcaption>
</figure>

<h2>${rich.emoji('image')} ANIME GIRL RANDOM</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Userbot</th>
  <td>${user}</td>
</tr>
<tr>
  <th>${rich.emoji('image')} Foto</th>
  <td><b>1 FOTO RANDOM</b></td>
</tr>
<tr>
  <th>${rich.emoji('refresh')} Source</th>
  <td><b>FRESH API REQUEST</b></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>SUCCESS</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Setiap command melakukan request baru langsung ke API Pap Ayang.</blockquote>`
}

async function sendRichPhoto({
  client,
  msg,
  self,
  rich,
  photo
}) {
  if (
    typeof client?.sendRichMessage !==
    'function'
  ) {
    return false
  }

  const html =
    resultHtml(
      rich,
      self
    )

  const params = {
    content: {
      type: 'html',
      content: html,
      attachments: {
        animegirl:
          InputMedia.photo(
            photo.buffer,
            {
              fileName:
                `animegirl_${Date.now()}.${photo.ext}`,
              fileMime:
                photo.mime
            }
          )
      }
    },
    replyTo: msg.id
  }

  try {
    await client.sendRichMessage(
      msg.chat.id,
      params
    )

    return true
  } catch (firstError) {
    // Kalau akun biasa menolak custom emoji,
    // tetap pertahankan foto+text dalam satu Rich,
    // hanya emoji custom yang dilepas.
    try {
      await client.sendRichMessage(
        msg.chat.id,
        {
          ...params,
          content: {
            ...params.content,
            content:
              stripCustomEmoji(
                html
              )
          }
        }
      )

      return true
    } catch {
      return false
    }
  }
}

async function sendPhotoFallback({
  client,
  msg,
  rich,
  photo
}) {
  // Fallback paling sederhana dan stabil:
  // tetap satu pesan foto + caption.
  await client.sendMedia(
    msg.chat.id,
    InputMedia.photo(
      photo.buffer,
      {
        fileName:
          `animegirl_${Date.now()}.${photo.ext}`,
        fileMime:
          photo.mime
      }
    ),
    {
      replyTo: msg.id,
      caption:
        `<b>RANDOM ANIME GIRL</b>\n\n` +
        `📷 <b>1 FOTO RANDOM</b>\n` +
        `🔄 <b>FRESH API REQUEST</b>`,
      parseMode: 'html'
    }
  )

  return true
}

export async function run({
  client,
  msg,
  self,
  prefix,
  rich
}) {
  try {
    const photo =
      await fetchRandomPhoto(
        self.id
      )

    // Jalur utama:
    // foto + Rich text satu message.
    const richSent =
      await sendRichPhoto({
        client,
        msg,
        self,
        rich,
        photo
      })

    if (richSent) {
      return true
    }

    // Jangan error hanya karena Rich attachment
    // tidak didukung runtime/account tertentu.
    await sendPhotoFallback({
      client,
      msg,
      rich,
      photo
    })

    return true
  } catch (error) {
    console.error(
      '[ANIMEGIRL ERROR]',
      error
    )

    return rich.reply(`
<h2>${rich.emoji('cancel')} ANIME GIRL GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}animegirl</code> / <code>${esc(prefix)}anime</code></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>API TIDAK MEMBERIKAN FOTO</b></td>
</tr>
</table>

<blockquote>${rich.emoji('time')} Request sudah dikirim langsung ke API Pap Ayang tanpa parameter tambahan. Coba lagi jika provider sedang mengalami gangguan.</blockquote>`, {
      title:
        'Anime Girl Gagal',
      description:
        errText(error)
    })
  }
}

export default function register({
  registry
}) {
  registry.register(
    ['animegirl', 'anime', 'ceweanime'],
    run,
    {
      description:
        meta.description,
      usage:
        meta.usage,
      category:
        meta.category,
      emoji:
        meta.emoji
    }
  )
}
