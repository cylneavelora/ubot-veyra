export const meta = {
  title: 'SS WEB',
  description: 'Screenshot website dari URL lalu tampilkan hasil foto + Full Rich premium.',
  usage: '{prefix}ssweb <link>',
  category: 'Tools',
  emoji: 'premium',
  aliases: ['ssweb']
}

const API_BASE = String(
  process.env.SSWEB_API ||
  'http://api.ikyyxd.my.id/tools/ssweb'
).trim()

const REQUEST_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.SSWEB_TIMEOUT_MS || 60000)
)

const RICH_EMOJI = {
  stats: '5231200819986047254',
  fire: '5424972470023104089',
  check: '5206607081334906820',
  urgent: '5224607267797606837',
  news: '5456140674028019486',
  admin: '6269097065976961361',
  support: '6120933257044300971',
  sender: '5334998226636390258',
  red: '6122945749870187150',
  green: '5861665979968262792',
  bughdr: '6309739615649538026',
  proses: '5316698440434989602',
  effn: '6104969812792842196',
  effx: '5411590687663608498',
  cd: '6084396322444544568',
  dtk: '6044024639179460298',
  stusr: '5330237710655306682',
  pux: '6125115309650089324',
  fray: '6255963721705719771',
  ausr: '6120541225314426828',
  anam: '6012525821477000612',
  atps: '5857472077547703742',
  aver: '6282641460093260838',
  amode: '6266851803103499415',
  adev: '5830294593945475468',
  multi: '6064617293671831675'
}

const RICH_EMOJI_FALLBACK = {
  stats: '📊',
  fire: '🔥',
  check: '✅',
  urgent: '⚠️',
  news: '📰',
  admin: '🛡️',
  support: '💬',
  sender: '👤',
  red: '🔴',
  green: '🟢',
  bughdr: '🐞',
  proses: '⚙️',
  effn: '✨',
  effx: '💫',
  cd: '⏳',
  dtk: '⏱️',
  stusr: '👥',
  pux: '💎',
  fray: '⚡',
  ausr: '🙋',
  anam: '🏷️',
  atps: '📌',
  aver: '✅',
  amode: '🔧',
  adev: '🧑‍💻',
  multi: '🎯'
}

const CORE_EMOJI_POOL = [
  'premium',
  'sparkle',
  'star',
  'check',
  'folder',
  'pay',
  'time',
  'status',
  'info',
  'rocket',
  'shield',
  'chart',
  'user',
  'image',
  'calendar',
  'location',
  'success',
  'warning',
  'database',
  'code',
  'link'
]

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

function customPremiumEmoji(key) {
  const id = RICH_EMOJI[key]
  if (!id) return ''
  return `<tg-emoji emoji-id="${id}">${RICH_EMOJI_FALLBACK[key] || '✨'}</tg-emoji>`
}

function shuffleArray(input = []) {
  const rows = [...input]
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[rows[i], rows[j]] = [rows[j], rows[i]]
  }
  return rows
}

function createPremiumEmojiDeck(rich) {
  const custom = Object.keys(RICH_EMOJI).map((key) => ({ type: 'custom', key }))
  const core = CORE_EMOJI_POOL.map((key) => ({ type: 'core', key }))
  let deck = shuffleArray([...custom, ...core])

  return function emoji() {
    if (!deck.length) deck = shuffleArray([...custom, ...core])
    const item = deck.shift()

    if (item?.type === 'custom') {
      return customPremiumEmoji(item.key)
    }

    try {
      return rich.emoji(item?.key || 'sparkle')
    } catch {
      return '✨'
    }
  }
}

