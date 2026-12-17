import { registerMediaAction } from '../core/helpers/media-actions.js'

export const meta = {
  title: 'CEK PROFIL WA',
  description: 'Cek profil WhatsApp target memakai sender WA yang sudah terhubung.',
  usage: '{prefix}cekprofil <nomor>',
  category: 'WhatsApp',
  emoji: 'sender',
  aliases: ['cekprofil', 'cekprofilwa', 'profilwa']
}

const WA_RUNTIME_KEY = Symbol.for('celine.wa.sender.runtime.v1')

const DEFAULT_COUNTRY_CODE = String(
  process.env.WA_DEFAULT_COUNTRY_CODE || '62'
).replace(/\D/g, '') || '62'

const QUERY_TIMEOUT_MS = Math.max(
  5000,
  Number(process.env.WA_PROFILE_QUERY_TIMEOUT_MS || 20000)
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

function normalizePhone(input = '') {
  let raw = String(input || '').trim()

  // 00xx -> +xx style
  if (raw.startsWith('00')) {
    raw = raw.slice(2)
  }

  let digits = raw.replace(/\D/g, '')
  if (!digits) return ''

  // Nomor lokal 08xx tetap kompatibel seperti addsender.
  if (digits.startsWith('0')) {
    digits = `${DEFAULT_COUNTRY_CODE}${digits.slice(1)}`
  }

  // E.164 maksimal 15 digit. Batas bawah dibuat longgar untuk negara kecil.
  if (digits.length < 7 || digits.length > 15) {
    return ''
  }

  return digits
}

function maskPhone(phone = '') {
  const value = String(phone || '')
  if (value.length <= 6) return value
  return `${value.slice(0, 3)}••••${value.slice(-4)}`
}

function getRuntime() {
  const rt = globalThis[WA_RUNTIME_KEY]
  if (!rt || !(rt.sockets instanceof Map)) {
    return null
  }
  return rt
}

function getOnlineSender(ownerId = 0) {
  const rt = getRuntime()
  if (!rt) return null

  const id = Number(ownerId || 0)
  for (const row of rt.sockets.values()) {
    if (
      Number(row?.ownerId || 0) === id &&
      row?.state === 'open' &&
      row?.sock
    ) {
      return row
    }
  }

  return null
}

async function withTimeout(job, ms = QUERY_TIMEOUT_MS, label = 'WA_QUERY_TIMEOUT') {
  return Promise.race([
    Promise.resolve().then(job),
    new Promise((_, reject) => {
      const timer = setTimeout(
        () => reject(new Error(label)),
        Math.max(1000, Number(ms) || QUERY_TIMEOUT_MS)
      )
      timer.unref?.()
    })
  ])
}

function normalizeExistsResult(value) {
  const list = Array.isArray(value)
    ? value
    : value
      ? [value]
      : []

  const row = list.find((item) => item?.exists) || list[0] || null

  return {
    exists: Boolean(row?.exists),
    jid: clean(row?.jid || row?.id || ''),
    lid: clean(row?.lid || '')
  }
}

async function checkRegistered(sock, phone) {
  const pnJid = `${phone}@s.whatsapp.net`

  let result = await withTimeout(
    () => sock.onWhatsApp(pnJid),
    QUERY_TIMEOUT_MS,
    'WA_ONWHATSAPP_TIMEOUT'
  ).catch(() => null)

  let normalized = normalizeExistsResult(result)

  // Beberapa Baileys lama lebih cocok menerima nomor tanpa suffix JID.
  if (!normalized.exists) {
    result = await withTimeout(
      () => sock.onWhatsApp(phone),
      QUERY_TIMEOUT_MS,
      'WA_ONWHATSAPP_TIMEOUT'
    ).catch(() => null)

    normalized = normalizeExistsResult(result)
  }

  return {
    ...normalized,
    jid: normalized.jid || pnJid
  }
}

function parseStatusResult(value, targetJid = '') {
  const list = Array.isArray(value)
    ? value
    : value
      ? [value]
      : []

  const row =
    list.find((item) => String(item?.id || item?.jid || '') === targetJid) ||
    list[0] ||
    null

  if (!row) {
    return {
      about: '',
      setAt: null
    }
  }

  // Bentuk baru: { id, status: { status, setAt } }
  if (row?.status && typeof row.status === 'object') {
    return {
      about: clean(
        row.status.status ||
        row.status.text ||
        row.status.value ||
        ''
      ),
      setAt:
        row.status.setAt ??
        row.status.set_at ??
        row.setAt ??
        null
    }
  }

  // Bentuk lama: { status: "...", setAt: Date }
  return {
    about: clean(row?.status || row?.text || ''),
    setAt:
      row?.setAt ??
      row?.set_at ??
      null
  }
}

function parseDate(value) {
  if (value == null || value === '') return null

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }

  if (typeof value === 'number') {
    const ms = value < 10_000_000_000
      ? value * 1000
      : value

    const date = new Date(ms)
    return Number.isNaN(date.getTime()) ? null : date
  }

  if (typeof value === 'object') {
    if (typeof value.toNumber === 'function') {
      try {
        return parseDate(value.toNumber())
      } catch {}
    }

    if ('low' in value && Number.isFinite(Number(value.low))) {
      return parseDate(Number(value.low))
    }
  }

  const text = String(value || '').trim()
  if (!text) return null

  if (/^\d+$/.test(text)) {
    return parseDate(Number(text))
  }

  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatDateWib(value) {
  const date = parseDate(value)
  if (!date) return ''

  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(date) + ' WIB'
  } catch {
    return date.toISOString()
  }
}

