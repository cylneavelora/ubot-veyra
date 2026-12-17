import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'BIMG Search',
  description: 'Cari 3 gambar dan gabungkan slideshow + informasi dalam satu Rich Message.',
  usage: '{prefix}search <nama> atau {prefix}bimg <nama>',
  category: 'Search',
  emoji: 'premium',
  aliases: ['bimg']
}

const API_URL = 'https://api.siputzx.my.id/api/s/bimg'
const RESULT_COUNT = 3
const SEARCH_ATTEMPTS = 3
const SEARCH_TIMEOUT_MS = 30000
const IMAGE_TIMEOUT_MS = 35000

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function decodeHtml(value = '') {
  return String(value)
    .replaceAll('&quot;', '"')
    .replaceAll('&#34;', '"')
    .replaceAll('&amp;', '&')
    .replaceAll('\\/', '/')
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
}

function stripCustomEmoji(html = '') {
  return String(html)
    .replace(/<tg-emoji\b[^>]*>/gi, '')
    .replace(/<\/tg-emoji>/gi, '')
}

function normalizeImageUrl(item) {
  if (typeof item === 'string') {
    const value = item.trim()
    return /^https?:\/\//i.test(value) ? value : ''
  }

  if (!item || typeof item !== 'object') return ''

  for (const key of [
    'url', 'image', 'imageUrl', 'image_url', 'src', 'thumbnail',
    'original', 'murl', 'mediaUrl', 'media_url', 'contentUrl'
  ]) {
    const value = item[key]
    if (typeof value === 'string' && /^https?:\/\//i.test(value.trim())) {
      return value.trim()
    }
  }

  return ''
}

function collectUrlsDeep(value, out = new Set(), depth = 0) {
  if (depth > 6 || value == null || out.size >= 60) return out

  if (typeof value === 'string') {
    const url = normalizeImageUrl(value)
    if (url) out.add(url)
    return out
  }

  if (Array.isArray(value)) {
    for (const item of value) collectUrlsDeep(item, out, depth + 1)
    return out
  }

  if (typeof value === 'object') {
    const direct = normalizeImageUrl(value)
    if (direct) out.add(direct)
    for (const item of Object.values(value)) collectUrlsDeep(item, out, depth + 1)
  }

  return out
}

async function searchApi(query, nonce = 0) {
  const url = new URL(API_URL)
  url.searchParams.set('query', query)
  url.searchParams.set('_', `${Date.now()}_${nonce}`)

  const response = await fetch(url, {
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    redirect: 'follow',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.6'
    }
  })

  if (!response.ok) throw new Error(`API_HTTP_${response.status}`)

  const data = await response.json()
  if (data?.status === false) throw new Error(String(data?.message || 'IMAGE_NOT_FOUND'))

  const urls = [...collectUrlsDeep(data)]
  if (!urls.length) throw new Error('IMAGE_NOT_FOUND')
  return urls
}

