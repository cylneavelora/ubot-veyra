export const meta = {
  title: 'REMOVE BG',
  description: 'Reply foto lalu hapus background secara otomatis.',
  usage: '{prefix}removebg (reply foto)',
  category: 'AI Image',
  emoji: 'premium',
  aliases: ['rmbg', 'bgremove']
}

const API = 'https://api-faa.my.id/faa/removebg'
const API_TIMEOUT = Math.max(15000, Number(process.env.REMOVEBG_API_TIMEOUT_MS || 120000))
const UPLOAD_TIMEOUT = Math.max(10000, Number(process.env.REMOVEBG_UPLOAD_TIMEOUT_MS || 45000))
const MAX_BYTES = Math.max(2 * 1024 * 1024, Number(process.env.REMOVEBG_MAX_INPUT_BYTES || 20 * 1024 * 1024))

function esc(v = '') {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function privateErr(e) {
  return String(
    e?.rpcError?.errorMessage ||
    e?.errorMessage ||
    e?.response?.data?.description ||
    e?.message ||
    e ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/<!doctype[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .replace(/<html[\s\S]*/gi, 'PROVIDER_HTML_ERROR')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180)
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

function extOf(message) {
  const mime = mimeOf(message).toLowerCase()
  if (mime.includes('png')) return 'png'
  if (mime.includes('webp')) return 'webp'
  return 'jpg'
}

async function getReply(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

async function downloadPhoto(client, message) {
  const bytes = Buffer.from(
    await client.downloadAsBuffer(message.media)
  )

  if (!bytes.length) throw new Error('PHOTO_EMPTY')
  if (bytes.length > MAX_BYTES) throw new Error('PHOTO_TOO_LARGE')

  return bytes
}

async function uploadCatbox(buffer, name, mime) {
  const form = new FormData()
  form.append('reqtype', 'fileupload')
  form.append('fileToUpload', new Blob([buffer], { type: mime }), name)

  const r = await fetch('https://catbox.moe/user/api.php', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT),
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/RemoveBG' }
  })

  if (!r.ok) throw new Error(`CATBOX_${r.status}`)
  const url = String(await r.text()).trim()
  if (!/^https?:\/\//i.test(url)) throw new Error('CATBOX_INVALID')
  return url
}

async function uploadTelegraph(buffer, name, mime) {
  const form = new FormData()
  form.append('file', new Blob([buffer], { type: mime }), name)

  const r = await fetch('https://telegra.ph/upload', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT),
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/RemoveBG' }
  })

  if (!r.ok) throw new Error(`TELEGRAPH_${r.status}`)
  const j = await r.json().catch(() => null)
  const src = String(j?.[0]?.src || '').trim()
  if (!src) throw new Error('TELEGRAPH_INVALID')
  return src.startsWith('http') ? src : `https://telegra.ph${src}`
}

async function uploadLitterbox(buffer, name, mime) {
  const form = new FormData()
  form.append('reqtype', 'fileupload')
  form.append('time', '1h')
  form.append('fileToUpload', new Blob([buffer], { type: mime }), name)

  const r = await fetch('https://litterbox.catbox.moe/resources/internals/api.php', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT),
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/RemoveBG' }
  })

  if (!r.ok) throw new Error(`LITTERBOX_${r.status}`)
  const url = String(await r.text()).trim()
  if (!/^https?:\/\//i.test(url)) throw new Error('LITTERBOX_INVALID')
  return url
}

async function uploadTmpFiles(buffer, name, mime) {
  const form = new FormData()
  form.append('file', new Blob([buffer], { type: mime }), name)

  const r = await fetch('https://tmpfiles.org/api/v1/upload', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT),
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/RemoveBG' }
  })

  if (!r.ok) throw new Error(`TMPFILES_${r.status}`)
  const j = await r.json().catch(() => null)
  let url = String(j?.data?.url || j?.url || '').trim()
  if (!url) throw new Error('TMPFILES_INVALID')

  return url
    .replace(/^http:\/\//i, 'https://')
    .replace('https://tmpfiles.org/', 'https://tmpfiles.org/dl/')
    .replace('/dl/dl/', '/dl/')
}

