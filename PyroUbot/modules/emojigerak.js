import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'EMOJI GERAK',
  description: 'Ubah tepat 1 emoji menjadi animasi/GIF dan kirim hasilnya langsung.',
  usage: '{prefix}emojigerak <1 emoji>',
  category: 'Fun',
  emoji: 'premium',
  aliases: ['egif', 'emojigif', 'gifemoji']
}

const API_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.EMOJIGERAK_API_TIMEOUT_MS || 120000)
)

const MAX_RESULT_BYTES = Math.max(
  1024 * 1024,
  Number(process.env.EMOJIGERAK_MAX_RESULT_BYTES || 25 * 1024 * 1024)
)

const EXTRA_API_BASES = String(
  process.env.EMOJIGERAK_API_BASES || ''
)
  .split(',')
  .map((x) => x.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const API_BASES = [
  ...EXTRA_API_BASES,
  'https://api-faa.my.id/faa',
  'https://www.api-faa.my.id/faa'
]

function privateErr(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/<!doctype[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .replace(/<html[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180)
}

function splitGraphemes(input = '') {
  const text = String(input || '')
    .trim()
    .replace(/\s+/g, '')

  if (!text) return []

  try {
    if (
      typeof Intl !== 'undefined' &&
      typeof Intl.Segmenter === 'function'
    ) {
      const segmenter =
        new Intl.Segmenter(
          'id',
          {
            granularity:
              'grapheme'
          }
        )

      return [
        ...segmenter.segment(text)
      ]
        .map((item) =>
          item.segment
        )
        .filter(Boolean)
    }
  } catch {}

  return Array.from(text)
}

function looksLikeEmoji(value = '') {
  const text =
    String(value || '')

  if (!text) return false

  try {
    if (
      /\p{Extended_Pictographic}/u
        .test(text)
    ) {
      return true
    }

    if (
      /^[\p{Regional_Indicator}]{2}$/u
        .test(text)
    ) {
      return true
    }
  } catch {}

  // Keycap emoji: 1️⃣, #️⃣, *️⃣
  if (
    /^[0-9#*]\uFE0F?\u20E3$/u
      .test(text)
  ) {
    return true
  }

  return false
}

function getSingleEmoji(rawArgs = '') {
  const parts =
    splitGraphemes(rawArgs)

  if (parts.length !== 1) {
    throw new Error(
      'HANYA_SATU_EMOJI'
    )
  }

  const emoji =
    parts[0]

  if (!looksLikeEmoji(emoji)) {
    throw new Error(
      'INPUT_BUKAN_EMOJI'
    )
  }

  return emoji
}

function sniffMedia(
  buffer,
  contentType = ''
) {
  const type =
    String(
      contentType || ''
    ).toLowerCase()

  if (
    buffer?.length >= 6
  ) {
    const gif =
      buffer
        .subarray(0, 6)
        .toString('ascii')

    if (
      gif === 'GIF87a' ||
      gif === 'GIF89a'
    ) {
      return {
        kind: 'animation',
        ext: 'gif',
        mime: 'image/gif'
      }
    }
  }

  if (
    buffer?.length >= 12 &&
    buffer
      .subarray(4, 8)
      .toString('ascii') ===
      'ftyp'
  ) {
    return {
      kind: 'animation',
      ext: 'mp4',
      mime: 'video/mp4'
    }
  }

  if (
    buffer?.length >= 12 &&
    buffer
      .subarray(0, 4)
      .toString('ascii') ===
      'RIFF' &&
    buffer
      .subarray(8, 12)
      .toString('ascii') ===
      'WEBP'
  ) {
    return {
      kind: 'animation',
      ext: 'webp',
      mime: 'image/webp'
    }
  }

  if (
    buffer?.length >= 8 &&
    buffer
      .subarray(0, 8)
      .equals(
        Buffer.from([
          0x89, 0x50, 0x4e, 0x47,
          0x0d, 0x0a, 0x1a, 0x0a
        ])
      )
  ) {
    return {
      kind: 'photo',
      ext: 'png',
      mime: 'image/png'
    }
  }

  if (
    buffer?.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return {
      kind: 'photo',
      ext: 'jpg',
      mime: 'image/jpeg'
    }
  }

  if (
    type.includes('gif')
  ) {
    return {
      kind: 'animation',
      ext: 'gif',
      mime: 'image/gif'
    }
  }

  if (
    type.includes('mp4') ||
    type.includes('video/')
  ) {
    return {
      kind: 'animation',
      ext: 'mp4',
      mime:
        type.split(';')[0] ||
        'video/mp4'
    }
  }

  if (
    type.includes('webp')
  ) {
    return {
      kind: 'animation',
      ext: 'webp',
      mime: 'image/webp'
    }
  }

  if (
    type.includes('png')
  ) {
    return {
      kind: 'photo',
      ext: 'png',
      mime: 'image/png'
    }
  }

  if (
    type.includes('jpeg') ||
    type.includes('jpg')
  ) {
    return {
      kind: 'photo',
      ext: 'jpg',
      mime: 'image/jpeg'
    }
  }

  return {
    kind: 'document',
    ext: 'bin',
    mime:
      type.split(';')[0] ||
      'application/octet-stream'
  }
}

function findMediaUrl(
  value,
  depth = 0
) {
  if (
    depth > 8 ||
    value === null ||
    value === undefined
  ) {
    return ''
  }

  if (
    typeof value === 'string'
  ) {
    const text =
      value.trim()

    if (
      /^https?:\/\/\S+/i
        .test(text)
    ) {
      return text
    }

    const match =
      text.match(
        /https?:\/\/[^\s"'<>]+/i
      )

    return match?.[0] || ''
  }

  if (
    Array.isArray(value)
  ) {
    for (
      const item of value
    ) {
      const found =
        findMediaUrl(
          item,
          depth + 1
        )

      if (found) {
        return found
      }
    }

    return ''
  }

  if (
    typeof value === 'object'
  ) {
    const priority = [
      'result',
      'results',
      'gif',
      'animation',
      'video',
      'url',
      'image',
      'output',
      'media',
      'file',
      'data'
    ]

    for (
      const key of priority
    ) {
      if (
        !Object.prototype
          .hasOwnProperty
          .call(value, key)
      ) {
        continue
      }

      const found =
        findMediaUrl(
          value[key],
          depth + 1
        )

      if (found) {
        return found
      }
    }

    for (
      const item
      of Object.values(value)
    ) {
      const found =
        findMediaUrl(
          item,
          depth + 1
        )

      if (found) {
        return found
      }
    }
  }

  return ''
}

async function fetchMediaUrl(
  url
) {
  const response =
    await fetch(
      url,
      {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal:
          AbortSignal.timeout(
            API_TIMEOUT_MS
          ),
        headers: {
          Accept:
            'image/gif,video/mp4,image/webp,image/*,video/*,*/*',
          'Cache-Control':
            'no-cache',
          Pragma:
            'no-cache',
          'User-Agent':
            'Mozilla/5.0 RaraaUserbot/EmojiGerak'
        }
      }
    )

  if (!response.ok) {
    const error =
      new Error(
        `MEDIA_HTTP_${response.status}`
      )
    error.status =
      response.status
    throw error
  }

  const contentType =
    String(
      response.headers.get(
        'content-type'
      ) || ''
    ).toLowerCase()

  const buffer =
    Buffer.from(
      await response.arrayBuffer()
    )

  if (!buffer.length) {
    throw new Error(
      'MEDIA_EMPTY'
    )
  }

  if (
    buffer.length >
    MAX_RESULT_BYTES
  ) {
    throw new Error(
      'MEDIA_TOO_LARGE'
    )
  }

  return {
    buffer,
    ...sniffMedia(
      buffer,
      contentType
    )
  }
}

async function responseToMedia(
  response
) {
  const contentType =
    String(
      response.headers.get(
        'content-type'
      ) || ''
    ).toLowerCase()

  if (
    contentType.includes(
      'application/json'
    ) ||
    contentType.includes(
      '+json'
    ) ||
    contentType.includes(
      'text/json'
    )
  ) {
    const json =
      await response
        .json()
        .catch(() => null)

    const mediaUrl =
      findMediaUrl(json)

    if (!mediaUrl) {
      throw new Error(
        'JSON_MEDIA_NOT_FOUND'
      )
    }

    return fetchMediaUrl(
      mediaUrl
    )
  }

  const raw =
    Buffer.from(
      await response.arrayBuffer()
    )

  if (!raw.length) {
    throw new Error(
      'API_EMPTY_RESPONSE'
    )
  }

  if (
    raw.length >
    MAX_RESULT_BYTES
  ) {
    throw new Error(
      'RESULT_TOO_LARGE'
    )
  }

  const asText =
    raw.length < 8192
      ? raw
          .toString('utf8')
          .trim()
      : ''

  if (
    /^https?:\/\/\S+$/i
      .test(asText)
  ) {
    return fetchMediaUrl(
      asText
    )
  }

  if (
    asText.startsWith('{') ||
    asText.startsWith('[')
  ) {
    try {
      const json =
        JSON.parse(asText)

      const mediaUrl =
        findMediaUrl(json)

      if (mediaUrl) {
        return fetchMediaUrl(
          mediaUrl
        )
      }
    } catch {}
  }

  return {
    buffer: raw,
    ...sniffMedia(
      raw,
      contentType
    )
  }
}

function apiUrl(
  base,
  emoji
) {
  const url =
    new URL(
      `${base}/emojigerak`
    )

  url.searchParams.set(
    'emoji',
    emoji
  )

  return url.toString()
}

async function fetchEmojiAnimation(
  emoji
) {
  const errors = []

  for (
    const base
    of [...new Set(API_BASES)]
  ) {
    try {
      const response =
        await fetch(
          apiUrl(
            base,
            emoji
          ),
          {
            method: 'GET',
            redirect:
              'follow',
            cache:
              'no-store',
            signal:
              AbortSignal.timeout(
                API_TIMEOUT_MS
              ),
            headers: {
              Accept:
                'image/gif,video/mp4,image/webp,image/*,video/*,application/json,text/plain,*/*',
              'Cache-Control':
                'no-cache',
              Pragma:
                'no-cache',
              'User-Agent':
                'Mozilla/5.0 RaraaUserbot/EmojiGerak'
            }
          }
        )

      if (!response.ok) {
        const error =
          new Error(
            `API_HTTP_${response.status}`
          )

        error.status =
          response.status

        throw error
      }

      const media =
        await responseToMedia(
          response
        )

      if (!media?.buffer?.length) {
        throw new Error(
          'RESULT_EMPTY'
        )
      }

      return media
    } catch (error) {
      errors.push(
        `${base}:${privateErr(error)}`
      )
    }
  }

  const error =
    new Error(
      'EMOJIGERAK_PROVIDER_FAILED'
    )

  error.details =
    errors

  throw error
}

function inputMediaFor(
  media
) {
  const opts = {
    fileName:
      `emojigerak_${Date.now()}.${media.ext || 'gif'}`,
    fileMime:
      media.mime ||
      'image/gif'
  }

  // Endpoint emojigerak seharusnya menghasilkan animasi.
  // GIF / MP4 / animated WebP dikirim sebagai Telegram Animation,
  // BUKAN <figure><img> Rich Message.
  if (
    media.kind ===
    'animation'
  ) {
    return InputMedia.animation(
      media.buffer,
      opts
    )
  }

  if (
    media.kind ===
    'photo'
  ) {
    return InputMedia.photo(
      media.buffer,
      opts
    )
  }

  // Fallback terakhir tetap kirim file hasil API,
  // jangan sampai berubah menjadi <figure></figure>.
  return InputMedia.document(
    media.buffer,
    opts
  )
}

async function sendResult(
  client,
  msg,
  media
) {
  const input =
    inputMediaFor(media)

  // Polosan: tidak ada caption, tidak ada Rich success,
  // langsung hasil animasi/media saja.
  try {
    return await client.replyMedia(
      msg,
      input
    )
  } catch {}

  return client.sendMedia(
    msg.chat.id,
    input,
    {
      replyTo:
        msg.id
    }
  )
}

export async function run({
  client,
  msg,
  rawArgs
}) {
  let emoji

  try {
    emoji =
      getSingleEmoji(
        rawArgs
      )
  } catch {
    // Tidak kirim notif apa pun bila input kosong / lebih dari 1 / bukan emoji.
    return false
  }

  try {
    const media =
      await fetchEmojiAnimation(
        emoji
      )

    await sendResult(
      client,
      msg,
      media
    )

    return true
  } catch (error) {
    // Sesuai request: tidak ada notif error/success di chat.
    // Error tetap masuk console supaya bisa didiagnosa di panel.
    console.error(
      '[EMOJIGERAK ERROR]',
      privateErr(error),
      error?.details || ''
    )

    return false
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'emojigerak',
      'egif',
      'emojigif',
      'gifemoji'
    ],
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