function normalizeUrl(input = '') {
  let raw = String(input || '').trim()
  if (!raw) return ''

  const firstUrl = raw.match(/https?:\/\/[^\s<>"']+/i)?.[0]
  if (firstUrl) raw = firstUrl

  if (!/^https?:\/\//i.test(raw)) {
    raw = `https://${raw}`
  }

  try {
    const parsed = new URL(raw)
    if (!['http:', 'https:'].includes(parsed.protocol)) return ''
    return parsed.toString()
  } catch {
    return ''
  }
}

async function getReplyText(client, msg) {
  try {
    const replied = await client.getReplyTo(msg)
    return String(
      replied?.text ||
      replied?.caption ||
      replied?.message ||
      replied?.raw?.message ||
      ''
    ).trim()
  } catch {
    return ''
  }
}

async function resolveTargetUrl({ client, msg, rawArgs }) {
  const fromArgs = normalizeUrl(rawArgs)
  if (fromArgs) return fromArgs

  const replyText = await getReplyText(client, msg)
  return normalizeUrl(replyText)
}

function makeApiUrl(targetUrl) {
  const endpoint = new URL(API_BASE)
  endpoint.searchParams.set('url', targetUrl)
  return endpoint.toString()
}

function absoluteUrl(base, value = '') {
  const raw = String(value || '').trim()
  if (!raw) return ''

  if (/^data:/i.test(raw)) return ''
  if (/^blob:/i.test(raw)) return ''

  try {
    return new URL(raw.replaceAll('&amp;', '&'), base).toString()
  } catch {
    return ''
  }
}

function validImageCandidate(url = '') {
  const lower = String(url || '').toLowerCase()
  if (!/^https?:\/\//i.test(lower)) return false
  if (lower.includes('favicon')) return false
  if (lower.includes('/logo')) return false
  if (lower.includes('icon')) return false
  if (lower.endsWith('.svg')) return false
  return true
}

function scoreImage(url = '') {
  const lower = String(url).toLowerCase()
  let score = 0

  if (lower.includes('screenshot')) score += 50
  if (lower.includes('ssweb')) score += 45
  if (lower.includes('capture')) score += 35
  if (lower.includes('preview')) score += 25
  if (lower.includes('result')) score += 20
  if (lower.includes('upload')) score += 12
  if (lower.includes('cdn')) score += 8
  if (/\.(png|jpg|jpeg|webp)(?:\?|$)/i.test(lower)) score += 15

  return score
}

function extractImageFromJson(json, baseUrl) {
  const values = []

  const walk = (value, key = '') => {
    if (typeof value === 'string') {
      if (
        /image|img|screenshot|preview|result|url|src/i.test(key) ||
        /\.(png|jpe?g|webp)(?:\?|$)/i.test(value)
      ) {
        values.push(absoluteUrl(baseUrl, value))
      }
      return
    }

    if (Array.isArray(value)) {
      for (const item of value) walk(item, key)
      return
    }

    if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(v, k)
    }
  }

  walk(json)

  return [...new Set(values)]
    .filter(validImageCandidate)
    .sort((a, b) => scoreImage(b) - scoreImage(a))[0] || ''
}

function extractImageFromHtml(html = '', baseUrl = '') {
  const candidates = []

  const patterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/gi,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/gi,
    /<img[^>]+src=["']([^"']+)["'][^>]*>/gi,
    /<source[^>]+srcset=["']([^"']+)["'][^>]*>/gi,
    /background-image\s*:\s*url\((?:"|')?([^)"']+)(?:"|')?\)/gi,
    /["'](?:image|img|screenshot|preview|result|src)["']\s*:\s*["']([^"']+)["']/gi
  ]

  for (const pattern of patterns) {
    let match
    while ((match = pattern.exec(html)) !== null) {
      const value = String(match[1] || '').split(/\s+/)[0]
      const url = absoluteUrl(baseUrl, value)
      if (url) candidates.push(url)
    }
  }

  return [...new Set(candidates)]
    .filter(validImageCandidate)
    .sort((a, b) => scoreImage(b) - scoreImage(a))[0] || ''
}

async function resolveScreenshot(targetUrl) {
  const apiUrl = makeApiUrl(targetUrl)

  const response = await fetch(apiUrl, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      Accept: 'image/*,application/json,text/html;q=0.9,*/*;q=0.8',
      'Cache-Control': 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/SSWEB'
    }
  })

  if (!response.ok) {
    throw new Error(`SSWEB_HTTP_${response.status}`)
  }

  const finalUrl = response.url || apiUrl
  const contentType = String(response.headers.get('content-type') || '').toLowerCase()

  // Jika endpoint ternyata redirect langsung ke file image.
  if (contentType.startsWith('image/')) {
    return {
      apiUrl,
      imageUrl: finalUrl,
      mode: 'DIRECT IMAGE'
    }
  }

  if (contentType.includes('application/json')) {
    const json = await response.json().catch(() => null)
    if (!json) throw new Error('SSWEB_JSON_INVALID')

    const imageUrl = extractImageFromJson(json, finalUrl)
    if (!imageUrl) throw new Error('SSWEB_IMAGE_NOT_FOUND')

    return {
      apiUrl,
      imageUrl,
      mode: 'JSON IMAGE'
    }
  }

  const html = await response.text()
  const imageUrl = extractImageFromHtml(html, finalUrl)

  if (!imageUrl) {
    throw new Error('SSWEB_IMAGE_NOT_FOUND')
  }

  return {
    apiUrl,
    imageUrl,
    mode: 'HTML RESULT'
  }
}

function helpHtml(rich, prefix) {
  const emoji = createPremiumEmojiDeck(rich)

  return `
<h1>${emoji()} SS WEB ${emoji()}</h1>
<p>${emoji()} Screenshot website langsung dari URL dengan hasil <b>foto + Full Rich</b>.</p>
<hr>
<h2>${emoji()} CARA PAKAI</h2>
<table bordered striped>
<tr><th>${emoji()} Command</th><td><code>${esc(prefix)}ssweb &lt;link website&gt;</code></td></tr>
<tr><th>${emoji()} Contoh</th><td><code>${esc(prefix)}ssweb https://www.view-page-source.com/</code></td></tr>
<tr><th>${emoji()} Input</th><td><b>URL WEBSITE</b></td></tr>
<tr><th>${emoji()} Output</th><td><b>SCREENSHOT + RICH TEXT</b></td></tr>
</table>
<details open>
<summary>${emoji()} INFO</summary>
<p>${emoji()} Bisa juga reply pesan yang berisi URL lalu kirim <code>${esc(prefix)}ssweb</code>.</p>
</details>
<footer>${emoji()} SS WEB • PREMIUM RICH • SCREENSHOT READY</footer>`.trim()
}

function resultHtml(rich, { targetUrl, imageUrl, mode }) {
  const emoji = createPremiumEmojiDeck(rich)

  let host = '-'
  try {
    host = new URL(targetUrl).hostname
  } catch {}

  return `
<img src="${esc(imageUrl)}"/>

<h1>${emoji()} SS WEB BERHASIL ${emoji()}</h1>
<p>${emoji()} Screenshot website berhasil dibuat dan ditampilkan langsung bersama <b>Full Rich Message</b>.</p>

<hr>

<h2>${emoji()} WEBSITE INFORMATION</h2>
<table bordered striped>
<tr><th>${emoji()} Host</th><td><b>${esc(host)}</b></td></tr>
<tr><th>${emoji()} Website</th><td><code>${esc(targetUrl)}</code></td></tr>
<tr><th>${emoji()} Mode</th><td><b>${esc(mode)}</b></td></tr>
<tr><th>${emoji()} Status</th><td><b>SUCCESS • SCREENSHOT READY</b></td></tr>
</table>

<details open>
<summary>${emoji()} HASIL SCREENSHOT</summary>
<p>${emoji()} Screenshot website sudah selesai dibuat dan siap dilihat langsung di atas.</p>
</details>

<footer>${emoji()} SS WEB • ${emoji()} FULL RICH • ${emoji()} PREMIUM EMOJI</footer>`.trim()
}

function errorHtml(rich, prefix, error) {
  const emoji = createPremiumEmojiDeck(rich)

  return `
<h1>${emoji()} SS WEB GAGAL</h1>
<p>${emoji()} Screenshot website belum berhasil dibuat.</p>
<hr>
<table bordered striped>
<tr><th>${emoji()} Format</th><td><code>${esc(prefix)}ssweb https://example.com</code></td></tr>
<tr><th>${emoji()} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<details open>
<summary>${emoji()} COBA LAGI</summary>
<p>${emoji()} Pastikan website bisa dibuka publik dan URL valid.</p>
</details>
<footer>${emoji()} SS WEB • REQUEST FAILED</footer>`.trim()
}

export async function run({ client, msg, rawArgs, prefix, rich }) {
  const targetUrl = await resolveTargetUrl({
    client,
    msg,
    rawArgs
  })

  if (!targetUrl) {
    return rich.reply(helpHtml(rich, prefix), {
      title: 'SS WEB',
      description: 'Screenshot website • Foto + Full Rich'
    })
  }

  try {
    const result = await resolveScreenshot(targetUrl)

    return rich.reply(
      resultHtml(rich, {
        targetUrl,
        imageUrl: result.imageUrl,
        mode: result.mode
      }),
      {
        title: 'SS WEB • Screenshot Berhasil',
        description: new URL(targetUrl).hostname,
        thumbnailUrl: result.imageUrl
      }
    )
  } catch (error) {
    console.error('[SSWEB ERROR]', error?.stack || error?.message || error)

    return rich.reply(errorHtml(rich, prefix, error), {
      title: 'SS WEB • Gagal',
      description: errText(error)
    })
  }
}

export default function register({ registry }) {
  registry.register(
    ['ssweb'],
    run,
    {
      title: meta.title,
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
