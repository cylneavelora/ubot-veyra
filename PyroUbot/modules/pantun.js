export const meta = {
  title: 'Pantun',
  description: 'Ambil pantun random dan tampilkan dalam Rich Message.',
  usage: '{prefix}pantun',
  category: 'Fun',
  emoji: 'premium',
  aliases: ['pantunrandom']
}

const API_URL = 'https://api-faa.my.id/faa/pantun'
const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.PANTUN_API_TIMEOUT_MS || 30000)
)

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function escLines(value = '') {
  return esc(value).replace(/\r?\n/g, '<br>')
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

async function fetchPantun() {
  const response = await fetch(API_URL, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/Pantun'
    }
  })

  if (!response.ok) {
    throw new Error(`API_HTTP_${response.status}`)
  }

  const json = await response.json().catch(() => null)

  if (!json || json.status === false) {
    throw new Error(
      String(json?.message || json?.error || 'PANTUN_FAILED')
    )
  }

  const pantun = String(
    json.pantun ||
    json.data?.pantun ||
    json.result?.pantun ||
    json.result ||
    ''
  ).trim()

  if (!pantun) {
    throw new Error('PANTUN_EMPTY')
  }

  return { pantun }
}

function resultHtml(rich, data) {
  return `
<h2>${rich.emoji('premium')} PANTUN</h2>

<blockquote>${rich.emoji('sparkle')} <b>${escLines(data.pantun)}</b></blockquote>`
}

function errorHtml(rich, error) {
  return `
<h2>${rich.emoji('cancel')} PANTUN GAGAL</h2>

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
    const data = await fetchPantun()

    return rich.reply(
      resultHtml(rich, data),
      {
        title: 'Pantun',
        description: data.pantun.replace(/\s+/g, ' ').slice(0, 100)
      }
    )
  } catch (error) {
    console.error('[PANTUN ERROR]', errText(error))

    return rich.reply(
      errorHtml(rich, error),
      {
        title: 'Pantun',
        description: errText(error)
      }
    )
  }
}

export default function register({
  registry
}) {
  registry.register(
    ['pantun', 'pantunrandom'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
