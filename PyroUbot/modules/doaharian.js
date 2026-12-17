export const meta = {
  title: 'Doa Harian',
  description: 'Cari doa harian Islam berdasarkan kata kunci dan tampilkan hasil sebagai Full Rich Message.',
  usage: '{prefix}doaharian <kata kunci>',
  category: 'Islamic',
  emoji: 'premium',
  aliases: ['doa']
}

const API_ENDPOINT = 'https://api-faa.my.id/faa/doa'
const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.DOAHARIAN_API_TIMEOUT_MS || 30000)
)

const MAX_RESULTS = Math.max(
  1,
  Math.min(10, Number(process.env.DOAHARIAN_MAX_RESULTS || 5))
)

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function clean(value = '') {
  return String(value ?? '').trim()
}

function safeError(error) {
  const raw = String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )

  // Jangan pernah bocorkan endpoint/API URL ke output Telegram.
  return raw
    .replace(/https?:\/\/\S+/gi, '[API]')
    .slice(0, 180)
}

function normalizeRow(row = {}, index = 0) {
  return {
    title: clean(
      row?.doa ||
      row?.judul ||
      row?.title ||
      row?.name ||
      `Doa ${index + 1}`
    ),
    arabic: clean(
      row?.ayat ||
      row?.arab ||
      row?.arabic ||
      row?.text_arab ||
      ''
    ),
    latin: clean(
      row?.latin ||
      row?.transliteration ||
      row?.text_latin ||
      ''
    ),
    meaning: clean(
      row?.artinya ||
      row?.arti ||
      row?.translation ||
      row?.meaning ||
      ''
    ),
    source: clean(
      row?.source ||
      row?.sumber ||
      row?.referensi ||
      ''
    )
  }
}

async function fetchDoa(query) {
  const url = new URL(API_ENDPOINT)
  url.searchParams.set('q', query)

  const response = await fetch(url, {
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    redirect: 'follow',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Celine-Userbot/DoaHarian'
    }
  })

  if (!response.ok) {
    throw new Error(`API_HTTP_${response.status}`)
  }

  let json
  try {
    json = await response.json()
  } catch {
    throw new Error('API_RESPONSE_INVALID')
  }

  if (!json || typeof json !== 'object') {
    throw new Error('API_RESPONSE_EMPTY')
  }

  const rawData = Array.isArray(json.data)
    ? json.data
    : Array.isArray(json.result)
      ? json.result
      : Array.isArray(json.results)
        ? json.results
        : []

  return {
    ok: Boolean(json.status ?? json.success ?? rawData.length),
    creator: clean(json.creator || ''),
    query: clean(json.query || query),
    total: Number(json.jumlah ?? json.total ?? rawData.length) || rawData.length,
    data: rawData.map(normalizeRow)
  }
}

function formatUsage(rich, prefix) {
  return `
<h2>${rich.emoji('premium')} DOA HARIAN</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}doaharian kata kunci</code></td>
</tr>
<tr>
  <th>${rich.emoji('sparkle')} Contoh</th>
  <td><code>${esc(prefix)}doaharian doa makan</code></td>
</tr>
<tr>
  <th>${rich.emoji('search')} Alias</th>
  <td><code>${esc(prefix)}doa doa makan</code></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Masukkan kata kunci doa yang ingin dicari. Hasil akan ditampilkan sebagai Rich Message lengkap dengan ayat, latin, arti, dan sumber.</blockquote>`
}

function formatResult(rich, row, {
  query,
  index,
  shown,
  total
}) {
  const title = row.title || `Doa ${index + 1}`

  return `
<h2>${rich.emoji('premium')} ${esc(title)}</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('search')} Pencarian</th>
  <td><code>${esc(query)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('database')} Hasil</th>
  <td><b>${index + 1}/${shown}</b>${total > shown ? ` • total ${total}` : ''}</td>
</tr>
${row.source ? `
<tr>
  <th>${rich.emoji('info')} Sumber</th>
  <td><b>${esc(row.source)}</b></td>
</tr>` : ''}
</table>

<h3>${rich.emoji('sparkle')} AYAT</h3>
<blockquote>${row.arabic ? esc(row.arabic) : '<i>Tidak tersedia</i>'}</blockquote>

<h3>${rich.emoji('code')} LATIN</h3>
<blockquote>${row.latin ? esc(row.latin) : '<i>Tidak tersedia</i>'}</blockquote>

<h3>${rich.emoji('heart')} ARTINYA</h3>
<blockquote>${row.meaning ? esc(row.meaning) : '<i>Tidak tersedia</i>'}</blockquote>`
}

async function run({
  rawArgs,
  prefix,
  rich
}) {
  const query = clean(rawArgs)

  if (!query) {
    return rich.reply(
      formatUsage(rich, prefix),
      {
        title: 'Doa Harian',
        description: `${prefix}doaharian kata kunci`
      }
    )
  }

  let result
  try {
    result = await fetchDoa(query)
  } catch (error) {
    console.error('[DOAHARIAN ERROR]', error)

    return rich.reply(`
<h2>${rich.emoji('warning')} DOA TIDAK DAPAT DIMUAT</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('search')} Pencarian</th>
  <td><code>${esc(query)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>COBA LAGI NANTI</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Layanan doa sedang tidak merespons dengan normal. Silakan ulangi beberapa saat lagi.</blockquote>`, {
      title: 'Doa Harian',
      description: safeError(error)
    })
  }

  const rows = result.data
    .filter((row) =>
      row.title ||
      row.arabic ||
      row.latin ||
      row.meaning
    )
    .slice(0, MAX_RESULTS)

  if (!rows.length) {
    return rich.reply(`
<h2>${rich.emoji('search')} DOA TIDAK DITEMUKAN</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Kata Kunci</th>
  <td><code>${esc(query)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('database')} Hasil</th>
  <td><b>0</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Coba gunakan kata kunci yang lebih singkat, misalnya <code>makan</code>, <code>tidur</code>, <code>hujan</code>, atau <code>masjid</code>.</blockquote>`, {
      title: 'Doa Harian',
      description: `Tidak ditemukan: ${query}`
    })
  }

  const shown = rows.length
  const total = Math.max(result.total, shown)

  for (let i = 0; i < rows.length; i++) {
    await rich.reply(
      formatResult(rich, rows[i], {
        query: result.query || query,
        index: i,
        shown,
        total
      }),
      {
        title: rows[i].title || 'Doa Harian',
        description: `${result.query || query} • ${i + 1}/${shown}`
      }
    )
  }

  return true
}

export default function register({ registry }) {
  registry.register(
    ['doaharian', 'doa'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