async function uploadSourceCandidates(buffer, name, mime) {
  const uploaders = [
    ['catbox', uploadCatbox],
    ['telegraph', uploadTelegraph],
    ['litterbox', uploadLitterbox],
    ['tmpfiles', uploadTmpFiles]
  ]

  const settled = await Promise.allSettled(
    uploaders.map(async ([provider, upload]) => ({
      provider,
      url: await upload(buffer, name, mime)
    }))
  )

  const out = []
  for (const item of settled) {
    if (item.status !== 'fulfilled') continue

    const provider = item.value?.provider
    const url = String(item.value?.url || '').trim()

    if (!/^https?:\/\//i.test(url)) continue
    if (out.some(x => x.url === url)) continue

    out.push({ provider, url })
  }

  if (!out.length) throw new Error('SEMUA_UPLOADER_GAGAL')
  return out
}

function findResultUrl(value, depth = 0) {
  if (depth > 8 || value == null) return ''

  if (typeof value === 'string') {
    const text = value.trim()
    if (/^https?:\/\/\S+/i.test(text)) return text
    const m = text.match(/https?:\/\/[^\s\"'<>]+/i)
    return m?.[0] || ''
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findResultUrl(item, depth + 1)
      if (found) return found
    }
    return ''
  }

  if (typeof value === 'object') {
    const keys = ['url', 'result', 'image', 'image_url', 'imageUrl', 'output', 'data']

    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue
      const found = findResultUrl(value[key], depth + 1)
      if (found) return found
    }

    for (const item of Object.values(value)) {
      const found = findResultUrl(item, depth + 1)
      if (found) return found
    }
  }

  return ''
}

async function uploadResult(buffer, name, mime) {
  const candidates = await uploadSourceCandidates(buffer, name, mime)
  return candidates[0].url
}

async function callRemoveBg(sourceUrl) {
  const url = new URL(API)
  url.searchParams.set('url', sourceUrl)

  let lastError = null

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(API_TIMEOUT),
        headers: {
          Accept: 'application/json,image/*,text/plain,*/*',
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
          'User-Agent': 'Mozilla/5.0 RaraaUserbot/RemoveBG'
        }
      })

      if (!r.ok) {
        const e = new Error(`REMOVEBG_HTTP_${r.status}`)
        e.status = r.status

        if (r.status >= 400 && r.status < 500) throw e

        lastError = e
        if (attempt < 3) {
          await new Promise(resolve => setTimeout(resolve, 1200 * attempt))
          continue
        }
        throw e
      }

      const ct = String(r.headers.get('content-type') || '').toLowerCase()

      if (ct.includes('application/json') || ct.includes('+json')) {
        const json = await r.json()

        if (json?.status === false) {
          throw new Error(String(json?.message || json?.error || 'REMOVEBG_FAILED'))
        }

        const resultUrl = findResultUrl(json)
        if (!resultUrl) throw new Error('REMOVEBG_RESULT_NOT_FOUND')
        return resultUrl
      }

      if (ct.startsWith('image/')) {
        const bytes = Buffer.from(await r.arrayBuffer())
        if (!bytes.length) throw new Error('REMOVEBG_RESULT_EMPTY')

        const resultMime = ct.split(';')[0]
        const ext = resultMime.includes('png') ? 'png' : resultMime.includes('webp') ? 'webp' : 'jpg'
        return uploadResult(bytes, `removebg_result_${Date.now()}.${ext}`, resultMime)
      }

      const text = String(await r.text()).trim()
      if (/^https?:\/\//i.test(text)) return text

      try {
        const json = JSON.parse(text)
        const resultUrl = findResultUrl(json)
        if (resultUrl) return resultUrl
      } catch {}

      throw new Error('REMOVEBG_RESULT_INVALID')
    } catch (error) {
      lastError = error

      const status = Number(error?.status || 0)
      if (status >= 400 && status < 500) throw error

      if (attempt < 3) {
        await new Promise(resolve => setTimeout(resolve, 1200 * attempt))
        continue
      }
    }
  }

  throw lastError || new Error('REMOVEBG_PROVIDER_FAILED')
}

async function processRemoveBg(sourceCandidates) {
  let lastError = null

  for (const source of sourceCandidates) {
    try {
      console.log(`[REMOVE BG] mencoba source ${source.provider}: ${source.url}`)
      return await callRemoveBg(source.url)
    } catch (error) {
      lastError = error
      console.warn(`[REMOVE BG] source ${source.provider} gagal:`, privateErr(error))
    }
  }

  throw lastError || new Error('SEMUA_SOURCE_URL_DITOLAK')
}

function helpHtml(rich, prefix) {
  return `
<h2>${rich.emoji('premium')} REMOVE BG</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Cara Pakai</th>
  <td>Reply foto lalu ketik <code>${esc(prefix)}removebg</code></td>
</tr>
<tr>
  <th>${rich.emoji('image')} Input</th>
  <td><b>PHOTO / IMAGE</b></td>
</tr>
<tr>
  <th>${rich.emoji('sparkle')} Output</th>
  <td><b>BACKGROUND REMOVED</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Background foto akan dihapus secara otomatis.</blockquote>`
}

function successHtml(rich, resultUrl) {
  return `
<figure>
<img src="${esc(resultUrl)}"/>
<figcaption>${rich.emoji('premium')} <b>REMOVE BG</b> • ${rich.emoji('sparkle')} <b>SUCCESS</b></figcaption>
</figure>

<h2>${rich.emoji('image')} REMOVE BG BERHASIL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>SUCCESS</b></td>
</tr>
<tr>
  <th>${rich.emoji('sparkle')} Result</th>
  <td><b>TRANSPARENT BACKGROUND</b></td>
</tr>
</table>

<blockquote>${rich.emoji('check')} Background foto berhasil dihapus.</blockquote>`
}

function errorHtml(rich, prefix, error) {
  return `
<h2>${rich.emoji('cancel')} REMOVE BG GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}removebg</code></td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(privateErr(error))}</code></td>
</tr>
</table>

<blockquote>${rich.emoji('time')} Coba ulangi dengan foto lain atau beberapa saat lagi.</blockquote>`
}

export async function run({
  client,
  msg,
  prefix,
  rich
}) {
  const replied = await getReply(client, msg)

  if (!replied || !isImage(replied)) {
    return rich.reply(helpHtml(rich, prefix), {
      title: 'REMOVE BG',
      description: `Reply foto lalu ${prefix}removebg`
    })
  }

  try {
    const buffer = await downloadPhoto(client, replied)
    const mime = mimeOf(replied)
    const ext = extOf(replied)

    const sourceCandidates = await uploadSourceCandidates(
      buffer,
      `removebg_source_${Date.now()}.${ext}`,
      mime
    )

    const resultUrl = await processRemoveBg(sourceCandidates)

    return rich.reply(successHtml(rich, resultUrl), {
      title: 'REMOVE BG',
      description: 'Background removed successfully',
      thumbnailUrl: resultUrl
    })
  } catch (error) {
    console.error('[REMOVE BG ERROR]', privateErr(error))

    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'REMOVE BG Gagal',
      description: privateErr(error)
    })
  }
}

export default function register({ registry }) {
  registry.register(
    ['removebg', 'rmbg', 'bgremove'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