async function searchBingHtml(query) {
  const url = new URL('https://www.bing.com/images/search')
  url.searchParams.set('q', query)
  url.searchParams.set('form', 'HDRSC3')
  url.searchParams.set('first', '1')

  const response = await fetch(url, {
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    redirect: 'follow',
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36'
    }
  })

  if (!response.ok) throw new Error(`BING_HTTP_${response.status}`)

  const html = await response.text()
  const urls = new Set()
  const patterns = [
    /["']murl["']\s*:\s*["'](https?:\\?\/\\?\/[^"']+)["']/gi,
    /&quot;murl&quot;\s*:\s*&quot;(https?:\/\/[^&]+)&quot;/gi,
    /["']mediaUrl["']\s*:\s*["'](https?:\\?\/\\?\/[^"']+)["']/gi
  ]

  for (const pattern of patterns) {
    let match
    while ((match = pattern.exec(html)) && urls.size < 40) {
      const candidate = decodeHtml(match[1])
      if (/^https?:\/\//i.test(candidate)) urls.add(candidate)
    }
  }

  if (!urls.size) throw new Error('BING_IMAGE_NOT_FOUND')
  return [...urls]
}

async function collectCandidates(query) {
  const unique = new Set()
  const errors = []

  for (let i = 0; i < SEARCH_ATTEMPTS; i++) {
    try {
      const urls = await searchApi(query, i)
      for (const url of urls) {
        unique.add(url)
        if (unique.size >= 30) break
      }
    } catch (error) {
      errors.push(errText(error))
    }

    if (unique.size >= 12) break
  }

  if (unique.size < RESULT_COUNT) {
    try {
      const urls = await searchBingHtml(query)
      for (const url of urls) {
        unique.add(url)
        if (unique.size >= 30) break
      }
    } catch (error) {
      errors.push(errText(error))
    }
  }

  return { urls: [...unique], errors }
}

function imageProxyUrl(url, quality = 82) {
  return 'https://wsrv.nl/?' +
    `url=${encodeURIComponent(url)}` +
    '&w=1280&h=1280&fit=inside&withoutenlargement=1' +
    '&output=jpg' +
    `&q=${quality}`
}

async function downloadImage(url) {
  const tryUrls = [imageProxyUrl(url, 82), imageProxyUrl(url, 68), url]
  let lastError = null

  for (const target of tryUrls) {
    try {
      const response = await fetch(target, {
        signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
        redirect: 'follow',
        headers: {
          Accept: 'image/*,*/*;q=0.8',
          'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.6'
        }
      })

      if (!response.ok) throw new Error(`IMAGE_HTTP_${response.status}`)

      const contentType = String(response.headers.get('content-type') || '').split(';')[0].toLowerCase()
      if (contentType && !contentType.startsWith('image/')) throw new Error(`NOT_IMAGE_${contentType}`)

      const buffer = Buffer.from(await response.arrayBuffer())
      if (buffer.length < 1024) throw new Error('IMAGE_TOO_SMALL')
      if (buffer.length > 12 * 1024 * 1024) throw new Error('IMAGE_TOO_LARGE')

      const proxied = target.includes('wsrv.nl')
      const mime = proxied ? 'image/jpeg' : (contentType || 'image/jpeg')
      const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg'

      return { buffer, mime, ext, sourceUrl: url }
    } catch (error) {
      lastError = error
    }
  }

  throw lastError || new Error('IMAGE_DOWNLOAD_FAILED')
}

async function prepareThreeImages(query) {
  const found = await collectCandidates(query)
  const images = []
  const seen = new Set()

  for (const url of found.urls) {
    if (images.length >= RESULT_COUNT) break
    if (!url || seen.has(url)) continue
    seen.add(url)

    try {
      images.push(await downloadImage(url))
    } catch {}
  }

  if (images.length < RESULT_COUNT) {
    throw new Error(found.errors[0] || `ONLY_${images.length}_VALID_IMAGES`)
  }

  return images.slice(0, RESULT_COUNT)
}

function textOnlyHtml(rich, self, query, count) {
  return `
<h2>${rich.emoji('premium')} IMAGE SEARCH</h2>
<table bordered striped>
<tr><th>${rich.emoji('premium')} Userbot</th><td>${self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`}</td></tr>
<tr><th>${rich.emoji('folder')} Search</th><td><b>${esc(query)}</b></td></tr>
<tr><th>${rich.emoji('chart')} Foto</th><td><b>${count}</b></td></tr>
<tr><th>${rich.emoji('folder')} Mode</th><td><b>RICH SLIDESHOW</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Foto dan informasi pencarian digabung dalam satu Rich Message. Geser slideshow untuk melihat hasil berikutnya.</blockquote>`
}

function slideshowHtml(rich, query, count) {
  const imgs = Array.from({ length: count }, (_, index) =>
    `<img src="tg://photo?id=slide${index + 1}"/>`
  ).join('')

  return `<tg-slideshow>${imgs}<figcaption>${rich.emoji('premium')} ${esc(query)} • ${count} FOTO</figcaption></tg-slideshow>`
}

async function sendNativeRich({ client, msg, rich, html, attachments, fallbackHtml, query }) {
  if (typeof client?.sendRichMessage !== 'function') {
    return rich.reply(fallbackHtml, {
      title: `Image Search • ${query}`,
      description: '3 foto'
    })
  }

  const params = {
    content: {
      type: 'html',
      content: html,
      attachments
    },
    replyTo: msg.id
  }

  try {
    return await client.sendRichMessage(msg.chat.id, params)
  } catch (firstError) {
    try {
      return await client.sendRichMessage(msg.chat.id, {
        ...params,
        content: {
          ...params.content,
          content: stripCustomEmoji(html)
        }
      })
    } catch (secondError) {
      console.warn(`[BIMG RICH FALLBACK] ${errText(firstError)} -> ${errText(secondError)}`)
      return rich.reply(fallbackHtml, {
        title: `Image Search • ${query}`,
        description: '3 foto'
      })
    }
  }
}

export async function run({ client, msg, self, rawArgs, prefix, rich }) {
  const query = String(rawArgs || '').trim()

  if (!query) {
    return rich.reply(`
<h2>${rich.emoji('warning')} FORMAT IMAGE SEARCH</h2>
<table bordered striped>
<tr><th>${rich.emoji('code')} Search</th><td><code>${esc(prefix)}search &lt;nama&gt;</code></td></tr>
<tr><th>${rich.emoji('code')} BIMG</th><td><code>${esc(prefix)}bimg &lt;nama&gt;</code></td></tr>
<tr><th>${rich.emoji('database')} Result</th><td><b>3 FOTO RICH SLIDESHOW</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Masukkan kata kunci gambar yang ingin dicari.</blockquote>`, {
      title: 'Image Search',
      description: 'Cari 3 foto'
    })
  }

  try {
    const images = await prepareThreeImages(query)
    const attachments = {}

    images.forEach((image, index) => {
      attachments[`slide${index + 1}`] = InputMedia.photo(image.buffer, {
        fileName: `search_${index + 1}.${image.ext}`,
        fileMime: image.mime
      })
    })

    const fallbackHtml = textOnlyHtml(rich, self, query, images.length)
    const html = `${slideshowHtml(rich, query, images.length)}\n${fallbackHtml}`

    return await sendNativeRich({
      client,
      msg,
      rich,
      html,
      attachments,
      fallbackHtml,
      query
    })
  } catch (error) {
    return rich.reply(`
<h2>${rich.emoji('cancel')} IMAGE SEARCH GAGAL</h2>
<table bordered striped>
<tr><th>${rich.emoji('folder')} Search</th><td><code>${esc(query)}</code></td></tr>
<tr><th>${rich.emoji('warning')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Coba kata kunci lain atau ulangi beberapa saat lagi.</blockquote>`, {
      title: 'Image Search Gagal',
      description: errText(error)
    })
  }
}
