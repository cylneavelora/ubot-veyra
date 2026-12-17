/**
 * .id — Info User + kartu canvas profil (SATU Rich Message)
 *
 * Alur (hasil hanya terkirim SEKALI):
 *   1) inline control bot "id:<token>" → foto kartu + tabel Field/Detail + tombol Copy ID
 *      dalam satu Rich Message (pola Celine V260).
 *   2) hanya jika (1) gagal: SATU foto kartu + caption (emoji premium).
 *   3) hanya jika kartu gagal dibuat: rich.reply tabel tanpa foto.
 *
 * Kartu dirender dengan teks vektor (core/helpers/text-path.js) → tidak pernah kotak-kotak.
 */
import { InputMedia, html as mtHtml } from '@mtcute/node'
import { sendPending, clearPending } from '../core/helpers/pending.js'
import { renderIdCard } from '../core/helpers/id-card.js'
import { createIdPending, consumeIdPending } from '../core/helpers/id-pending.js'
import { premiumEmoji } from '../core/helpers/rich-ui.js'
import { toMtcuteHtml } from '../core/helpers/rich-photo.js'

export const meta = {
  title: 'ID User',
  description: 'Kartu info user + thumbnail profil canvas.',
  usage: '{prefix}id [reply|@username|id]',
  category: 'Tools',
  emoji: 'id',
  aliases: ['whois']
}

