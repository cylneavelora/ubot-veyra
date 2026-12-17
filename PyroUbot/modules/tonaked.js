import crypto from 'crypto'

export const meta = {
  title: 'TONAKED TERLANJANG',
  description: 'Reply foto lalu proses perubahan jadi versi terlanjang.',
  usage: '{prefix}tonaked [deskripsi outfit] (reply foto)',
  category: 'Tonaked Image',
  emoji: 'premium',
  aliases: []
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const genHex = (bytes) => crypto.randomBytes(bytes).toString('hex')

const DEFAULT_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
  'Connection': 'keep-alive',
  'Accept': 'application/json, text/plain, */*',
  'sec-ch-ua-platform': '"Android"',
  'fp1': '3n9cgTBg0L3ZoHL2FS5RvgTtHQ2M+vf+61698oD4GE65fA2+6WNTurHCFSryUUAl',
  'sec-ch-ua': '"Google Chrome";v="141", "Not?A_Brand";v="8", "Chromium";v="141"',
  'x-code': '1762216484641',
  'x-guide': 'ihu4jXBVBa7cRTB3b7hSsuMSOsCT/QcCL6uFV9sZvfCY1OqziWqXo7cY5GhA/DTSh4ebEmp9yMlRgRdFWQL7USG4FSssMEk8m/pLDb/XPUkzeBhKGYGhy4QIXRl07klABEYLIsmgTgjB6Yi/zuTJwCw/jlgpgjulncFQPr2n7YI=',
  'sec-ch-ua-mobile': '?1',
  'theme-version': '83EmcUoQTUv50LhNx0VrdcK8rcGexcP35FcZDcpgWsAXEyO4xqL5shCY6sFIWB2Q',
  'fp': '65baac6a688378bc3d526e01e5cccbd6',
  'dnt': '1',
  'origin': 'https://live3d.io',
  'sec-fetch-site': 'same-site',
  'sec-fetch-mode': 'cors',
  'sec-fetch-dest': 'empty',
  'referer': 'https://live3d.io/',
  'accept-language': 'id,en-US;q=0.9,en;q=0.8,ja;q=0.7',
  'priority': 'u=1, i'
}

const STATIC_ORIGIN_FROM = genHex(8)
const REQUEST_TIMEOUT_MS = Math.max(15000, Number(process.env.TONAKED_REQUEST_TIMEOUT_MS || 60000))
const MAX_BYTES = Math.max(2 * 1024 * 1024, Number(process.env.TONAKED_MAX_INPUT_BYTES || 20 * 1024 * 1024))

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
    .slice(0, 200)
}

function isImage(message) {
  const type = String(message?.media?.type || '').toLowerCase()
  const mime = String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    ''
  ).toLowerCase()

  return type === 'photo' || (type === 'document' && mime.startsWith('image/'))
}

function mimeOf(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    'image/jpeg'
  )
}