function relativeTime(value) {
  const date = parseDate(value)
  if (!date) return ''

  const diff = Date.now() - date.getTime()
  if (!Number.isFinite(diff)) return ''

  const abs = Math.abs(diff)

  const units = [
    ['tahun', 365 * 24 * 60 * 60 * 1000],
    ['bulan', 30 * 24 * 60 * 60 * 1000],
    ['hari', 24 * 60 * 60 * 1000],
    ['jam', 60 * 60 * 1000],
    ['menit', 60 * 1000]
  ]

  for (const [label, size] of units) {
    if (abs >= size) {
      const amount = Math.floor(abs / size)
      return diff >= 0
        ? `${amount} ${label} lalu`
        : `${amount} ${label} lagi`
    }
  }

  return 'baru saja'
}

function normalizeBusinessProfile(value = null) {
  if (!value || typeof value !== 'object') {
    return {
      exists: false,
      name: '',
      description: '',
      category: ''
    }
  }

  const category = Array.isArray(value?.category)
    ? value.category
        .map((item) => clean(item?.name || item?.id || item))
        .filter(Boolean)
        .join(', ')
    : clean(
        value?.category?.name ||
        value?.category ||
        value?.categories?.[0]?.name ||
        ''
      )

  return {
    exists: Boolean(
      value?.description ||
      value?.category ||
      value?.categories ||
      value?.email ||
      value?.website ||
      value?.address ||
      value?.name ||
      value?.verifiedName
    ),
    name: clean(
      value?.name ||
      value?.verifiedName ||
      value?.displayName ||
      ''
    ),
    description: clean(value?.description || ''),
    category
  }
}

async function fetchProfile(sock, registered, phone) {
  const jid = registered.jid || `${phone}@s.whatsapp.net`

  const [
    statusSettled,
    photoSettled,
    businessSettled
  ] = await Promise.allSettled([
    withTimeout(
      () => sock.fetchStatus(jid),
      QUERY_TIMEOUT_MS,
      'WA_STATUS_TIMEOUT'
    ),
    withTimeout(
      () => sock.profilePictureUrl(jid, 'image', QUERY_TIMEOUT_MS),
      QUERY_TIMEOUT_MS,
      'WA_PROFILE_PHOTO_TIMEOUT'
    ),
    withTimeout(
      () => sock.getBusinessProfile(jid),
      QUERY_TIMEOUT_MS,
      'WA_BUSINESS_PROFILE_TIMEOUT'
    )
  ])

  const statusData = statusSettled.status === 'fulfilled'
    ? parseStatusResult(statusSettled.value, jid)
    : { about: '', setAt: null }

  const photoUrl = photoSettled.status === 'fulfilled'
    ? clean(photoSettled.value || '')
    : ''

  const business = businessSettled.status === 'fulfilled'
    ? normalizeBusinessProfile(businessSettled.value)
    : normalizeBusinessProfile(null)

  return {
    jid,
    phone,
    about: statusData.about,
    aboutSetAt: statusData.setAt,
    photoUrl,
    business
  }
}

function usageHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('sender')} CEK PROFIL WHATSAPP</h1>
<p>${rich.emoji('sparkle')} Cek profil WhatsApp memakai salah satu <b>sender WA</b> milikmu yang sedang online.</p>

