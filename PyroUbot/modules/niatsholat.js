export const meta = {
  title: 'NIAT SHOLAT',
  description: 'Lihat niat sholat fardhu lengkap Arab, Latin, dan artinya.',
  usage: '{prefix}niatsholat <subuh|dzuhur|ashar|maghrib|isya>',
  category: 'Islamic',
  emoji: 'premium',
  aliases: ['niatsholat']
}

const API_BASES = [
  'https://api.ikyyxd.my.id/islamic/niatsholat',
  'http://api.ikyyxd.my.id/islamic/niatsholat'
]

const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.NIATSHOLAT_TIMEOUT_MS || 45000)
)

const RICH_EMOJI = {
  sparkle: { id: '5461151367559141950', fallback: '✨' },
  rocket: { id: '5217880283860194582', fallback: '🚀' },
  box: { id: '5463172695132745432', fallback: '📦' },
  user: { id: '4972406813946282823', fallback: '👤' },
  tag: { id: '5987802868734760945', fallback: '🏷️' },
  chart: { id: '6032808241891644148', fallback: '📊' },
  status: { id: '5890847821728322055', fallback: '⚡️' },
  time: { id: '5386367538735104399', fallback: '⌛' },
  check: { id: '5764701999429849874', fallback: '✅' },
  star: { id: '6030643930561778170', fallback: '⭐' },
  info: { id: '5204242830687494041', fallback: '🧾' },
  fire: { id: '5424972470023104089', fallback: '🔥' },
  green: { id: '5861665979968262792', fallback: '🟢' },
  multi: { id: '6064617293671831675', fallback: '🎯' }
}

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function premiumEmoji(key = 'sparkle') {
  const item = RICH_EMOJI[key] || RICH_EMOJI.sparkle
  return `<tg-emoji emoji-id="${item.id}">${item.fallback}</tg-emoji>`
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

function normalizeSholat(input = '') {
  const raw = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, '')

  const aliases = {
    subuh: 'subuh',
    shubuh: 'subuh',
    fajr: 'subuh',

    dzuhur: 'dzuhur',
    zuhur: 'dzuhur',
    dhuhur: 'dzuhur',
    dzohor: 'dzuhur',

    ashar: 'ashar',
    asar: 'ashar',

    maghrib: 'maghrib',
    magrib: 'maghrib',

    isya: 'isya',
    isyaa: 'isya',
    isha: 'isya'
  }

  return aliases[raw] || ''
}

function prettySholat(value = '') {
  const map = {
    subuh: 'Subuh',
    dzuhur: 'Dzuhur',
    ashar: 'Ashar',
    maghrib: 'Maghrib',
    isya: 'Isya'
  }
  return map[value] || value
}

async function fetchNiat(sholat) {
  let lastError = null

  for (const base of API_BASES) {
    try {
      const endpoint = new URL(base)
      endpoint.searchParams.set('sholat', sholat)

      const response = await fetch(endpoint, {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
          'User-Agent': 'Mozilla/5.0 CelineUserbot/NiatSholat'
        }
      })

      if (!response.ok) {
        throw new Error(`NIATSHOLAT_HTTP_${response.status}`)
      }

      const json = await response.json().catch(() => null)

      if (
        json?.status !== true ||
        !json?.result ||
        typeof json.result !== 'object'
      ) {
        throw new Error(
          String(
            json?.message ||
            json?.error ||
            'NIATSHOLAT_RESULT_INVALID'
          )
        )
      }

      const arab = String(json.result.arab || '').trim()
      const latin = String(json.result.latin || '').trim()
      const arti = String(json.result.arti || '').trim()

      if (!arab && !latin && !arti) {
        throw new Error('NIATSHOLAT_RESULT_EMPTY')
      }

      return {
        sholat: normalizeSholat(json.sholat) || sholat,
        arab,
        latin,
        arti
      }
    } catch (error) {
      lastError = error
    }
  }

  throw lastError || new Error('NIATSHOLAT_API_FAILED')
}

