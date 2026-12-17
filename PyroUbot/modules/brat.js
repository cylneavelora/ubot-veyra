import { InputMedia } from '@mtcute/node'
import { spawn } from 'node:child_process'
import {
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const meta = {
  title: 'Generate Brat',
  description: 'Ubah teks menjadi gambar BRAT lalu kirim otomatis sebagai stiker.',
  usage: '{prefix}brat <teks>',
  category: 'Fun',
  emoji: 'premium',
  aliases: ['generatebrat']
}

const API_URL = 'https://api-faa.my.id/faa/brat'
const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.BRAT_API_TIMEOUT_MS || 45000)
)

const RESULT_MAX_BYTES = Math.max(
  512 * 1024,
  Number(process.env.BRAT_RESULT_MAX_BYTES || 15 * 1024 * 1024)
)

const STICKER_LIMIT = 500 * 1024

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
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220)
}

function normalizeText(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 500)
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
    return { ext: 'png', mime: 'image/png' }
  }

  if (
    buffer?.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { ext: 'jpg', mime: 'image/jpeg' }
  }

  if (
    buffer?.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' }
  }

  if (type.includes('png')) return { ext: 'png', mime: 'image/png' }
  if (type.includes('webp')) return { ext: 'webp', mime: 'image/webp' }
  if (type.includes('jpeg') || type.includes('jpg')) return { ext: 'jpg', mime: 'image/jpeg' }

  return { ext: 'png', mime: 'image/png' }
}

async function resolveFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH

  try {
    const mod = await import('ffmpeg-static')
    const value = mod?.default || mod
    if (typeof value === 'string' && value.trim()) return value
  } catch {}

  return 'ffmpeg'
}

function runProcess(command, args) {
  return new Promise((resolve, reject) => {
    let stderr = ''

    const child = spawn(command, args, {
      stdio: ['ignore', 'ignore', 'pipe']
    })

    child.stderr?.on('data', (chunk) => {
      stderr += String(chunk || '')
      if (stderr.length > 12000) stderr = stderr.slice(-12000)
    })

    child.once('error', reject)
    child.once('close', (code) => {
      if (code === 0) return resolve(true)

      const detail = stderr
        .split('\n')
        .map(x => x.trim())
        .filter(Boolean)
        .slice(-3)
        .join(' | ')

      reject(new Error(detail || `FFMPEG_EXIT_${code}`))
    })
  })
}

function findUrlDeep(value, depth = 0) {
  if (depth > 8 || value == null) return ''

  if (typeof value === 'string') {
    const text = value.trim()
    if (/^https?:\/\/\S+$/i.test(text)) return text
    const match = text.match(/https?:\/\/[^\s"'<>]+/i)
    return match?.[0] || ''
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findUrlDeep(item, depth + 1)
      if (found) return found
    }
    return ''
  }

  if (typeof value === 'object') {
    const keys = ['url', 'result', 'image', 'image_url', 'imageUrl', 'data', 'output']
    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue
      const found = findUrlDeep(value[key], depth + 1)
      if (found) return found
    }

    for (const item of Object.values(value)) {
      const found = findUrlDeep(item, depth + 1)
      if (found) return found
    }
  }

  return ''
}