<hr>

<table bordered striped>
<tr><th>${rich.emoji('code')} Command</th><td><code>${esc(prefix)}cekprofil +628xxxxxxxxxx</code></td></tr>
<tr><th>${rich.emoji('tag')} Alias</th><td><code>${esc(prefix)}cekprofilwa</code> • <code>${esc(prefix)}profilwa</code></td></tr>
<tr><th>${rich.emoji('group')} Negara</th><td><b>SEMUA NEGARA</b> • pakai kode negara</td></tr>
<tr><th>${rich.emoji('sender')} Sender</th><td><b>WAJIB ADA YANG ONLINE</b></td></tr>
</table>

<details open>
<summary>${rich.emoji('info')} CONTOH</summary>
<p><code>${esc(prefix)}cekprofil +628123456789</code></p>
<p><code>${esc(prefix)}cekprofil +60123456789</code></p>
<p><code>${esc(prefix)}cekprofil +14155552671</code></p>
</details>

<blockquote>${rich.emoji('info')} Foto profil dan bio mengikuti privasi WhatsApp target. Fitur ini tidak membypass pengaturan privasi.</blockquote>

<footer>${rich.emoji('check')} CEK PROFIL WA • MEYMELL</footer>`.trim()
}

function notRegisteredHtml(rich, phone) {
  return `
<h1>${rich.emoji('cancel')} NOMOR TIDAK TERDAFTAR</h1>
<table bordered striped>
<tr><th>${rich.emoji('sender')} Nomor</th><td><code>+${esc(phone)}</code></td></tr>
<tr><th>${rich.emoji('status')} WhatsApp</th><td><b>TIDAK TERDAFTAR</b></td></tr>
</table>
<footer>${rich.emoji('cancel')} CEK PROFIL WA</footer>`.trim()
}

function noSenderHtml(rich, prefix = '.') {
  return `
<h1>${rich.emoji('cancel')} SENDER WHATSAPP OFFLINE</h1>
<p>${rich.emoji('info')} Tidak ada sender WA milikmu yang sedang online.</p>
<table bordered striped>
<tr><th>${rich.emoji('code')} Tambah Sender</th><td><code>${esc(prefix)}addsender 628xxxxxxxxxx</code></td></tr>
<tr><th>${rich.emoji('status')} Cek Sender</th><td><code>${esc(prefix)}listsender</code></td></tr>
</table>
<footer>${rich.emoji('sender')} Hubungkan sender dulu lalu ulangi cekprofil.</footer>`.trim()
}

function resultHtml(rich, data, senderPhone) {
  const aboutDate = formatDateWib(data.aboutSetAt)
  const aboutRelative = relativeTime(data.aboutSetAt)

  const photo = data.photoUrl
    ? `
<figure>
<img src="${esc(data.photoUrl)}"/>
<figcaption>${rich.emoji('user')} FOTO PROFIL WHATSAPP</figcaption>
</figure>`
    : ''

  return `
${photo}

<h1>${rich.emoji('sender')} CEK PROFIL WHATSAPP</h1>
<p><b>Hasil pemeriksaan profil target</b> • via sender WhatsApp terhubung</p>

<blockquote>${rich.emoji('check')} Nomor target terdaftar di WhatsApp.</blockquote>

<h2>${rich.emoji('user')} PROFIL TARGET</h2>
<table bordered striped>
<tr><th>${rich.emoji('sender')} Nomor</th><td><code>+${esc(data.phone)}</code></td></tr>
<tr><th>${rich.emoji('id')} WhatsApp ID</th><td><code>${esc(data.jid || '-')}</code></td></tr>
<tr><th>${rich.emoji('user')} Foto Profil</th><td><b>${data.photoUrl ? 'TERSEDIA' : 'TIDAK TERSEDIA / PRIVAT'}</b></td></tr>
<tr><th>${rich.emoji('info')} Bio / About</th><td><b>${esc(data.about || 'Tidak tersedia / privat')}</b></td></tr>
<tr><th>${rich.emoji('time')} Update Bio</th><td><b>${esc(aboutDate || 'Tidak tersedia')}</b>${aboutRelative ? `<br><small>${esc(aboutRelative)}</small>` : ''}</td></tr>
</table>

