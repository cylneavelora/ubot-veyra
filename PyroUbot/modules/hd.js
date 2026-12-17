export const meta = {
  title: 'HD / HDR PHOTO',
  description: 'Reply foto lalu upscale ke HD V4. Hasil foto + Rich caption dalam 1 pesan.',
  usage: '{prefix}hd (reply foto)',
  category: 'AI Image',
  emoji: 'premium',
  aliases: ['hdr', 'hdv4', 'upscale']
}

const API = 'https://api-faa.my.id/faa/hdv4'
const API_TIMEOUT = Math.max(15000, Number(process.env.HD_API_TIMEOUT_MS || 120000))
const UPLOAD_TIMEOUT = Math.max(10000, Number(process.env.HD_UPLOAD_TIMEOUT_MS || 45000))
const MAX_BYTES = Math.max(2 * 1024 * 1024, Number(process.env.HD_MAX_INPUT_BYTES || 20 * 1024 * 1024))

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
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/HD' }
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
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/HD' }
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
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/HD' }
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
    headers: { 'User-Agent': 'Mozilla/5.0 RaraaUserbot/HD' }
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
  // Jangan langsung ambil uploader tercepat.
  // API HD kadang tidak bisa membaca host tertentu dan membalas HTTP 500.
  // Kita buat beberapa URL publik lalu coba satu per satu sampai API HD menerima.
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

async function fastUpload(buffer, name, mime) {
  const items = await uploadSourceCandidates(buffer, name, mime)
  return items[0].url
}

function findImageUrl(value, depth = 0) {
  if (depth > 8 || value == null) return ''

  if (typeof value === 'string') {
    const text = value.trim()
    if (/^https?:\/\/\S+/i.test(text)) return text
    const m = text.match(/https?:\/\/[^\s"'<>]+/i)
    return m?.[0] || ''
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findImageUrl(item, depth + 1)
      if (found) return found
    }
    return ''
  }

  if (typeof value === 'object') {
    const keys = [
      'image_upscaled',
      'result',
      'image',
      'image_url',
      'imageUrl',
      'output',
      'url',
      'data'
    ]

    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue
      const found = findImageUrl(value[key], depth + 1)
      if (found) return found
    }

    for (const item of Object.values(value)) {
      const found = findImageUrl(item, depth + 1)
      if (found) return found
    }
  }

  return ''
}

async function callHd(sourceUrl) {
  const url = new URL(API)
  url.searchParams.set('image', sourceUrl)

  let lastError = null

  // Retry provider sebentar karena endpoint kadang sporadis membalas 5xx.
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
          'User-Agent': 'Mozilla/5.0 RaraaUserbot/HD'
        }
      })

      if (!r.ok) {
        const body = String(await r.text().catch(() => '')).trim()
        const e = new Error(`HD_HTTP_${r.status}`)
        e.status = r.status
        e.body = body.slice(0, 300)

        // 4xx biasanya bukan error sementara; langsung pindah URL sumber.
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
        const resultUrl = findImageUrl(json)
        if (!resultUrl) throw new Error('HD_RESULT_NOT_FOUND')
        return resultUrl
      }

      if (ct.startsWith('image/')) {
        const buffer = Buffer.from(await r.arrayBuffer())
        if (!buffer.length) throw new Error('HD_RESULT_EMPTY')
        const ext = ct.includes('png') ? 'png' : ct.includes('webp') ? 'webp' : 'jpg'
        return fastUpload(buffer, `hd_result_${Date.now()}.${ext}`, ct.split(';')[0])
      }

      const bodyText = String(await r.text()).trim()

      if (/^https?:\/\//i.test(bodyText)) return bodyText

      try {
        const json = JSON.parse(bodyText)
        const resultUrl = findImageUrl(json)
        if (resultUrl) return resultUrl
      } catch {}

      throw new Error('HD_RESULT_INVALID')
    } catch (error) {
      lastError = error

      // Timeout/network error: retry. 4xx dari provider: pindah sumber.
      const status = Number(error?.status || 0)
      if (status >= 400 && status < 500) throw error

      if (attempt < 3) {
        await new Promise(resolve => setTimeout(resolve, 1200 * attempt))
        continue
      }
    }
  }

  throw lastError || new Error('HD_PROVIDER_FAILED')
}

