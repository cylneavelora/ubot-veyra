import { InputMedia } from '@mtcute/node'
import { spawn } from 'node:child_process'
import { constants as FS_CONSTANTS } from 'node:fs'
import {
  access,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const meta = {
  title: 'Buat Stiker',
  description: 'Reply foto/video lalu langsung ubah menjadi stiker Telegram.',
  usage: '{prefix}s (reply foto/video)',
  category: 'Media',
  emoji: 'premium',
  aliases: ['sticker', 'stiker']
}

const MAX_INPUT_BYTES = Math.max(
  2 * 1024 * 1024,
  Number(
    process.env.STICKER_MAX_INPUT_BYTES ||
    50 * 1024 * 1024
  )
)

const STATIC_LIMIT = 500 * 1024
const VIDEO_LIMIT = 255 * 1024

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
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220)
}

function mediaMime(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    message?.media?.document?.mimeType ||
    message?.media?.document?.mime_type ||
    message?.document?.mimeType ||
    message?.document?.mime_type ||
    ''
  ).toLowerCase()
}

function detectKind(message) {
  const type = String(
    message?.media?.type ||
    ''
  ).toLowerCase()

  const mime = mediaMime(message)

  // Foto biasa / gambar sebagai document.
  if (
    type === 'photo' ||
    mime.startsWith('image/')
  ) {
    // GIF tetap dianggap video/animasi.
    if (mime === 'image/gif') return 'video'
    return 'image'
  }

  // Video / GIF / animation.
  if (
    type === 'video' ||
    type === 'animation' ||
    mime.startsWith('video/') ||
    mime === 'image/gif'
  ) {
    return 'video'
  }

  return ''
}

function inputExt(message, kind) {
  const mime = mediaMime(message)

  if (kind === 'image') {
    if (mime.includes('png')) return 'png'
    if (mime.includes('webp')) return 'webp'
    return 'jpg'
  }

  if (mime.includes('webm')) return 'webm'
  if (mime.includes('quicktime')) return 'mov'
  if (mime.includes('gif')) return 'gif'
  if (mime.includes('matroska')) return 'mkv'
  return 'mp4'
}

