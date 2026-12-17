export const meta = {
  title: 'Arti Nama',
  description: 'Cari arti dan makna sebuah nama lalu tampilkan sebagai Rich Message.',
  usage: '{prefix}artinama <nama>',
  category: 'Fun',
  emoji: 'premium',
  aliases: []
}

const API_ENDPOINT = 'https://api-faa.my.id/faa/arti-nama'
const API_TIMEOUT_MS = Math.max(
  8000,
  Number(process.env.ARTINAMA_API_TIMEOUT_MS || 20000)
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

async function fetchArtiNama(nama) {
  const url = new URL(API_ENDPOINT)
  url.searchParams.set('nama', nama)

  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/ArtiNama'
    }
  })

  if (!response.ok) {
    throw new Error(`API_HTTP_${response.status}`)
  }

  const json = await response.json().catch(() => null)

  if (!json || typeof json !== 'object') {
    throw new Error('API_RESPONSE_INVALID')
  }

  if (json.status === false) {
    throw new Error(
      clean(json.message || json.error || 'ARTI_NAMA_FAILED')
    )
  }

  const result = {
    nama: clean(
      json.nama ||
      json.data?.nama ||
      json.result?.nama ||
      nama
    ),
    arti: clean(
      json.arti ||
      json.data?.arti ||
      json.result?.arti ||
      json.data?.meaning ||
      json.result?.meaning ||
      ''
    ),
    catatan: clean(
      json.catatan ||
      json.data?.catatan ||
      json.result?.catatan ||
      json.note ||
      ''
    )
  }

  if (!result.arti) {
    throw new Error('ARTI_NAMA_EMPTY')
  }

  return result
}

function usageHtml(rich, prefix) {
  return `
<h2>${rich.emoji('premium')} ARTI NAMA</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}artinama &lt;nama&gt;</code></td>
</tr>
<tr>
  <th>${rich.emoji('sparkle')} Contoh</th>
  <td><code>${esc(prefix)}artinama celine</code></td>
</tr>
<tr>
  <th>${rich.emoji('info')} Input</th>
  <td><b>NAMA BEBAS • SUPPORT SPASI</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Masukkan nama yang ingin dicari arti dan maknanya.</blockquote>`
}

function resultHtml(rich, data) {
  return `
<h2>${rich.emoji('premium')} ARTI NAMA</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Nama</th>
  <td><b>${esc(data.nama)}</b></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>BERHASIL DITEMUKAN</b></td>
</tr>
</table>

<h3>${rich.emoji('sparkle')} ARTI &amp; MAKNA</h3>
<blockquote>${esc(data.arti)}</blockquote>

${data.catatan ? `<details open>
<summary>${rich.emoji('info')} Catatan</summary>
<p>${esc(data.catatan)}</p>
</details>` : ''}

<footer>${rich.emoji('premium')} ARTI NAMA • ${String(process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra')}</footer>`
}

function errorHtml(rich, nama, error) {
  return `
<h2>${rich.emoji('cancel')} ARTI NAMA GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Nama</th>
  <td><code>${esc(nama || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(safeError(error))}</code></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>FAILED</b></td>
</tr>
</table>

<blockquote>${rich.emoji('time')} Coba ulangi beberapa saat lagi atau gunakan nama lain.</blockquote>`
}

export async function run({
  rawArgs,
  prefix,
  rich
}) {
  const nama = clean(rawArgs)

  if (!nama) {
    return rich.reply(
      usageHtml(rich, prefix),
      {
        title: 'Arti Nama',
        description: `${prefix}artinama celine`
      }
    )
  }

  try {
    const data = await fetchArtiNama(nama)

    // rich.reply() mengikuti route Rich/Guest Chat utama userbot.
    return rich.reply(
      resultHtml(rich, data),
      {
        title: `Arti Nama • ${data.nama}`,
        description: data.arti.slice(0, 120)
      }
    )
  } catch (error) {
    console.error('[ARTI NAMA ERROR]', safeError(error))

    return rich.reply(
      errorHtml(rich, nama, error),
      {
        title: 'Arti Nama',
        description: safeError(error)
      }
    )
  }
}

export default function register({ registry }) {
  registry.register(
    'artinama',
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