async function fetchBuffer(url, timeout = API_TIMEOUT_MS) {
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeout),
    headers: {
      Accept: 'image/*,application/json,text/plain,*/*',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/BratSticker'
    }
  })

  if (!response.ok) {
    throw new Error(`API_HTTP_${response.status}`)
  }

  const contentType = String(
    response.headers.get('content-type') || ''
  ).toLowerCase()

  if (contentType.includes('application/json') || contentType.includes('+json')) {
    const json = await response.json().catch(() => null)

    if (!json || json.status === false) {
      throw new Error(String(json?.message || json?.error || 'BRAT_FAILED'))
    }

    const urlInJson = findUrlDeep(json)
    if (!urlInJson) throw new Error('BRAT_URL_NOT_FOUND')

    return fetchBuffer(urlInJson, timeout)
  }

  if (contentType.startsWith('image/')) {
    const buffer = Buffer.from(await response.arrayBuffer())
    if (!buffer.length) throw new Error('BRAT_IMAGE_EMPTY')
    if (buffer.length > RESULT_MAX_BYTES) throw new Error('BRAT_IMAGE_TOO_LARGE')

    const meta = sniffImage(buffer, contentType)
    return {
      buffer,
      ext: meta.ext,
      mime: meta.mime
    }
  }

  const text = String(await response.text()).trim()
  if (/^https?:\/\/\S+$/i.test(text)) {
    return fetchBuffer(text, timeout)
  }

  try {
    const json = JSON.parse(text)
    const urlInJson = findUrlDeep(json)
    if (urlInJson) return fetchBuffer(urlInJson, timeout)
  } catch {}

  throw new Error('BRAT_RESULT_INVALID')
}

async function bratImage(text) {
  const url = new URL(API_URL)
  url.searchParams.set('text', text)
  return fetchBuffer(url.toString())
}

async function makeSticker(ffmpeg, inputPath, outputPath) {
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
          'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0xFFFFFFFF'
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
    if (info.size <= STICKER_LIMIT) return info.size
  }

  const info = await stat(outputPath)
  if (info.size > 512 * 1024) {
    throw new Error('BRAT_STICKER_TOO_LARGE')
  }

  return info.size
}

async function sendSticker(client, msg, buffer) {
  return client.sendMedia(
    msg.chat.id,
    InputMedia.sticker(buffer, {
      alt: '🙂',
      fileName: 'brat.webp',
      fileMime: 'image/webp',
      fileSize: buffer.length
    }),
    { replyTo: msg.id }
  )
}

function helpHtml(rich, prefix) {
  return `
<h2>${rich.emoji('premium')} GENERATE BRAT</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}brat &lt;text&gt;</code></td>
</tr>
<tr>
  <th>${rich.emoji('info')} Contoh</th>
  <td><code>${esc(prefix)}brat hai</code></td>
</tr>
<tr>
  <th>${rich.emoji('sparkle')} Output</th>
  <td><b>STIKER BRAT</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Masukkan teks setelah command. Hasil akan langsung dikirim sebagai stiker.</blockquote>`
}

function errorHtml(rich, text, error) {
  return `
<h2>${rich.emoji('cancel')} GENERATE BRAT GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Text</th>
  <td><code>${esc(text || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
</table>

<blockquote>${rich.emoji('time')} Coba gunakan teks lain atau ulangi beberapa saat lagi.</blockquote>`
}

export async function run({
  client,
  msg,
  rawArgs,
  prefix,
  rich
}) {
  const text = normalizeText(rawArgs)

  if (!text) {
    return rich.reply(
      helpHtml(rich, prefix),
      {
        title: 'Generate Brat',
        description: `Contoh: ${prefix}brat hai`
      }
    )
  }

  const dir = await mkdtemp(
    join(tmpdir(), 'celine-brat-')
  )

  try {
    const result = await bratImage(text)
    const ffmpeg = await resolveFfmpeg()

    const inputPath = join(dir, `input.${result.ext || 'png'}`)
    const outputPath = join(dir, 'brat.webp')

    await writeFile(inputPath, result.buffer)
    await makeSticker(ffmpeg, inputPath, outputPath)

    const sticker = await readFile(outputPath)

    // Tidak ada notif sukses / loading.
    // Hasil langsung dikirim sebagai sticker.
    return await sendSticker(client, msg, sticker)
  } catch (error) {
    console.error('[BRAT ERROR]', error?.stack || error?.message || error)

    return rich.reply(
      errorHtml(rich, text, error),
      {
        title: 'Generate Brat',
        description: errText(error)
      }
    )
  } finally {
    await rm(dir, {
      recursive: true,
      force: true
    }).catch(() => {})
  }
}

export default function register({
  registry
}) {
  registry.register(
    ['brat', 'generatebrat'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
