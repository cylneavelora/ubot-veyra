import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'COLONG',
  description: 'Salin media biasa dari pesan yang direply. Media 1x lihat, timer, ephemeral, atau protected tidak diproses.',
  usage: '{prefix}colong (reply media)',
  category: 'Tools',
  emoji: 'premium',
  aliases: ['copymedia']
}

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
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/<!doctype[\s\S]*/gi, '')
    .replace(/<html[\s\S]*/gi, '')
    .slice(0, 180)
}

async function notice(
  rich,
  text,
  {
    title = 'COLONG',
    icon = 'premium',
    description = ''
  } = {}
) {
  return rich.reply(`
<h2>${rich.emoji(icon)} ${esc(title)}</h2>
<blockquote><b>${esc(text)}</b></blockquote>`, {
    title,
    description:
      description || text
  })
}

async function getReply(
  client,
  msg
) {
  try {
    return await client.getReplyTo(
      msg
    )
  } catch {
    return null
  }
}

function hasEphemeralFlag(
  source
) {
  const media =
    source?.media || {}

  const raw =
    source?.raw || {}

  const rawMedia =
    raw?.media || {}

  const ttlValues = [
    media?.ttlSeconds,
    media?.ttl_seconds,
    rawMedia?.ttlSeconds,
    rawMedia?.ttl_seconds,
    source?.ttlPeriod,
    source?.ttl_period,
    raw?.ttlPeriod,
    raw?.ttl_period
  ]

  if (
    ttlValues.some(
      (value) =>
        Number(value || 0) > 0
    )
  ) {
    return true
  }

  return Boolean(
    media?.viewOnce ||
    media?.view_once ||
    media?.once ||
    rawMedia?.viewOnce ||
    rawMedia?.view_once ||
    rawMedia?.once ||
    source?.isEphemeral ||
    source?.ephemeral
  )
}

function isProtected(
  source
) {
  return Boolean(
    source?.isContentProtected ||
    source?.contentProtected ||
    source?.raw?.noforwards ||
    source?.raw?.noForwards
  )
}

function mediaInfo(
  media = {}
) {
  const type =
    String(
      media?.type ||
      media?.constructor?.name ||
      'document'
    ).toLowerCase()

  const mime =
    String(
      media?.mimeType ||
      media?.mime_type ||
      ''
    ).toLowerCase()

  const fileName =
    String(
      media?.fileName ||
      media?.file_name ||
      ''
    ).trim()

  let kind = 'document'

  if (
    type.includes('photo') ||
    mime.startsWith('image/')
  ) {
    kind = 'photo'
  } else if (
    type.includes('video') ||
    mime.startsWith('video/')
  ) {
    kind = 'video'
  } else if (
    type.includes('voice')
  ) {
    kind = 'voice'
  } else if (
    type.includes('audio') ||
    mime.startsWith('audio/')
  ) {
    kind = 'audio'
  } else if (
    type.includes('animation')
  ) {
    kind = 'animation'
  }

  const ext = (() => {
    const fromName =
      fileName.match(
        /\.([A-Za-z0-9]{1,8})$/
      )?.[1]

    if (fromName) {
      return fromName.toLowerCase()
    }

    if (mime.includes('jpeg')) return 'jpg'
    if (mime.includes('png')) return 'png'
    if (mime.includes('webp')) return 'webp'
    if (mime.includes('mp4')) return 'mp4'
    if (mime.includes('webm')) return 'webm'
    if (mime.includes('mpeg')) return 'mp3'
    if (mime.includes('ogg')) return 'ogg'

    return kind === 'photo'
      ? 'jpg'
      : kind === 'video'
        ? 'mp4'
        : 'bin'
  })()

  return {
    kind,
    mime:
      mime ||
      (
        kind === 'photo'
          ? 'image/jpeg'
          : kind === 'video'
            ? 'video/mp4'
            : 'application/octet-stream'
      ),
    fileName:
      fileName ||
      `colong_${Date.now()}.${ext}`
  }
}

