export const meta = {
  title: 'Quote Bucen',
  description: 'Ambil quote bucin random dan tampilkan dalam Rich Message.',
  usage: '{prefix}bucin',
  category: 'Fun',
  emoji: 'premium',
  aliases: ['quotebucin', 'qbucin']
}

const API_URL = 'https://api-faa.my.id/faa/quote-bucin'
const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.BUCIN_API_TIMEOUT_MS || 30000)
)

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
    .replace(/https?:\/\/\S+/gi, '[API]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180)
}

async function fetchBucin() {
  const response = await fetch(API_URL, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/QuoteBucin'
    }
  })

  if (!response.ok) {
    throw new Error(`API_HTTP_${response.status}`)
  }

  const json = await response.json().catch(() => null)

  if (!json || json.status === false) {
    throw new Error(
      String(json?.message || json?.error || 'QUOTE_BUCIN_FAILED')
    )
  }

  const quote = String(
    json.quote ||
    json.data?.quote ||
    json.result?.quote ||
    json.result ||
    ''
  ).trim()

  if (!quote) {
    throw new Error('QUOTE_BUCIN_EMPTY')
  }

  return { quote }
}

function resultHtml(rich, data) {
  return `
<h2>${rich.emoji('heart')} QUOTE BUCIN</h2>

<blockquote>${rich.emoji('sparkle')} <b>${esc(data.quote)}</b></blockquote>`
}

function errorHtml(rich, error) {
  return `
<h2>${rich.emoji('cancel')} QUOTE BUCIN GAGAL</h2>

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

<blockquote>${rich.emoji('time')} Coba jalankan command lagi beberapa saat lagi.</blockquote>`
}

export async function run({ rich }) {
  try {
    const data = await fetchBucin()

    // Rich-only: output dikirim lewat rich.reply.
    // Core userbot akan memakai Guest Chat Mode sebagai route utama.
    return rich.reply(
      resultHtml(rich, data),
      {
        title: 'Quote Bucen',
        description: data.quote.slice(0, 100)
      }
    )
  } catch (error) {
    console.error('[QUOTE BUCIN ERROR]', errText(error))

    return rich.reply(
      errorHtml(rich, error),
      {
        title: 'Quote Bucen',
        description: errText(error)
      }
    )
  }
}

export default function register({
  registry
}) {
  registry.register(
    ['bucin', 'quotebucin', 'qbucin'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