async function getReply(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

async function downloadReply(client, replied) {
  const buffer = Buffer.from(
    await client.downloadAsBuffer(replied.media)
  )

  if (!buffer.length) {
    throw new Error('MEDIA_EMPTY')
  }

  if (buffer.length > MAX_INPUT_BYTES) {
    throw new Error('MEDIA_TOO_LARGE')
  }

  return buffer
}

async function executable(filePath) {
  if (!filePath || typeof filePath !== 'string') return false
  try {
    await access(filePath, FS_CONSTANTS.X_OK)
    return true
  } catch {
    return false
  }
}

function canSpawn(command) {
  return new Promise((resolve) => {
    let settled = false
    const done = (ok) => {
      if (settled) return
      settled = true
      resolve(Boolean(ok))
    }

    let child
    try {
      child = spawn(command, ['-version'], {
        stdio: ['ignore', 'ignore', 'ignore']
      })
    } catch {
      return done(false)
    }

    const timer = setTimeout(() => {
      try { child.kill('SIGKILL') } catch {}
      done(false)
    }, 2500)
    timer.unref?.()

    child.once('error', () => {
      clearTimeout(timer)
      done(false)
    })
    child.once('close', (code) => {
      clearTimeout(timer)
      done(code === 0)
    })
  })
}

async function resolveFfmpeg() {
  const envPath = String(process.env.FFMPEG_PATH || '').trim()
  if (envPath) {
    if (await executable(envPath)) return envPath
    console.warn(`[STICKER] FFMPEG_PATH tidak executable: ${envPath}`)
  }

  // ffmpeg-static kadang berhasil di-import tetapi file binary-nya tidak
  // ter-download (mis. lifecycle/postinstall npm sempat gagal). Jangan langsung
  // spawn path mati karena hasilnya ENOENT seperti kasus di Pterodactyl.
  try {
    const mod = await import('ffmpeg-static')
    const value = String(mod?.default || mod || '').trim()
    if (value && await executable(value)) return value
  } catch {}

  // Fallback ke ffmpeg bawaan image/container bila tersedia.
  if (await canSpawn('ffmpeg')) return 'ffmpeg'

  const error = new Error(
    'FFMPEG_BINARY_NOT_FOUND: jalankan npm rebuild ffmpeg-static --foreground-scripts lalu restart server'
  )
  error.code = 'FFMPEG_BINARY_NOT_FOUND'
  throw error
}

function runProcess(command, args) {
  return new Promise((resolve, reject) => {
    let stderr = ''

    const child = spawn(
      command,
      args,
      {
        stdio: [
          'ignore',
          'ignore',
          'pipe'
        ]
      }
    )

    child.stderr?.on(
      'data',
      (chunk) => {
        stderr += String(chunk || '')

        if (stderr.length > 12000) {
          stderr = stderr.slice(-12000)
        }
      }
    )

    child.once(
      'error',
      reject
    )

    child.once(
      'close',
      (code) => {
        if (code === 0) {
          return resolve(true)
        }

        const detail =
          stderr
            .split('\n')
            .map(x => x.trim())
            .filter(Boolean)
            .slice(-3)
            .join(' | ')

        reject(
          new Error(
            detail ||
            `FFMPEG_EXIT_${code}`
          )
        )
      }
    )
  })
}

async function makeImageSticker(
  ffmpeg,
  inputPath,
  outputPath
) {
  const qualities = [82, 72, 60, 48]

  for (const quality of qualities) {
    await runProcess(
      ffmpeg,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        inputPath,
        '-vf',
        [
          'scale=512:512:force_original_aspect_ratio=decrease',
          'format=rgba',
          'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000'
        ].join(','),
        '-frames:v',
        '1',
        '-an',
        '-c:v',
        'libwebp',
        '-lossless',
        '0',
        '-q:v',
        String(quality),
        '-compression_level',
        '6',
        outputPath
      ]
    )

    const info = await stat(outputPath)

    if (info.size <= STATIC_LIMIT) {
      return info.size
    }
  }

  const info = await stat(outputPath)

  if (info.size > 512 * 1024) {
    throw new Error('STICKER_IMAGE_TOO_LARGE')
  }

  return info.size
}

async function encodeVideoSticker(
  ffmpeg,
  inputPath,
  outputPath,
  {
    seconds,
    bitrate,
    fps
  }
) {
  await runProcess(
    ffmpeg,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      inputPath,

      // Ambil bagian awal video saja.
      '-t',
      String(seconds),

      // Video sticker Telegram wajib tanpa audio.
      '-an',

      '-vf',
      [
        `fps=${fps}`,
        'scale=512:512:force_original_aspect_ratio=decrease',
        'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
        'format=yuva420p'
      ].join(','),

      // WEBM VP9 untuk video sticker.
      '-c:v',
      'libvpx-vp9',
      '-pix_fmt',
      'yuva420p',
      '-b:v',
      bitrate,
      '-maxrate',
      bitrate,
      '-bufsize',
      '700k',
      '-deadline',
      'good',
      '-cpu-used',
      '4',
      '-row-mt',
      '1',
      '-auto-alt-ref',
      '0',

      '-f',
      'webm',
      outputPath
    ]
  )

  return stat(outputPath)
}

async function makeVideoSticker(
  ffmpeg,
  inputPath,
  outputPath,
  seconds
) {
  // Makin lama durasinya, bitrate harus makin kecil supaya
  // tetap di bawah batas ukuran video sticker Telegram.
  const attempts =
    seconds > 3
      ? [
          ['300k', 24],
          ['240k', 22],
          ['190k', 20],
          ['150k', 18],
          ['120k', 15]
        ]
      : [
          ['430k', 30],
          ['350k', 26],
          ['280k', 24],
          ['220k', 20],
          ['170k', 18]
        ]

  let latest = null

  for (const [bitrate, fps] of attempts) {
    latest = await encodeVideoSticker(
      ffmpeg,
      inputPath,
      outputPath,
      {
        seconds,
        bitrate,
        fps
      }
    )

    if (latest.size <= VIDEO_LIMIT) {
      return latest.size
    }
  }

  if (
    latest &&
    latest.size <= 256 * 1024
  ) {
    return latest.size
  }

  throw new Error(
    'VIDEO_STICKER_TOO_LARGE'
  )
}