function buildInputMedia(
  buffer,
  media
) {
  const info =
    mediaInfo(media)

  const opts = {
    fileName:
      info.fileName,
    fileMime:
      info.mime
  }

  if (
    info.kind === 'photo'
  ) {
    return InputMedia.photo(
      buffer,
      opts
    )
  }

  if (
    info.kind === 'video'
  ) {
    return InputMedia.video(
      buffer,
      opts
    )
  }

  if (
    info.kind === 'voice'
  ) {
    return InputMedia.voice(
      buffer,
      opts
    )
  }

  if (
    info.kind === 'audio'
  ) {
    return InputMedia.audio(
      buffer,
      opts
    )
  }

  if (
    info.kind === 'animation'
  ) {
    return InputMedia.animation(
      buffer,
      opts
    )
  }

  return InputMedia.document(
    buffer,
    opts
  )
}

async function copyNormalMedia(
  client,
  msg,
  source
) {
  // Jalur pertama: copy Telegram native agar tipe media/caption tetap rapi.
  if (
    typeof client?.sendCopy ===
    'function'
  ) {
    try {
      return await client.sendCopy({
        message:
          source,
        toChatId:
          msg.chat.id,
        replyTo:
          msg.id
      })
    } catch {}
  }

  // Fallback: download lalu upload ulang, hanya untuk media biasa.
  const bytes =
    await client.downloadAsBuffer(
      source.media
    )

  const buffer =
    Buffer.from(bytes)

  if (!buffer.length) {
    throw new Error(
      'MEDIA_EMPTY'
    )
  }

  const caption =
    String(
      source?.text ||
      source?.caption ||
      ''
    )

  return client.sendMedia(
    msg.chat.id,
    buildInputMedia(
      buffer,
      source.media
    ),
    {
      replyTo:
        msg.id,
      ...(caption
        ? {
            caption,
            parseMode:
              'html'
          }
        : {})
    }
  )
}

export async function run({
  client,
  msg,
  rich,
  prefix
}) {
  const source =
    await getReply(
      client,
      msg
    )

  if (
    !source ||
    !source.media
  ) {
    return rich.reply(`
<h2>${rich.emoji('warning')} COLONG • FORMAT</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Cara Pakai</th>
  <td>Reply media biasa lalu ketik <code>${esc(prefix)}colong</code></td>
</tr>
<tr>
  <th>${rich.emoji('image')} Support</th>
  <td><b>PHOTO • VIDEO • AUDIO • DOCUMENT BIASA</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Media 1x lihat, timer/self-destruct, ephemeral, atau protected tidak diproses.</blockquote>`, {
      title:
        'COLONG • FORMAT',
      description:
        'Reply media biasa.'
    })
  }

  if (
    hasEphemeralFlag(source) ||
    isProtected(source)
  ) {
    return rich.reply(`
<h2>${rich.emoji('lock')} COLONG • TIDAK DIDUKUNG</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('warning')} Media</th>
  <td><b>SEMENTARA / PROTECTED</b></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>TIDAK DISALIN</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Fitur ini hanya menyalin media biasa yang memang tersedia permanen di chat.</blockquote>`, {
      title:
        'COLONG • TIDAK DIDUKUNG',
      description:
        'Media sementara/protected tidak disalin.'
    })
  }

  await notice(
    rich,
    '⏰ Memproses...',
    {
      icon:
        'time'
    }
  )

  try {
    await copyNormalMedia(
      client,
      msg,
      source
    )

    return notice(
      rich,
      '📑 Berhasil mengambil media!',
      {
        title:
          'COLONG',
        icon:
          'success'
      }
    )
  } catch (error) {
    console.error(
      '[COLONG ERROR]',
      error
    )

    return rich.reply(`
<h2>${rich.emoji('cancel')} COLONG GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>FAILED</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Coba reply media biasa lain.</blockquote>`, {
      title:
        'COLONG GAGAL',
      description:
        errText(error)
    })
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'colong',
      'copymedia'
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
