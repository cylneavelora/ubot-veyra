export const meta = {
  title: 'Jadwal Sholat',
  description: 'Lihat jadwal sholat berdasarkan nama kota.',
  usage: '{prefix}jadwalsholat <nama kota>',
  category: 'Islamic',
  emoji: 'premium',
  aliases: ['jadwalshalat', 'sholat', 'shalat']
}

const API_URL = 'https://api-faa.my.id/faa/jadwal-sholat'
const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.JADWALSHOLAT_API_TIMEOUT_MS || 30000)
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

function normalizeCity(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 80)
}

async function fetchJadwal(kota) {
  const url = new URL(API_URL)
  url.searchParams.set('kota', kota)

  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/JadwalSholat'
    }
  })

  if (!response.ok) {
    throw new Error(`API_HTTP_${response.status}`)
  }

  const json = await response.json().catch(() => null)

  if (!json || json.status === false) {
    throw new Error(
      String(json?.message || json?.error || 'JADWAL_SHOLAT_FAILED')
    )
  }

  const jadwal = json.jadwal || json.data?.jadwal || json.result?.jadwal

  if (!jadwal || typeof jadwal !== 'object') {
    throw new Error('JADWAL_SHOLAT_EMPTY')
  }

  return {
    kota: String(json.kota || json.data?.kota || kota),
    daerah: String(json.daerah || json.data?.daerah || '-'),
    tanggal: String(json.tanggal || json.data?.tanggal || '-'),
    creator: String(json.creator || 'Faa'),
    jadwal
  }
}

function helpHtml(rich, prefix) {
  return `
<h2>${rich.emoji('premium')} JADWAL SHOLAT</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}jadwalsholat &lt;nama kota&gt;</code></td>
</tr>
<tr>
  <th>${rich.emoji('search')} Contoh</th>
  <td><code>${esc(prefix)}jadwalsholat bondowoso</code></td>
</tr>
<tr>
  <th>${rich.emoji('location')} Input</th>
  <td><b>NAMA KOTA / KABUPATEN</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Masukkan nama kota setelah command untuk melihat jadwal sholat hari ini.</blockquote>`
}

function resultHtml(rich, self, data) {
  const account = self?.username
    ? `<b>@${esc(self.username)}</b>`
    : `<code>${Number(self?.id || 0)}</code>`

  const j = data.jadwal || {}

  return `
<h2>${rich.emoji('premium')} JADWAL SHOLAT</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Userbot</th>
  <td>${account}</td>
</tr>
<tr>
  <th>${rich.emoji('location')} Kota</th>
  <td><b>${esc(data.kota)}</b></td>
</tr>
<tr>
  <th>${rich.emoji('folder')} Daerah</th>
  <td><b>${esc(data.daerah)}</b></td>
</tr>
<tr>
  <th>${rich.emoji('calendar')} Tanggal</th>
  <td><b>${esc(data.tanggal)}</b></td>
</tr>
</table>

<h3>${rich.emoji('time')} WAKTU SHOLAT</h3>

<table bordered striped>
<tr>
  <th>${rich.emoji('moon')} Imsak</th>
  <td><code>${esc(j.imsak || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('star')} Subuh</th>
  <td><code>${esc(j.subuh || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('sun')} Terbit</th>
  <td><code>${esc(j.terbit || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('sun')} Dhuha</th>
  <td><code>${esc(j.dhuha || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('time')} Dzuhur</th>
  <td><code>${esc(j.dzuhur || j.zuhur || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('time')} Ashar</th>
  <td><code>${esc(j.ashar || j.asar || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('sun')} Maghrib</th>
  <td><code>${esc(j.maghrib || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('moon')} Isya</th>
  <td><code>${esc(j.isya || '-')}</code></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Data jadwal diambil langsung dari API untuk kota <b>${esc(data.kota)}</b>.</blockquote>`
}

function errorHtml(rich, kota, error) {
  return `
<h2>${rich.emoji('cancel')} JADWAL SHOLAT GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('location')} Kota</th>
  <td><code>${esc(kota || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>FAILED</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Pastikan nama kota benar, lalu coba lagi.</blockquote>`
}

export async function run({
  self,
  rawArgs,
  prefix,
  rich
}) {
  const kota = normalizeCity(rawArgs)

  if (!kota) {
    return rich.reply(
      helpHtml(rich, prefix),
      {
        title: 'Jadwal Sholat',
        description: `Contoh: ${prefix}jadwalsholat bondowoso`
      }
    )
  }

  try {
    const data = await fetchJadwal(kota)

    return rich.reply(
      resultHtml(rich, self, data),
      {
        title: 'Jadwal Sholat',
        description: `${data.kota} • ${data.tanggal}`
      }
    )
  } catch (error) {
    console.error('[JADWAL SHOLAT ERROR]', errText(error))

    return rich.reply(
      errorHtml(rich, kota, error),
      {
        title: 'Jadwal Sholat',
        description: errText(error)
      }
    )
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'jadwalsholat',
      'jadwalshalat',
      'sholat',
      'shalat'
    ],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
