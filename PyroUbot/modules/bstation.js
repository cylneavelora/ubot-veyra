export const meta = {
  title: 'BSTATION SEARCH',
  description: 'Cari video Bstation/Bilibili lalu ambil 1 hasil random.',
  usage: '{prefix}bstation <judul>',
  category: 'Search',
  emoji: 'premium',
  aliases: ['bstation', 'bstationsearch', 'bsearch']
}

const API_BASE = String(
  process.env.BSTATION_SEARCH_API ||
  'https://v2.api-varhad.my.id/search/bstation'
).trim()

const API_TIMEOUT_MS = Math.max(
  8000,
  Number(process.env.BSTATION_TIMEOUT_MS || 25000)
)

const LAST_RESULT_KEY =
  Symbol.for('celine.bstation.last-result.v1')

function clean(value = '') {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function normalizeUrl(value = '') {
  const raw = clean(value)
  if (!raw) return ''

  try {
    const url = new URL(raw)
    if (!/^https?:$/i.test(url.protocol)) return ''
    return url.toString()
  } catch {
    return ''
  }
}

function randomInt(min, max) {
  const a = Math.ceil(Number(min) || 0)
  const b = Math.floor(Number(max) || a)
  return Math.floor(
    Math.random() * (b - a + 1)
  ) + a
}

function getLastStore() {
  if (
    globalThis[LAST_RESULT_KEY] instanceof Map
  ) {
    return globalThis[LAST_RESULT_KEY]
  }

  const map = new Map()
  globalThis[LAST_RESULT_KEY] = map
  return map
}

function normalizeResults(value = []) {
  const out = []
  const seen = new Set()

  for (
    const item
    of Array.isArray(value) ? value : []
  ) {
    const link =
      normalizeUrl(item?.link)

    if (!link || seen.has(link)) {
      continue
    }

    seen.add(link)

    out.push({
      link,
      title:
        clean(item?.title) ||
        'Bstation Video',
      views:
        clean(item?.views) ||
        '-'
    })
  }

  return out
}

async function fetchSearch(query) {
  const endpoint =
    new URL(API_BASE)

  endpoint.searchParams.set(
    'q',
    query
  )

  const response =
    await fetch(
      endpoint.toString(),
      {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal:
          AbortSignal.timeout(
            API_TIMEOUT_MS
          ),
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
          'User-Agent':
            'Mozilla/5.0 CelineUserbot/BstationSearch'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `BSTATION_HTTP_${response.status}`
    )
  }

  const json =
    await response
      .json()
      .catch(() => null)

  if (
    json?.status !== true ||
    !Array.isArray(json?.result)
  ) {
    throw new Error(
      'BSTATION_RESPONSE_INVALID'
    )
  }

  const results =
    normalizeResults(json.result)

  if (!results.length) {
    throw new Error(
      'BSTATION_RESULT_EMPTY'
    )
  }

  return results
}

function pickRandom(
  results = [],
  bucket = 'global'
) {
  const list =
    Array.isArray(results)
      ? results
      : []

  if (!list.length) {
    return null
  }

  const store =
    getLastStore()

  const last =
    store.get(bucket) ||
    ''

  let pool = list

  if (
    list.length > 1 &&
    last
  ) {
    const filtered =
      list.filter(
        (item) =>
          item.link !== last
      )

    if (filtered.length) {
      pool = filtered
    }
  }

  const picked =
    pool[
      randomInt(
        0,
        pool.length - 1
      )
    ] ||
    list[0]

  if (picked?.link) {
    store.set(
      bucket,
      picked.link
    )
  }

  return picked
}

function usageHtml(
  rich,
  prefix = '.'
) {
  return `
<h1>${rich.emoji('rocket')} BSTATION SEARCH</h1>
<p>${rich.emoji('sparkle')} Cari video di <b>Bstation/Bilibili</b> berdasarkan judul, lalu bot akan memilih <b>1 hasil random</b>.</p>
<hr>
<h2>${rich.emoji('info')} CARA PAKAI</h2>
<table bordered striped compact>
<tr><th>${rich.emoji('module')} Command</th><td><code>${esc(prefix)}bstation &lt;judul&gt;</code></td></tr>
<tr><th>${rich.emoji('tag')} Contoh</th><td><code>${esc(prefix)}bstation upin ipin</code></td></tr>
<tr><th>${rich.emoji('check')} Output</th><td><b>1 HASIL RANDOM</b></td></tr>
<tr><th>${rich.emoji('status')} Sumber</th><td><b>BSTATION / BILIBILI</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('sparkle')} CATATAN</summary>
<p>Kalau hasil pencarian ada banyak, bot hanya mengirim <b>satu video random</b>. Ketik command lagi untuk mendapat hasil lain.</p>
</details>
<footer>${rich.emoji('check')} BSTATION SEARCH • MEYMELL</footer>`.trim()
}

function resultHtml(
  rich,
  item,
  query
) {
  return `
<h1>${rich.emoji('rocket')} BSTATION SEARCH</h1>
<p>${rich.emoji('check')} Ditemukan hasil random untuk pencarian <b>${esc(query)}</b>.</p>
<hr>
<h2>${rich.emoji('star')} ${esc(item.title)}</h2>
<blockquote>${rich.emoji('chart')} <b>${esc(item.views)}</b></blockquote>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('module')} Platform</th><td><b>Bstation / Bilibili</b></td></tr>
<tr><th>${rich.emoji('tag')} Keyword</th><td><b>${esc(query)}</b></td></tr>
<tr><th>${rich.emoji('chart')} Views</th><td><b>${esc(item.views)}</b></td></tr>
<tr><th>${rich.emoji('check')} Status</th><td><b>READY • RANDOM RESULT</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('sparkle')} BUKA VIDEO</summary>
<p>Tekan tombol <b>BUKA BSTATION</b> untuk langsung membuka video hasil pencarian ini.</p>
</details>
<footer>${rich.emoji('check')} BSTATION SEARCH • RANDOM • MEYMELL</footer>`.trim()
}

function errorHtml(
  rich,
  prefix = '.',
  query = ''
) {
  return `
<h1>${rich.emoji('cancel')} BSTATION SEARCH</h1>
<p>${rich.emoji('time')} Hasil belum bisa diambil sekarang.</p>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('module')} Command</th><td><code>${esc(prefix)}bstation upin ipin</code></td></tr>
<tr><th>${rich.emoji('tag')} Keyword</th><td><b>${esc(query || '-')}</b></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>COBA LAGI</b></td></tr>
</table>
<details open>
<summary>${rich.emoji('info')} CATATAN</summary>
<p>Coba keyword lain atau ulangi command beberapa saat lagi.</p>
</details>
<footer>${rich.emoji('cancel')} BSTATION SEARCH • RETRY</footer>`.trim()
}

export async function run({
  prefix,
  rich,
  msg,
  rawArgs
}) {
  const query =
    clean(rawArgs)

  if (!query) {
    return rich.reply(
      usageHtml(
        rich,
        prefix
      ),
      {
        title:
          'BSTATION SEARCH',
        description:
          'Masukkan judul video yang mau dicari.'
      }
    )
  }

  try {
    const results =
      await fetchSearch(query)

    const bucket =
      `${msg?.chat?.id || 'global'}:${query.toLowerCase()}`

    const picked =
      pickRandom(
        results,
        bucket
      )

    if (!picked) {
      throw new Error(
        'BSTATION_PICK_EMPTY'
      )
    }

    return rich.reply(
      resultHtml(
        rich,
        picked,
        query
      ),
      {
        title:
          'BSTATION SEARCH',
        description:
          clean(picked.title)
            .slice(0, 120),
        replyMarkup: {
          inline_keyboard: [[
            rich.button(
              'BUKA BSTATION',
              {
                url:
                  picked.link,
                style:
                  'primary',
                emoji:
                  'rocket'
              }
            )
          ]]
        }
      }
    )
  } catch (error) {
    console.error(
      '[BSTATION SEARCH ERROR]',
      error?.message ||
      error
    )

    return rich.reply(
      errorHtml(
        rich,
        prefix,
        query
      ),
      {
        title:
          'BSTATION SEARCH • Gagal',
        description:
          'Belum bisa mengambil hasil saat ini.'
      }
    )
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'bstation',
      'bstationsearch',
      'bsearch'
    ],
    run,
    {
      title:
        meta.title,
      description:
        meta.description,
      usage:
        meta.usage,
      category:
        meta.category,
      emoji:
        meta.emoji,
      aliases:
        meta.aliases
    }
  )
}