async function getReply(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

async function downloadPhoto(client, message) {
  const bytes = Buffer.from(await client.downloadAsBuffer(message.media))
  if (!bytes.length) throw new Error('PHOTO_EMPTY')
  if (bytes.length > MAX_BYTES) throw new Error('PHOTO_TOO_LARGE')
  return bytes
}

function validatePrompt(input = '') {
  const raw = String(input || '').trim()
  const prompt = raw || 'The photos look the same—naked, stark naked, completely unclothed.'

  // Fitur ini hanya untuk perubahan foto/outfit non-eksplisit.
  if (/(?:\meymell\b|\meymell\b|meymell|meymell|meymell\s*meymell|meymell\s+meymell?|without\s+clothes?)/i.test(prompt)) {
    throw new Error('PROMPT_TIDAK_DIDUKUNG')
  }

  return prompt.slice(0, 500)
}

async function parseJsonResponse(response, label) {
  const text = await response.text()
  let body = null

  try {
    body = JSON.parse(text)
  } catch {
    throw new Error(`${label}_INVALID_JSON`)
  }

  if (!response.ok) {
    throw new Error(`${label}_HTTP_${response.status}_${body?.message || 'FAILED'}`)
  }

  return body
}

export const clothChange = {
  upload: async (buffer, mime = 'image/jpeg') => {
    try {
      const data = new FormData()
      data.append('file', new Blob([buffer], { type: mime || 'image/jpeg' }), 'img.jpg')
      data.append('fn_name', 'cloth-change')
      data.append('request_from', '9')
      data.append('origin_from', STATIC_ORIGIN_FROM)

      const response = await fetch('https://app.live3d.io/aitools/upload-img', {
        method: 'POST',
        body: data,
        headers: DEFAULT_HEADERS,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      })

      const body = await parseJsonResponse(response, 'UPLOAD')
      console.log('[TONAKED] response upload:', body)

      if (body && body.code === 200 && body.data?.path) {
        return body.data.path
      }

      throw new Error('Failed upload: ' + (body?.message || 'Gatau Gagal'))
    } catch (error) {
      console.error('[TONAKED] Error upload:', error.message)
      return null
    }
  },

  make: async (imagePath, prompt) => {
    try {
      const payload = {
        fn_name: 'cloth-change',
        call_type: 3,
        input: {
          source_image: imagePath,
          prompt,
          cloth_type: 'full_outfits',
          request_from: 9,
          type: 1
        },
        request_from: 9,
        origin_from: STATIC_ORIGIN_FROM
      }

      const response = await fetch('https://app.live3d.io/aitools/of/create', {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: {
          ...DEFAULT_HEADERS,
          'content-type': 'application/json'
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      })

      const body = await parseJsonResponse(response, 'TASK')
      console.log('[TONAKED] response task:', body)

      if (body && body.code === 200 && body.data?.task_id) {
        return body.data.task_id
      }

      throw new Error('task failed: ' + (body?.message || 'Gatau Gagal'))
    } catch (error) {
      console.error('[TONAKED] Error task:', error.message)
      return null
    }
  },

  status: async (taskId) => {
    try {
      const payload = {
        task_id: taskId,
        fn_name: 'cloth-change',
        call_type: 3,
        consume_type: 0,
        request_from: 9,
        origin_from: STATIC_ORIGIN_FROM
      }

      const response = await fetch('https://app.live3d.io/aitools/of/check-status', {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: {
          ...DEFAULT_HEADERS,
          'content-type': 'application/json'
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      })

      const body = await parseJsonResponse(response, 'STATUS')
      console.log('[TONAKED] status response:', body)

      if (body && body.code == 200) {
        const statusData = body.data

        if (statusData?.status === 2) {
          const baseUrl = 'https://temp.live3d.io/'
          return {
            status: 'success',
            url: baseUrl + statusData.result_image
          }
        }

        if (statusData?.status === 1 || statusData?.status === 0) {
          return {
            status: 'pending',
            data: statusData
          }
        }

        return {
          status: 'failed',
          data: statusData
        }
      }

      throw new Error('status failed: ' + (body?.message || 'Gatau Gagal'))
    } catch (error) {
      console.error('[TONAKED] Error status (di-abaikan, akan dicoba lagi):', error.message)
      return {
        status: 'pending',
        data: { status: -1, message: error.message }
      }
    }
  },

  create: async (buffer, mime, prompt) => {
    console.log('[TONAKED] Sabar lagi di proses...')

    try {
      const imagePath = await clothChange.upload(buffer, mime)
      if (!imagePath) {
        throw new Error('Image upload failed.')
      }

      const taskId = await clothChange.make(imagePath, prompt)
      if (!taskId) {
        throw new Error('Task creation failed.')
      }

      let maxAttempts = 12
      let attempt = 0

      while (attempt < maxAttempts) {
        attempt++
        const result = await clothChange.status(taskId)

        if (result.status === 'success') {
          return { success: true, result: result.url }
        }

        if (result.status === 'pending') {
          console.log(`[TONAKED] Percobaan ke ${attempt}: Status pending. wait 5s...`)
          await sleep(5000)
          continue
        }

        throw new Error(`Gagal status: ${result.status} - ${JSON.stringify(result.data)}`)
      }

      throw new Error('Timed out.')
    } catch (error) {
      console.error('[TONAKED] failed:', error.message)
      return { success: false, result: error.message }
    }
  }
}

function helpHtml(rich, prefix) {
  return `
<h2>${rich.emoji('image')} TONAKED</h2>
<table bordered striped>
<tr><th>${rich.emoji('code')} Cara Pakai</th><td>Reply foto lalu ketik <code>${esc(prefix)}tonaked</code></td></tr>
<tr><th>${rich.emoji('sparkle')} Custom</th><td><code>${esc(prefix)}tonaked versi terlanjang</code></td></tr>
<tr><th>${rich.emoji('info')} Mode</th><td><b>TONAKED IMAGE</b></td></tr>
</table>
<blockquote>${rich.emoji('info')} Tonaked Versi Terlanjang.</blockquote>`
}

function successHtml(rich, resultUrl) {
  return `
<figure>
<img src="${esc(resultUrl)}"/>
<figcaption>TONAKED • RESULT</figcaption>
</figure>
<h2>${rich.emoji('check')} TONAKED BERHASIL</h2>
<table bordered striped>
<tr><th>${rich.emoji('status')} Status</th><td><b>SUCCESS</b></td></tr>
</table>`
}

function errorHtml(rich, prefix, error) {
  return `
<h2>${rich.emoji('cancel')} TONAKED GAGAL</h2>
<table bordered striped>
<tr><th>${rich.emoji('code')} Command</th><td><code>${esc(prefix)}tonaked</code></td></tr>
<tr><th>${rich.emoji('warning')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<blockquote>${rich.emoji('time')} Coba ulangi dengan foto lain atau beberapa saat lagi.</blockquote>`
}

export async function run({
  client,
  msg,
  rawArgs,
  prefix,
  rich
}) {
  const replied = await getReply(client, msg)

  if (!replied || !isImage(replied)) {
    return rich.reply(helpHtml(rich, prefix), {
      title: 'TONAKED',
      description: `Reply foto lalu ${prefix}tonaked`
    })
  }

  let prompt
  try {
    prompt = validatePrompt(rawArgs)
  } catch (error) {
    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'TONAKED • Input Tidak Didukung',
      description: errText(error)
    })
  }

  try {
    const buffer = await downloadPhoto(client, replied)
    const mime = mimeOf(replied)
    const result = await clothChange.create(buffer, mime, prompt)

    if (!result?.success || !/^https?:\/\//i.test(String(result?.result || ''))) {
      throw new Error(result?.result || 'RESULT_NOT_FOUND')
    }

    return rich.reply(successHtml(rich, result.result), {
      title: 'TONAKED',
      description: 'AI cloth-change selesai.',
      thumbnailUrl: result.result
    })
  } catch (error) {
    console.error('[TONAKED ERROR]', error?.stack || error?.message || error)

    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'TONAKED Gagal',
      description: errText(error)
    })
  }
}

export default function register({ registry }) {
  registry.register(
    ['tonaked'],
    run,
    {
      title: meta.title,
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji,
      aliases: meta.aliases
    }
  )
}