async function processHdFromPublicUrls(sourceCandidates) {
  let lastError = null

  for (const source of sourceCandidates) {
    try {
      console.log(`[HD PHOTO] mencoba source ${source.provider}: ${source.url}`)
      return await callHd(source.url)
    } catch (error) {
      lastError = error
      console.warn(
        `[HD PHOTO] source ${source.provider} gagal:`,
        privateErr(error)
      )
    }
  }

  throw lastError || new Error('SEMUA_SOURCE_URL_DITOLAK')
}

function helpHtml(rich, prefix) {
  return `
<h2>${rich.emoji('premium')} HD / HDR PHOTO</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Cara Pakai</th>
  <td>Reply foto lalu ketik <code>${esc(prefix)}hd</code> atau <code>${esc(prefix)}hdr</code></td>
</tr>
<tr>
  <th>${rich.emoji('image')} Input</th>
  <td><b>PHOTO / IMAGE</b></td>
</tr>
<tr>
  <th>${rich.emoji('sparkle')} Output</th>
  <td><b>HD V4</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Foto diupload otomatis lalu ditingkatkan kualitas dan resolusinya.</blockquote>`
}

function successHtml(rich, resultUrl) {
  return `
<figure>
<img src="${esc(resultUrl)}"/>
<figcaption>${rich.emoji('premium')} <b>HD / HDR PHOTO</b> • ${rich.emoji('sparkle')} <b>HD V4</b></figcaption>
</figure>

<h2>${rich.emoji('image')} HD PHOTO BERHASIL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>SUCCESS</b></td>
</tr>
<tr>
  <th>${rich.emoji('sparkle')} Quality</th>
  <td><b>HD V4 UPSCALE</b></td>
</tr>
<tr>
  <th>${rich.emoji('premium')} Result</th>
  <td><b>PHOTO + RICH CAPTION</b></td>
</tr>
</table>

<blockquote>${rich.emoji('check')} Foto berhasil ditingkatkan kualitas dan resolusinya.</blockquote>`
}

function errorHtml(rich, prefix, error) {
  return `
<h2>${rich.emoji('cancel')} HD PHOTO GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}hd</code> / <code>${esc(prefix)}hdr</code></td>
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
      title: 'HD / HDR Photo',
      description: `Reply foto lalu ${prefix}hd`
    })
  }

  try {
    const buffer = await downloadPhoto(client, replied)
    const mime = mimeOf(replied)
    const ext = extOf(replied)

    // Ubah foto Telegram menjadi beberapa link publik.
    // Kalau satu host ditolak /hdv4 (mis. HTTP 500), otomatis coba host berikutnya.
    const sourceCandidates = await uploadSourceCandidates(
      buffer,
      `hd_source_${Date.now()}.${ext}`,
      mime
    )

    // Endpoint: /hdv4?image=<public image url>
    const resultUrl = await processHdFromPublicUrls(sourceCandidates)

    // Satu output final: foto + caption Rich dalam satu pesan.
    // rich.reply mengikuti Guest Rich route milik core userbot.
    return rich.reply(successHtml(rich, resultUrl), {
      title: 'HD / HDR Photo',
      description: 'HD V4 upscale success',
      thumbnailUrl: resultUrl
    })
  } catch (error) {
    console.error('[HD PHOTO ERROR]', privateErr(error))

    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'HD Photo Gagal',
      description: privateErr(error)
    })
  }
}

export default function register({ registry }) {
  registry.register(
    ['hd', 'hdr', 'hdv4', 'upscale'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
