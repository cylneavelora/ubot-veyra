import { registerMediaAction } from '../core/helpers/media-actions.js'

export const meta = {
  title: 'VIDEO CAPCUT',
  description: 'Download video CapCut dari link share dan ambil video mentah tanpa caption.',
  usage: '{prefix}videocapcut <link capcut>',
  category: 'Downloader',
  emoji: 'premium',
  aliases: ['videocapcut', 'capcut']
}

const API_BASE = String(
  process.env.CAPCUT_DOWNLOAD_API ||
  'http://api.ikyyxd.my.id/download/capcut'
).trim()

const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.CAPCUT_DOWNLOAD_TIMEOUT_MS || 45000)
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

function normalizeCapCutUrl(raw = '') {
  const value = String(raw || '').trim()
  if (!value) return ''

  const firstUrl = value.match(/https?:\/\/[^\s<>"']+/i)?.[0] || ''
  if (!firstUrl) return ''

  try {
    const url = new URL(firstUrl)
    const host = url.hostname.toLowerCase()

    if (
      host === 'capcut.com' ||
      host === 'www.capcut.com' ||
      host.endsWith('.capcut.com')
    ) {
      return url.toString()
    }
  } catch {}

  return ''
}

function normalizeHttpUrl(value = '') {
  const raw = String(value || '').trim()
  if (!/^https?:\/\//i.test(raw)) return ''

  try {
    const url = new URL(raw)
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : ''
  } catch {
    return ''
  }
}

function safeTitle(value = 'capcut') {
  return String(value || 'capcut')
    .replace(/[^\p{L}\p{N}_ -]+/gu, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 48) || 'capcut'
}

function pickVideo(result = {}) {
  const downloads = result?.downloads || {}

  return (
    normalizeHttpUrl(downloads?.hd_no_watermark) ||
    normalizeHttpUrl(downloads?.no_watermark) ||
    normalizeHttpUrl(downloads?.watermark) ||
    normalizeHttpUrl(result?.video) ||
    normalizeHttpUrl(result?.url) ||
    ''
  )
}

async function requestCapCut(sourceUrl = '') {
  const endpoint = new URL(API_BASE)
  endpoint.searchParams.set('url', sourceUrl)

  const response = await fetch(endpoint, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/VideoCapcut'
    }
  })

  if (!response.ok) {
    throw new Error(`CAPCUT_API_HTTP_${response.status}`)
  }

  const json = await response.json()

  if (json?.status !== true || !json?.result) {
    throw new Error(
      clean(json?.message || json?.msg || json?.error || 'CAPCUT_API_RESULT_INVALID')
    )
  }

  const result = json.result || {}
  const videoUrl = pickVideo(result)

  if (!videoUrl) {
    throw new Error('CAPCUT_VIDEO_NOT_FOUND')
  }

  return {
    title: clean(result?.title) || 'CapCut Video',
    owner: clean(result?.owner) || '-',
    thumbnail: normalizeHttpUrl(result?.thumbnail),
    videoUrl,
    hasHd: Boolean(normalizeHttpUrl(result?.downloads?.hd_no_watermark)),
    hasNoWatermark: Boolean(
      normalizeHttpUrl(result?.downloads?.hd_no_watermark) ||
      normalizeHttpUrl(result?.downloads?.no_watermark)
    )
  }
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('rocket')} VIDEO CAPCUT</h1>
<p>${rich.emoji('sparkle')} Download video CapCut dari link share dan ambil versi video mentah langsung ke chat.</p>

<hr>

<table bordered striped>
<tr><th>${rich.emoji('code')} Command</th><td><code>${esc(prefix)}videocapcut &lt;link&gt;</code></td></tr>
<tr><th>${rich.emoji('tag')} Alias</th><td><code>${esc(prefix)}capcut &lt;link&gt;</code></td></tr>
<tr><th>${rich.emoji('check')} Output</th><td><b>VIDEO TANPA CAPTION</b></td></tr>
</table>

<details open>
<summary>${rich.emoji('info')} CONTOH</summary>
<p><code>${esc(prefix)}capcut https://www.capcut.com/tv2/xxxxxxxx/</code></p>
</details>

<footer>${rich.emoji('check')} VIDEO CAPCUT • MEYMELL</footer>`.trim()
}

function resultHtml(rich, data) {
  const preview = data.videoUrl
    ? `
<figure>
<video src="${esc(data.videoUrl)}"></video>
<figcaption>${rich.emoji('rocket')} PREVIEW VIDEO CAPCUT</figcaption>
</figure>`
    : ''

  return `
${preview}

<h1>${rich.emoji('rocket')} VIDEO CAPCUT</h1>
<p>${rich.emoji('check')} Video berhasil ditemukan. Preview di atas adalah video langsung, bukan thumbnail foto.</p>

<hr>

<h2>${rich.emoji('info')} INFORMASI VIDEO</h2>
<table bordered striped>
<tr><th>${rich.emoji('star')} Judul</th><td><b>${esc(data.title)}</b></td></tr>
<tr><th>${rich.emoji('user')} Owner</th><td><b>${esc(data.owner)}</b></td></tr>
<tr><th>${rich.emoji('chart')} Kualitas</th><td><b>${data.hasHd ? 'HD' : 'NORMAL'}</b></td></tr>
<tr><th>${rich.emoji('check')} Watermark</th><td><b>${data.hasNoWatermark ? 'NO WATERMARK' : 'AVAILABLE'}</b></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>READY</b></td></tr>
</table>

<blockquote>${rich.emoji('sparkle')} Tekan tombol <b>AMBIL VIDEO</b>. Userbot akan mengirim video mentah langsung ke chat tanpa caption atau text tambahan.</blockquote>

<footer>${rich.emoji('check')} CAPCUT DOWNLOADER • MEYMELL</footer>`.trim()
}

function errorHtml(rich, prefix, error) {
  return `
<h1>${rich.emoji('cancel')} VIDEO CAPCUT</h1>
<p>Video CapCut belum berhasil diproses.</p>

<table bordered striped>
<tr><th>${rich.emoji('code')} Command</th><td><code>${esc(prefix)}capcut &lt;link&gt;</code></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>

<blockquote>${rich.emoji('info')} Pastikan link berasal dari CapCut dan masih bisa dibuka.</blockquote>

<footer>${rich.emoji('cancel')} VIDEO CAPCUT • FAILED</footer>`.trim()
}

export async function run({
  self,
  msg,
  prefix,
  rich,
  rawArgs
}) {
  const sourceUrl = normalizeCapCutUrl(rawArgs)

  if (!sourceUrl) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'VIDEO CAPCUT',
      description: 'Masukkan link CapCut yang valid.'
    })
  }

  try {
    const data = await requestCapCut(sourceUrl)

    const callbackData = registerMediaAction({
      ownerId: self?.id,
      chatId: msg?.chat?.id,
      kind: 'video',
      url: data.videoUrl,
      fileName: `${safeTitle(data.title)}.mp4`,
      mimeType: 'video/mp4',
      label: data.title,

      // URL download provider bisa expired. Saat tombol ditekan,
      // panggil API lagi untuk mendapatkan URL video terbaru.
      resolveUrls: async () => {
        const fresh = await requestCapCut(sourceUrl)
        return [fresh.videoUrl]
      }
    })

    return rich.reply(resultHtml(rich, data), {
      title: 'VIDEO CAPCUT',
      description: data.title.slice(0, 120),
      replyMarkup: {
        inline_keyboard: [[
          rich.button('AMBIL VIDEO', {
            callbackData,
            style: 'success',
            emoji: 'rocket'
          })
        ]]
      }
    })
  } catch (error) {
    console.error('[VIDEO CAPCUT ERROR]', error?.stack || error?.message || error)

    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'VIDEO CAPCUT • Gagal',
      description: 'Link CapCut belum berhasil diproses.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['videocapcut', 'capcut'], run, {
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    aliases: meta.aliases
  })
}