function helpHtml(prefix = '.') {
  return `
<h1>${premiumEmoji('star')} NIAT SHOLAT ${premiumEmoji('sparkle')}</h1>
<p>${premiumEmoji('info')} Lihat niat sholat fardhu lengkap dalam <b>Arab, Latin, dan Artinya</b>.</p>

<hr>

<h2>${premiumEmoji('multi')} CARA PAKAI</h2>
<table bordered striped>
<tr><th>${premiumEmoji('rocket')} Command</th><td><code>${esc(prefix)}niatsholat &lt;sholat&gt;</code></td></tr>
<tr><th>${premiumEmoji('tag')} Subuh</th><td><code>${esc(prefix)}niatsholat subuh</code></td></tr>
<tr><th>${premiumEmoji('tag')} Dzuhur</th><td><code>${esc(prefix)}niatsholat dzuhur</code></td></tr>
<tr><th>${premiumEmoji('tag')} Ashar</th><td><code>${esc(prefix)}niatsholat ashar</code></td></tr>
<tr><th>${premiumEmoji('tag')} Maghrib</th><td><code>${esc(prefix)}niatsholat maghrib</code></td></tr>
<tr><th>${premiumEmoji('tag')} Isya</th><td><code>${esc(prefix)}niatsholat isya</code></td></tr>
</table>

<details open>
<summary>${premiumEmoji('check')} SHOLAT TERSEDIA</summary>
<p><b>SUBUH • DZUHUR • ASHAR • MAGHRIB • ISYA</b></p>
</details>

<footer>${premiumEmoji('green')} MEYMELL • NIAT SHOLAT • FULL RICH</footer>`.trim()
}

function resultHtml(data) {
  const name = prettySholat(data.sholat)

  return `
<h1>${premiumEmoji('star')} NIAT SHOLAT ${esc(name.toUpperCase())} ${premiumEmoji('sparkle')}</h1>
<p>${premiumEmoji('check')} Niat sholat <b>${esc(name)}</b> berhasil ditemukan.</p>

<hr>

<h2>${premiumEmoji('info')} NIAT DALAM BAHASA ARAB</h2>
<p><b>${esc(data.arab || '-')}</b></p>

<hr>

<h2>${premiumEmoji('rocket')} LATIN</h2>
<p>${esc(data.latin || '-')}</p>

<hr>

<h2>${premiumEmoji('fire')} ARTINYA</h2>
<p>${esc(data.arti || '-')}</p>

<hr>

<table bordered striped>
<tr><th>${premiumEmoji('tag')} Sholat</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${premiumEmoji('user')} Creator</th><td><b>MEYMELL</b></td></tr>
<tr><th>${premiumEmoji('status')} Status</th><td><b>READY • VERIFIED RESPONSE</b></td></tr>
</table>

<details>
<summary>${premiumEmoji('info')} INFORMASI</summary>
<p>${premiumEmoji('sparkle')} Gunakan fitur ini sebagai bantuan bacaan niat sholat fardhu.</p>
</details>

<footer>${premiumEmoji('green')} MEYMELL • ${esc(name.toUpperCase())} • PREMIUM RICH</footer>`.trim()
}

function errorHtml(prefix, error) {
  return `
<h1>${premiumEmoji('fire')} NIAT SHOLAT GAGAL</h1>
<p>${premiumEmoji('info')} Data niat sholat belum berhasil diambil.</p>

<table bordered striped>
<tr><th>${premiumEmoji('rocket')} Format</th><td><code>${esc(prefix)}niatsholat maghrib</code></td></tr>
<tr><th>${premiumEmoji('fire')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>

<footer>${premiumEmoji('status')} MEYMELL • NIAT SHOLAT • FAILED</footer>`.trim()
}

export async function run({ rawArgs, prefix, rich }) {
  const sholat = normalizeSholat(rawArgs)

  if (!sholat) {
    return rich.reply(helpHtml(prefix), {
      title: 'NIAT SHOLAT',
      description: 'Subuh • Dzuhur • Ashar • Maghrib • Isya'
    })
  }

  try {
    const data = await fetchNiat(sholat)

    return rich.reply(resultHtml(data), {
      title: `NIAT SHOLAT • ${prettySholat(data.sholat)}`,
      description: 'Arab • Latin • Arti • Creator MEYMELL'
    })
  } catch (error) {
    console.error('[NIATSHOLAT ERROR]', error?.stack || error?.message || error)

    return rich.reply(errorHtml(prefix, error), {
      title: 'NIAT SHOLAT • Gagal',
      description: errText(error)
    })
  }
}

export default function register({ registry }) {
  registry.register(
    ['niatsholat'],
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