function esc(v = '') {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const S = (v) => (v == null || v === '' ? '-' : String(v))

/**
 * Estimasi tanggal buat akun dari user id: interpolasi linear antar milestone
 * (tabel yang sama dengan .id di Celine V260). Ini ESTIMASI, bukan data resmi
 * Telegram — makin dekat milestone makin akurat.
 */
const ID_MILESTONES = [
  [1, Date.UTC(2013, 7, 1)],
  [1000000, Date.UTC(2013, 10, 1)],
  [10000000, Date.UTC(2014, 1, 1)],
  [50000000, Date.UTC(2014, 7, 1)],
  [100000000, Date.UTC(2015, 1, 1)],
  [150000000, Date.UTC(2015, 6, 1)],
  [200000000, Date.UTC(2016, 0, 1)],
  [250000000, Date.UTC(2016, 5, 1)],
  [300000000, Date.UTC(2016, 10, 1)],
  [350000000, Date.UTC(2017, 3, 1)],
  [400000000, Date.UTC(2017, 8, 1)],
  [450000000, Date.UTC(2018, 0, 1)],
  [500000000, Date.UTC(2018, 4, 1)],
  [550000000, Date.UTC(2018, 8, 1)],
  [600000000, Date.UTC(2019, 0, 1)],
  [700000000, Date.UTC(2019, 5, 1)],
  [800000000, Date.UTC(2019, 10, 1)],
  [900000000, Date.UTC(2020, 2, 1)],
  [1000000000, Date.UTC(2020, 5, 1)],
  [1100000000, Date.UTC(2020, 9, 1)],
  [1200000000, Date.UTC(2021, 0, 1)],
  [1300000000, Date.UTC(2021, 3, 1)],
  [1400000000, Date.UTC(2021, 6, 1)],
  [1500000000, Date.UTC(2021, 9, 1)],
  [1600000000, Date.UTC(2022, 0, 1)],
  [1700000000, Date.UTC(2022, 3, 1)],
  [1800000000, Date.UTC(2022, 6, 1)],
  [1900000000, Date.UTC(2022, 9, 1)],
  [2000000000, Date.UTC(2023, 0, 1)],
  [5000000000, Date.UTC(2023, 5, 1)],
  [6000000000, Date.UTC(2023, 11, 1)],
  [7000000000, Date.UTC(2024, 5, 1)],
  [8000000000, Date.UTC(2025, 0, 1)],
  [9000000000, Date.UTC(2025, 6, 1)]
]

function estimateCreated(userId) {
  const n = Number(userId)
  if (!Number.isFinite(n) || n <= 0) return { created: '-', age: '-', digits: 0 }

  let ts = ID_MILESTONES[0][1]
  const last = ID_MILESTONES[ID_MILESTONES.length - 1]
  if (n >= last[0]) {
    ts = last[1]
  } else {
    for (let i = 0; i < ID_MILESTONES.length - 1; i++) {
      const [idA, tA] = ID_MILESTONES[i]
      const [idB, tB] = ID_MILESTONES[i + 1]
      if (n >= idA && n <= idB) {
        ts = Math.floor(tA + ((n - idA) / Math.max(1, idB - idA)) * (tB - tA))
        break
      }
    }
  }

  const d = new Date(ts)
  const created = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  const now = new Date()
  const months = Math.max(
    0,
    (now.getUTCFullYear() - d.getUTCFullYear()) * 12 + (now.getUTCMonth() - d.getUTCMonth())
  )
  const years = Math.floor(months / 12)
  const rem = months % 12
  const age = years > 0
    ? `${years} tahun${rem ? ` ${rem} bulan` : ''}`
    : (months <= 1 ? '< 1 bulan' : `${months} bulan`)

  return { created, age, digits: String(Math.trunc(n)).length }
}

/**
 * Status terakhir online. Di mtcute `user.status` berupa STRING
 * ('online' | 'offline' | 'recently' | 'within_week' | 'within_month' |
 * 'long_time_ago'); bentuk objek TL mentah juga ditangani.
 */
function statusText(u) {
  const st = u?.status
  if (!st) return 'Tidak diketahui'
  const raw = typeof st === 'string' ? st : String(st._ || st.className || st.type || '')
  const t = raw.toLowerCase().replace(/^userstatus/, '').replace(/[\s_-]/g, '')

  if (t === 'online') return 'Online'
  if (t === 'recently') return 'Baru saja'
  if (t === 'withinweek' || t === 'lastweek') return 'Dalam seminggu'
  if (t === 'withinmonth' || t === 'lastmonth') return 'Dalam sebulan'
  if (t === 'longtimeago') return 'Lama tidak aktif'
  if (t === 'offline') {
    const was = u.lastOnline || st.wasOnline || st.was_online
    if (was) {
      try {
        const d = was instanceof Date ? was : new Date(Number(was) * (Number(was) < 2e12 ? 1000 : 1))
        if (!Number.isNaN(d.getTime())) {
          return `Offline · ${d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`
        }
      } catch {}
    }
    return 'Offline'
  }
  if (t === 'empty' || !t) return 'Tidak diketahui'
  return t
}

function pickName(u) {
  return String(
    [u?.firstName, u?.lastName].filter(Boolean).join(' ') ||
    u?.displayName ||
    u?.username ||
    u?.id ||
    '-'
  )
}

const isUserLike = (x) => Boolean(x) && (x.type === 'user' || x.type === undefined)

async function resolveTarget(client, msg, rawArgs) {
  const raw = String(rawArgs || '').trim()

  // 1) reply → pengirim pesan yang di-reply
  try {
    if (typeof client.getReplyTo === 'function') {
      const replied = await client.getReplyTo(msg)
      if (replied) {
        let sender = null
        try { sender = await replied.getCompleteSender?.() } catch {}
        sender ||= replied.sender
        if (isUserLike(sender)) return sender
      }
    }
  } catch {}

  // 2) argumen @username / id numerik
  if (raw) {
    const token = raw.replace(/^@/, '')
    const peerLike = /^\d+$/.test(token) ? Number(token) : `@${token}`
    try {
      const users = await client.getUsers([peerLike])
      if (users?.[0]) return users[0]
    } catch {}
    try {
      // resolveUser() mengembalikan InputUser (bukan objek User) → ubah lagi lewat getUsers
      const input = await client.resolveUser(peerLike)
      const users = await client.getUsers([input])
      if (users?.[0]) return users[0]
    } catch {}
    return null // argumen diberikan tapi tidak ketemu: jangan diam-diam tampilkan akun sendiri
  }

  // 3) tanpa argumen/reply → akun sendiri
  return client.getMe()
}

async function toBuffer(v) {
  if (!v) return null
  if (Buffer.isBuffer(v)) return v
  if (v instanceof Uint8Array) return Buffer.from(v)
  return null
}

async function downloadAvatar(client, user) {
  // mtcute: user.photo.big = lokasi file foto profil
  try {
    if (user?.photo && typeof client.downloadAsBuffer === 'function') {
      const buf = await toBuffer(await client.downloadAsBuffer(user.photo.big ?? user.photo))
      if (buf?.length) return buf
    }
  } catch {}
  try {
    if (typeof client.downloadProfilePhoto === 'function') {
      const buf = await toBuffer(await client.downloadProfilePhoto(user, { big: true }))
      if (buf?.length) return buf
    }
  } catch {}
  try {
    if (typeof client.getProfilePhotos === 'function') {
      const photos = await client.getProfilePhotos(user, { limit: 1 })
      const first = Array.isArray(photos) ? photos[0] : photos?.photos?.[0]
      if (first && typeof client.downloadMedia === 'function') {
        const buf = await toBuffer(await client.downloadMedia(first))
        if (buf?.length) return buf
      }
    }
  } catch {}
  return null
}

/** Data tambahan dari users.getFullUser: bio, common chats, DC foto, stars, paid message. */
async function enrichUser(client, user) {
  const out = {
    about: '',
    commonChats: null,
    hasPhoto: Boolean(user?.photo),
    dc: '',
    starsRating: '',
    paid: false,
    lang: user?.language || user?.languageCode || user?.langCode || '',
    phone: user?.phoneNumber || user?.phone || ''
  }

  const apply = (fu) => {
    if (!fu) return
    if (fu.about) out.about = String(fu.about)
    if (fu.commonChatsCount != null) out.commonChats = Number(fu.commonChatsCount) || 0
    const photo = fu.profilePhoto || fu.personalPhoto
    if (photo) {
      out.hasPhoto = true
      if (photo.dcId != null) out.dc = `DC${photo.dcId}`
    }
    const sr = fu.starsRating
    if (sr != null) {
      out.starsRating = typeof sr === 'object'
        ? String(sr.level ?? sr.stars ?? '')
        : String(sr)
    }
    if (fu.paidMessageAvailable || fu.sendPaidMessagesStars) out.paid = true
  }

  // DC dari objek foto profil mtcute (kalau tersedia) — cadangan bila getFullUser gagal
  try {
    const ph = user?.photo
    const dcId = ph?.dcId ?? ph?.big?.dcId ?? ph?.small?.dcId
    if (dcId != null && !out.dc) out.dc = `DC${dcId}`
  } catch {}

  try {
    // client.resolveUser() = InputUser, yang diminta users.getFullUser
    // (resolvePeer() mengembalikan InputPeer → dulu panggilan ini gagal diam-diam)
    const input = await client.resolveUser(user.id ?? user)
    const full = await client.call({ _: 'users.getFullUser', id: input })
    apply(full?.fullUser || full?.full_user)
  } catch (e) {
    console.warn('[ID] users.getFullUser:', e?.message || e)
  }
  return out
}

/** SATU sumber data: dipakai kartu canvas, tabel rich, html fallback, dan caption. */
function buildRows(u, extra = {}) {
  const id = u?.id ?? '-'
  const { created, age } = estimateCreated(id)
  const premium = Boolean(u?.isPremium || u?.premium)
  const verified = Boolean(u?.isVerified || u?.verified)
  const scam = Boolean(u?.isScam || u?.scam)
  const fake = Boolean(u?.isFake || u?.fake)
  const bot = Boolean(u?.isBot || u?.bot)
  const restricted = Boolean(u?.isRestricted || u?.restricted)

  const phoneRaw = extra.phone || u?.phoneNumber || u?.phone || ''
  const phone = phoneRaw ? `+${String(phoneRaw).replace(/^\+/, '')}` : '-'
  const lang = extra.lang ? String(extra.lang).toUpperCase() : '-'
  const stars = extra.starsRating || '-'

  let rating = 'Normal'
  if (stars !== '-') rating = `⭐ ${stars}`
  else if (scam) rating = '⚠️ Danger · SCAM'
  else if (fake) rating = '⚠️ Danger · FAKE / Impersonation'
  else if (verified && premium) rating = '⭐ Excellent'
  else if (verified || premium) rating = 'Baik'
  else if (bot) rating = 'Bot'

  return [
    ['ID Pengguna', S(id)],
    ['Username', u?.username ? `@${u.username}` : '-'],
    ['Nama Akun', pickName(u)],
    ['Tipe Akun', bot ? 'Bot' : 'User'],
    ['Premium', premium ? 'Aktif ✅' : 'Nonaktif'],
    ['Verified', verified ? 'YA ✅' : 'TIDAK'],
    ['Scam', scam ? '⚠️ YA' : 'TIDAK'],
    ['Fake', fake ? '⚠️ YA' : 'TIDAK'],
    ['Restricted', restricted ? 'YA' : 'TIDAK'],
    ['DC', S(extra.dc)],
    ['Created', S(created)],
    ['Account Age', S(age)],
    ['Status', statusText(u)],
    ['Foto Profil', extra.hasPhoto ? 'Ada' : 'Tidak'],
    ['Nomor', phone],
    ['Bahasa', lang],
    ['Common Chats', S(extra.commonChats)],
    ['Paid Message', extra.paid ? 'YA' : 'TIDAK'],
    ['Stars Rating', stars],
    ['Bio', S(String(extra.about || '').slice(0, 140))],
    ['Rating', rating]
  ]
}

function rowsHtml(rows, title = 'Info User') {
  const body = rows.map(([label, value]) => {
    const cell = label === 'ID Pengguna' ? `<code>${esc(value)}</code>` : esc(value)
    return `<tr><td>${esc(label)}</td><td>${cell}</td></tr>`
  }).join('\n')
  return `
<blockquote>${esc(title)}</blockquote>
<table bordered striped>
<tr><th>Field</th><th>Detail</th></tr>
${body}
</table>`.trim()
}

const noTick = (v) => String(v ?? '-').replace(/\s*[✅⚠️]+\s*/gu, ' ').replace(/\s+/g, ' ').trim() || '-'

/** Caption fallback: emoji premium + data asli. Hanya dipakai bila Rich inline gagal. */
function captionHtml(rows) {
  const get = (label) => rows.find(([l]) => l === label)?.[1] ?? '-'
  const line = (emoji, label, value, code = false) =>
    `${toMtcuteHtml(premiumEmoji(emoji))} <b>${esc(label)}</b>: ${code ? `<code>${esc(value)}</code>` : esc(value)}`
  return [
    `${toMtcuteHtml(premiumEmoji('id'))} <b>INFO USER</b>`,
    line('id', 'ID', get('ID Pengguna'), true),
    line('tag', 'Username', get('Username')),
    line('user', 'Nama', get('Nama Akun')),
    line('module', 'Tipe', get('Tipe Akun')),
    line('star', 'Premium', noTick(get('Premium'))),
    line('check', 'Verified', noTick(get('Verified'))),
    line('chart', 'DC', get('DC')),
    line('time', 'Created', get('Created')),
    line('time', 'Umur Akun', get('Account Age')),
    line('status', 'Status', get('Status'))
  ].join('\n').slice(0, 1000)
}

function cardFields(rows) {
  const get = (label) => noTick(rows.find(([l]) => l === label)?.[1] ?? '-')
  return [
    { label: 'ID Pengguna', value: get('ID Pengguna') },
    { label: 'Username', value: get('Username') },
    { label: 'Tipe Akun', value: get('Tipe Akun') },
    { label: 'Premium', value: get('Premium') },
    { label: 'Verified', value: get('Verified') },
    { label: 'DC', value: get('DC') },
    { label: 'Created', value: get('Created') },
    { label: 'Account Age', value: get('Account Age') },
    { label: 'Status', value: get('Status') },
    { label: 'Bahasa', value: get('Bahasa') }
  ]
}

export default function register({ registry }) {
  registry.register(['id', 'whois'], async (ctx) => {
    const { client, msg, rich, rawArgs, prefix, manager } = ctx
    const pending = await sendPending(msg, client, 'Memproses info user…')

    try {
      let user = await resolveTarget(client, msg, rawArgs)
      if (!user) {
        await clearPending(client, pending)
        return rich.reply(`
<blockquote>User tidak ditemukan</blockquote>
<pre>${esc(prefix)}id</pre>
<pre>${esc(prefix)}id @username</pre>
<pre>${esc(prefix)}id (reply pesan)</pre>`, {
          title: 'ID User',
          description: 'Target tidak ditemukan',
          forceInline: true
        })
      }

      // Refresh entity supaya flag premium/fake/scam akurat
      try {
        if (typeof client.getUsers === 'function' && user.id) {
          const refreshed = await client.getUsers([user.id])
          if (refreshed?.[0]) user = refreshed[0]
        }
      } catch {}

      const extra = await enrichUser(client, user)
      const avatarBuf = await downloadAvatar(client, user)
      if (avatarBuf?.length) extra.hasPhoto = true

      const rows = buildRows(user, extra)
      const html = rowsHtml(rows)
      const name = pickName(user)

      let cardPng = null
      try {
        cardPng = await renderIdCard({
          name,
          username: user?.username ? `@${user.username}` : '',
          idText: String(user.id ?? ''),
          avatarBuf,
          fields: cardFields(rows)
        })
      } catch (e) {
        console.warn('[ID] canvas gagal:', e?.message || e)
      }

      if (cardPng) {
        // 1) SATU Rich Message: foto kartu + tabel + tombol Copy ID (lewat control bot)
        if (typeof manager?._sendInlineBotResult === 'function') {
          const token = createIdPending(cardPng, {
            title: 'Info User',
            rows,
            html,
            copyText: user.id
          })
          try {
            await manager._sendInlineBotResult(client, msg, `id:${token}`, {
              replyToMessageId: Number(msg?.id || 0) || 0
            })
            await clearPending(client, pending)
            return true // sudah terkirim — JANGAN kirim apa pun lagi
          } catch (e) {
            console.warn('[ID] inline rich gagal → fallback foto+caption:', e?.message || e)
          } finally {
            consumeIdPending(token)
          }
        }

        // 2) Fallback: SATU foto + caption (bukan tambahan, hanya jika (1) gagal)
        try {
          let caption
          try { caption = mtHtml(captionHtml(rows)) } catch { caption = captionHtml(rows).replace(/<[^>]+>/g, '') }
          await client.sendMedia(
            msg.chat.id,
            InputMedia.photo(cardPng, { fileName: 'id-card.png', caption }),
            { replyTo: msg?.id }
          )
          await clearPending(client, pending)
          return true
        } catch (e) {
          console.warn('[ID] sendMedia kartu gagal:', e?.message || e)
        }
      }

      // 3) Terakhir: rich HTML tanpa foto
      await clearPending(client, pending)
      return rich.reply(html, {
        title: 'Info User',
        description: name,
        forceInline: true,
        preferInline: true
      })
    } catch (error) {
      await clearPending(client, pending)
      return rich.reply(`
<blockquote>Gagal ambil ID</blockquote>
<table bordered striped>
<tr><th>Error</th><td><code>${esc(String(error?.message || error).slice(0, 180))}</code></td></tr>
</table>`, {
        title: 'ID User',
        description: 'Gagal',
        forceInline: true
      })
    }
  }, {
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