async function sendSticker(
  client,
  msg,
  replied,
  buffer,
  kind
) {
  const isVideo = kind === 'video'

  const media = InputMedia.sticker(
    buffer,
    {
      alt: '🙂',
      fileName:
        isVideo
          ? 'sticker.webm'
          : 'sticker.webp',
      fileMime:
        isVideo
          ? 'video/webm'
          : 'image/webp',
      fileSize: buffer.length
    }
  )

  return client.sendMedia(
    msg.chat.id,
    media,
    {
      // Hasil sticker membalas media asli yang direply.
      replyTo: replied.id
    }
  )
}

async function sendError(
  client,
  msg,
  prefix,
  error = null
) {
  const detail = error
    ? `\nError: ${errText(error)}`
    : ''

  try {
    return await msg.replyText(
      `Reply foto/video lalu ketik ${prefix}s${detail}`
    )
  } catch {
    try {
      return await client.sendText(
        msg.chat.id,
        `Reply foto/video lalu ketik ${prefix}s${detail}`,
        {
          replyTo: msg.id
        }
      )
    } catch {
      return null
    }
  }
}

export async function run({
  client,
  msg,
  prefix
}) {
  const replied =
    await getReply(
      client,
      msg
    )

  const kind =
    replied
      ? detectKind(replied)
      : ''

  if (
    !replied ||
    !kind
  ) {
    return sendError(
      client,
      msg,
      prefix
    )
  }

  const dir =
    await mkdtemp(
      join(
        tmpdir(),
        'celine-sticker-'
      )
    )

  try {
    const source =
      await downloadReply(
        client,
        replied
      )

    const ffmpeg =
      await resolveFfmpeg()

    const inputPath =
      join(
        dir,
        `input.${inputExt(replied, kind)}`
      )

    await writeFile(
      inputPath,
      source
    )

    // =========================
    // FOTO -> STATIC STICKER
    // =========================
    if (kind === 'image') {
      const outputPath =
        join(
          dir,
          'sticker.webp'
        )

      await makeImageSticker(
        ffmpeg,
        inputPath,
        outputPath
      )

      const result =
        await readFile(
          outputPath
        )

      // Tidak ada loading / notif berhasil.
      // Langsung kirim hasil sticker.
      return await sendSticker(
        client,
        msg,
        replied,
        result,
        'image'
      )
    }

    // =========================
    // VIDEO -> VIDEO STICKER
    // =========================
    const outputPath =
      join(
        dir,
        'sticker.webm'
      )

    // Sesuai request: coba gunakan maksimal 5 detik dulu.
    // Telegram pada beberapa DC/client masih membatasi video
    // sticker lebih ketat; bila 5 detik ditolak, fallback diam-diam
    // ke 3 detik supaya hasil tetap benar-benar menjadi sticker.
    try {
      await makeVideoSticker(
        ffmpeg,
        inputPath,
        outputPath,
        5
      )

      const result =
        await readFile(
          outputPath
        )

      return await sendSticker(
        client,
        msg,
        replied,
        result,
        'video'
      )
    } catch (firstError) {
      console.warn(
        '[STICKER VIDEO 5S FALLBACK]',
        errText(firstError)
      )

      await makeVideoSticker(
        ffmpeg,
        inputPath,
        outputPath,
        3
      )

      const result =
        await readFile(
          outputPath
        )

      return await sendSticker(
        client,
        msg,
        replied,
        result,
        'video'
      )
    }
  } catch (error) {
    console.error(
      '[BUAT STIKER ERROR]',
      error?.stack ||
      error?.message ||
      error
    )

    // Hanya error yang diberi notif.
    // Tidak ada notif proses / selesai / berhasil.
    return sendError(
      client,
      msg,
      prefix,
      error
    )
  } finally {
    await rm(
      dir,
      {
        recursive: true,
        force: true
      }
    ).catch(() => {})
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      's',
      'sticker',
      'stiker'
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