<h2>${rich.emoji('star')} INFO TAMBAHAN</h2>
<table bordered striped>
<tr><th>${rich.emoji('status')} Tipe Akun</th><td><b>${data.business.exists ? 'WHATSAPP BUSINESS' : 'WHATSAPP'}</b></td></tr>
<tr><th>${rich.emoji('user')} Nama Bisnis</th><td><b>${esc(data.business.name || '-')}</b></td></tr>
<tr><th>${rich.emoji('tag')} Kategori</th><td><b>${esc(data.business.category || '-')}</b></td></tr>
<tr><th>${rich.emoji('info')} Deskripsi Bisnis</th><td><b>${esc(data.business.description || '-')}</b></td></tr>
<tr><th>${rich.emoji('sender')} Sender Dipakai</th><td><code>${esc(maskPhone(senderPhone))}</code></td></tr>
</table>

<details open>
<summary>${rich.emoji('info')} CATATAN PRIVASI</summary>
<p>Data hanya yang diizinkan WhatsApp untuk sender ini. Jika foto atau bio disembunyikan target, hasil akan tampil sebagai <b>tidak tersedia / privat</b>.</p>
<p><b>Update Bio</b> adalah waktu perubahan About/Bio bila WhatsApp mengirim field tersebut, bukan Last Seen.</p>
</details>

<footer>${rich.emoji('check')} CEK PROFIL WA • DATA LANGSUNG DARI WHATSAPP</footer>`.trim()
}

function errorHtml(rich, prefix, error) {
  return `
<h1>${rich.emoji('cancel')} CEK PROFIL WHATSAPP</h1>
<p>Profil target belum berhasil diperiksa.</p>
<table bordered striped>
<tr><th>${rich.emoji('code')} Format</th><td><code>${esc(prefix)}cekprofil +628xxxxxxxxxx</code></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<footer>${rich.emoji('info')} Pastikan sender WA masih online.</footer>`.trim()
}

export async function run({
  self,
  msg,
  prefix,
  rich,
  rawArgs
}) {
  const ownerId = Number(self?.id || 0)
  const phone = normalizePhone(rawArgs)

  if (!phone) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'CEK PROFIL WA',
      description: 'Masukkan nomor WhatsApp dengan kode negara.'
    })
  }

  const sender = getOnlineSender(ownerId)
  if (!sender?.sock) {
    return rich.reply(noSenderHtml(rich, prefix), {
      title: 'CEK PROFIL WA • Sender Offline',
      description: 'Tidak ada sender WA online.'
    })
  }

  try {
    const registered = await checkRegistered(sender.sock, phone)

    if (!registered.exists) {
      return rich.reply(notRegisteredHtml(rich, phone), {
        title: 'CEK PROFIL WA',
        description: `+${phone} tidak terdaftar di WhatsApp.`
      })
    }

    const profile = await fetchProfile(
      sender.sock,
      registered,
      phone
    )

    let photoCallback = ''

    if (
      profile.photoUrl &&
      self?.id &&
      msg?.chat?.id
    ) {
      photoCallback = registerMediaAction({
        ownerId: self.id,
        chatId: msg.chat.id,
        kind: 'photo',
        url: profile.photoUrl,
        fileName: `wa_profile_${phone}.jpg`,
        label: `WA Profile +${phone}`,
        ttlMs: 10 * 60_000
      })
    }

    const buttons = []

    if (photoCallback) {
      buttons.push(
        rich.button('AMBIL FOTO PROFIL', {
          callbackData: photoCallback,
          style: 'success',
          emoji: 'user'
        })
      )
    }

    return rich.reply(
      resultHtml(
        rich,
        profile,
        sender.phone || ''
      ),
      {
        title: `CEK PROFIL WA • +${phone}`,
        description: profile.about
          ? profile.about.slice(0, 120)
          : 'Profil WhatsApp terdaftar.',
        ...(profile.photoUrl
          ? { thumbnailUrl: profile.photoUrl }
          : {}),
        ...(buttons.length
          ? {
              replyMarkup: {
                inline_keyboard: [buttons]
              }
            }
          : {})
      }
    )
  } catch (error) {
    console.error(
      '[CEK PROFIL WA ERROR]',
      error?.stack ||
      error?.message ||
      error
    )

    return rich.reply(
      errorHtml(rich, prefix, error),
      {
        title: 'CEK PROFIL WA • Gagal',
        description:
          'Profil WhatsApp belum berhasil diperiksa.'
      }
    )
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'cekprofil',
      'cekprofilwa',
      'profilwa'
    ],
    run,
    {
      title: meta.title,
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji,
      aliases: meta.aliases
    }
  )
}
