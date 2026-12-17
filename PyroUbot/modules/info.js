import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'User Info',
  description: 'Detail user Telegram dari reply, username, atau ID dengan foto profil dan label keamanan.',
  usage: '{prefix}info [@username|ID] atau reply user',
  category: 'Information',
  emoji: 'premium',
  aliases: ['userinfo']
}

const AGE_DATASET_URL = 'https://raw.githubusercontent.com/Jobians/telegram-id-age/refs/heads/main/dataset.json'
const AGE_CACHE_MS = 6 * 60 * 60 * 1000

const ageCache = { loadedAt: 0, points: [] }

const FALLBACK_POINTS = [
  [0, '2013-08-14'],
  [2768409, '2013-11-01'],
  [7679610, '2013-12-31'],
  [44634663, '2014-05-06'],
  [63263518, '2014-10-27'],
  [101260938, '2015-03-06'],
  [157242073, '2015-11-06'],
  [171295414, '2016-03-09'],
  [222021233, '2016-06-08'],
  [294851037, '2016-11-19'],
  [400169472, '2017-07-31'],
  [805158066, '2019-07-15'],
  [1974255900, '2021-10-12'],
  [5031711230, '2021-12-06'],
  [5149590651, '2022-01-22'],
  [5598262640, '2022-06-11'],
  [5721138769, '2022-09-23'],
  [5983753471, '2022-12-23'],
  [6271031786, '2023-02-12'],
  [6326011828, '2023-07-07'],
  [6684986493, '2023-09-25'],
  [6947316117, '2023-12-15'],
  [7002435197, '2024-04-06'],
  [7409259451, '2024-06-20'],
  [7832006200, '2024-09-19'],
  [8173852075, '2025-02-21'],
  [8238766847, '2025-07-31'],
  [8461579295, '2025-09-11'],
  [8559682245, '2025-11-11']
].map(([id, date]) => ({ id: Number(id), date: new Date(`${date}T00:00:00Z`) }))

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
}

function stripCustomEmoji(html = '') {
  return String(html)
    .replace(/<tg-emoji\b[^>]*>/gi, '')
    .replace(/<\/tg-emoji>/gi, '')
}

function yesNo(value) {
  return value ? 'YES' : 'NO'
}

function safeText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function formatDateTime(value) {
  if (!value) return '-'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '-'

  return date.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'medium'
  })
}

function monthYear(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('id-ID', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric'
  })
}

function ageText(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '-'

  const now = new Date()
  let months = (now.getUTCFullYear() - date.getUTCFullYear()) * 12 +
    (now.getUTCMonth() - date.getUTCMonth())
  if (now.getUTCDate() < date.getUTCDate()) months--
  months = Math.max(0, months)

  const years = Math.floor(months / 12)
  const remain = months % 12
  if (years && remain) return `${years} tahun ${remain} bulan`
  if (years) return `${years} tahun`
  return `${remain} bulan`
}

function idDigits(id) {
  return String(Math.abs(Number(id || 0))).length
}

async function loadAgeDataset() {
  if (ageCache.points.length && Date.now() - ageCache.loadedAt < AGE_CACHE_MS) {
    return ageCache.points
  }

  try {
    const response = await fetch(AGE_DATASET_URL, {
      signal: AbortSignal.timeout(12000),
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.6'
      }
    })

    if (!response.ok) throw new Error(`DATASET_HTTP_${response.status}`)

    const raw = await response.json()
    const points = (Array.isArray(raw) ? raw : [])
      .map((row) => ({
        id: Number(row?.id),
        date: new Date(`${row?.date}T00:00:00Z`)
      }))
      .filter((row) => Number.isFinite(row.id) && row.id >= 0 && !Number.isNaN(row.date.getTime()))
      .sort((a, b) => a.id - b.id)

    if (points.length >= 20) {
      ageCache.points = points
      ageCache.loadedAt = Date.now()
      return points
    }
  } catch {}

  ageCache.points = FALLBACK_POINTS.slice().sort((a, b) => a.id - b.id)
  ageCache.loadedAt = Date.now()
  return ageCache.points
}

function estimateCreationFromPoints(userId, points) {
  const id = Number(userId)
  const sorted = (points || []).filter((row) =>
    Number.isFinite(Number(row?.id)) &&
    row?.date instanceof Date &&
    !Number.isNaN(row.date.getTime())
  ).slice().sort((a, b) => Number(a.id) - Number(b.id))

  if (!Number.isFinite(id) || id < 0 || !sorted.length) {
    return { date: null, rangeStart: null, rangeEnd: null, status: 'UNAVAILABLE' }
  }

  const first = sorted[0]
  const last = sorted[sorted.length - 1]

  if (id <= first.id) {
    return { date: first.date, rangeStart: first.date, rangeEnd: first.date, status: 'EARLY_RANGE' }
  }

  if (id > last.id) {
    return { date: null, rangeStart: last.date, rangeEnd: null, status: 'NEWER_THAN_DATASET' }
  }

  let lower = first
  let upper = last
  for (let i = 0; i < sorted.length - 1; i++) {
    if (id >= sorted[i].id && id <= sorted[i + 1].id) {
      lower = sorted[i]
      upper = sorted[i + 1]
      break
    }
  }

  if (id === lower.id) {
    return { date: lower.date, rangeStart: lower.date, rangeEnd: lower.date, status: 'ESTIMATE_HIGH' }
  }
  if (id === upper.id) {
    return { date: upper.date, rangeStart: upper.date, rangeEnd: upper.date, status: 'ESTIMATE_HIGH' }
  }

  const span = Math.max(1, Number(upper.id) - Number(lower.id))
  const position = Math.max(0, Math.min(1, (id - Number(lower.id)) / span))
  const lowerTime = lower.date.getTime()
  const upperTime = upper.date.getTime()
  const date = new Date(lowerTime + (upperTime - lowerTime) * position)
  const rangeDays = Math.abs(upperTime - lowerTime) / 86400000
  const idGap = Math.abs(Number(upper.id) - Number(lower.id))

  const status = rangeDays <= 90 && idGap <= 250_000_000
    ? 'ESTIMATE_HIGH'
    : rangeDays <= 240 && idGap <= 700_000_000
      ? 'ESTIMATE_MEDIUM'
      : 'ESTIMATE_LOW'

  return { date, rangeStart: lower.date, rangeEnd: upper.date, status }
}

function confidenceLabel(status) {
  if (status === 'ESTIMATE_HIGH') return 'TINGGI'
  if (status === 'ESTIMATE_MEDIUM') return 'SEDANG'
  if (status === 'ESTIMATE_LOW') return 'RENDAH'
  if (status === 'NEWER_THAN_DATASET') return 'DI LUAR DATASET'
  if (status === 'EARLY_RANGE') return 'RANGE AWAL'
  return 'TIDAK TERSEDIA'
}

function statusText(user) {
  if (user?.status === 'online') return 'ONLINE'
  if (user?.lastOnline) return `Last seen ${formatDateTime(user.lastOnline)}`
  if (typeof user?.status === 'string' && user.status) {
    return user.status.replace(/([a-z])([A-Z])/g, '$1 $2').toUpperCase()
  }
  return '-'
}

async function replyTarget(client, msg) {
  try {
    const replied = await client.getReplyTo(msg)
    if (!replied) return null

    try {
      const fullSender = await replied.getCompleteSender()
      if (fullSender?.id) return fullSender
    } catch {}

    return replied.sender?.id ? replied.sender : null
  } catch {
    return null
  }
}

async function resolveTarget(client, msg, self, rawArgs) {
  const replied = await replyTarget(client, msg)
  if (replied?.id) return replied

  const raw = String(rawArgs || '').trim()
  if (!raw) return self

  const token = raw.split(/\s+/)[0]
  const value = /^-?\d+$/.test(token) ? Number(token) : token.replace(/^@/, '')

  try {
    return await client.getUser(value)
  } catch {
    if (typeof value === 'string') return client.getUser(`@${value}`)
    throw new Error('USER_NOT_FOUND')
  }
}

async function getFullTarget(client, target) {
  const candidates = [
    target?.inputPeer,
    target?.username ? `@${target.username}` : null,
    target?.id
  ].filter(Boolean)

  for (const candidate of candidates) {
    try {
      const full = await client.getFullUser(candidate)
      if (full?.id) return full
    } catch {}
  }

  return target
}

async function tryDownloadPhoto(client, photo) {
  if (!photo) return null

  try {
    const bytes = await client.downloadAsBuffer(photo)
    const buffer = Buffer.from(bytes || [])
    if (!buffer.length) return null
    return { buffer, mime: 'image/jpeg' }
  } catch {
    return null
  }
}

async function getProfilePhoto(client, user) {
  // Urutan ini memaksimalkan foto yang memang diizinkan Telegram untuk akun userbot:
  // foto asli/full, fallback public untuk privacy, personal photo, lalu foto basic/history.
  const candidates = [
    ['REAL', user?.realPhoto],
    ['FULL', user?.fullPhoto],
    ['PUBLIC FALLBACK', user?.publicPhoto],
    ['PERSONAL', user?.personalPhoto],
    ['CURRENT', user?.photo]
  ]

  const seen = new Set()
  for (const [source, photo] of candidates) {
    if (!photo) continue
    const key = String(photo?.id ?? photo?.raw?.id ?? source)
    if (seen.has(key)) continue
    seen.add(key)

    const downloaded = await tryDownloadPhoto(client, photo)
    if (downloaded) return { ...downloaded, source }
  }

  try {
    const history = await client.getProfilePhotos(user?.inputPeer || user?.id, { limit: 3 })
    for (const photo of Array.from(history || [])) {
      const downloaded = await tryDownloadPhoto(client, photo)
      if (downloaded) return { ...downloaded, source: 'PROFILE HISTORY' }
    }
  } catch {}

  return null
}

function riskLabel(user) {
  if (user?.isScam && user?.isFake) return '⚠️ PENIPUAN / SCAM + PALSU / FAKE'
  if (user?.isScam) return '⚠️ PENIPUAN / SCAM'
  if (user?.isFake) return '⚠️ PALSU / FAKE'
  return '✅ TIDAK ADA LABEL SCAM/FAKE'
}

function buildInfoHtml(rich, user, estimate, photoSource = '') {
  const username = user.username ? `@${user.username}` : '-'
  const displayName = safeText(
    user.displayName || [user.firstName, user.lastName].filter(Boolean).join(' '),
    String(user.id)
  )
  const bio = safeText(user.bio, '-')
  const creationText = estimate.status === 'NEWER_THAN_DATASET'
    ? `Setelah ${monthYear(estimate.rangeStart)}`
    : monthYear(estimate.date)
  const rangeText = estimate.rangeStart && estimate.rangeEnd
    ? `${monthYear(estimate.rangeStart)} - ${monthYear(estimate.rangeEnd)}`
    : estimate.rangeStart
      ? `Setelah ${monthYear(estimate.rangeStart)}`
      : '-'

  const figure = photoSource
    ? `<figure><img src="tg://photo?id=profile"/><figcaption>${rich.emoji('premium')} ${esc(displayName)} • ${esc(photoSource)}</figcaption></figure>`
    : ''

  return `${figure}
<h2>${rich.emoji('premium')} USER INFORMATION</h2>
<blockquote>${rich.emoji(user.isScam || user.isFake ? 'warning' : 'shield')} <b>${esc(riskLabel(user))}</b></blockquote>

<table bordered striped>
<tr><th>${rich.emoji('id')} User ID</th><td><code>${user.id}</code></td></tr>
<tr><th>${rich.emoji('user')} Name</th><td><b>${esc(displayName)}</b></td></tr>
<tr><th>${rich.emoji('tag')} Username</th><td>${user.username ? `<a href="https://t.me/${esc(user.username)}"><b>${esc(username)}</b></a>` : '<b>-</b>'}</td></tr>
<tr><th>${rich.emoji('database')} DC ID</th><td><code>${user.dcId ?? '-'}</code></td></tr>
<tr><th>${rich.emoji('status')} Last Seen</th><td><b>${esc(statusText(user))}</b></td></tr>
<tr><th>${rich.emoji('folder')} Same Groups</th><td><b>${Number(user.commonChatsCount ?? 0)}</b></td></tr>
<tr><th>${rich.emoji('code')} Digit ID</th><td><b>${idDigits(user.id)} digit</b></td></tr>
</table>

<h3>${rich.emoji('shield')} ACCOUNT FLAGS</h3>
<table bordered striped>
<tr><th>${rich.emoji('warning')} Scam / Penipuan</th><td><b>${yesNo(user.isScam)}</b></td></tr>
<tr><th>${rich.emoji('warning')} Fake / Palsu</th><td><b>${yesNo(user.isFake)}</b></td></tr>
<tr><th>${rich.emoji('premium')} Premium</th><td><b>${yesNo(user.isPremium)}</b></td></tr>
<tr><th>${rich.emoji('check')} Verified</th><td><b>${yesNo(user.isVerified)}</b></td></tr>
<tr><th>${rich.emoji('robot')} Bot</th><td><b>${yesNo(user.isBot)}</b></td></tr>
<tr><th>${rich.emoji('lock')} Restricted</th><td><b>${yesNo(user.isRestricted)}</b></td></tr>
<tr><th>${rich.emoji('cancel')} Deleted</th><td><b>${yesNo(user.isDeleted)}</b></td></tr>
</table>

<h3>${rich.emoji('time')} ACCOUNT AGE</h3>
<table bordered striped>
<tr><th>${rich.emoji('calendar')} Estimasi Dibuat</th><td><b>${esc(creationText)}</b></td></tr>
<tr><th>${rich.emoji('chart')} Estimasi Umur</th><td><b>${estimate.date ? esc(ageText(estimate.date)) : '-'}</b></td></tr>
<tr><th>${rich.emoji('database')} Range</th><td><code>${esc(rangeText)}</code></td></tr>
<tr><th>${rich.emoji('shield')} Confidence</th><td><b>${esc(confidenceLabel(estimate.status))}</b></td></tr>
</table>

<h3>${rich.emoji('info')} BIO</h3>
<blockquote>${rich.emoji('sparkle')} ${esc(bio)}</blockquote>
<blockquote>${esc(String(process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra'))}</blockquote>`
}

function buildTextFallbackHtml(rich, user, estimate) {
  // Sama seperti final Rich, tetapi tanpa <figure>/<img> agar fallback inline tidak pernah menampilkan tag mentah.
  return buildInfoHtml(rich, user, estimate, '')
}

async function sendNativeRich({ client, msg, rich, html, attachments, fallbackHtml, displayName }) {
  if (typeof client?.sendRichMessage !== 'function') {
    return rich.reply(fallbackHtml, {
      title: 'User Information',
      description: displayName
    })
  }

  const params = {
    content: {
      type: 'html',
      content: html,
      attachments
    },
    replyTo: msg.id
  }

  try {
    return await client.sendRichMessage(msg.chat.id, params)
  } catch (firstError) {
    try {
      return await client.sendRichMessage(msg.chat.id, {
        ...params,
        content: {
          ...params.content,
          content: stripCustomEmoji(html)
        }
      })
    } catch (secondError) {
      console.warn(`[INFO RICH FALLBACK] ${errText(firstError)} -> ${errText(secondError)}`)
      return rich.reply(fallbackHtml, {
        title: 'User Information',
        description: displayName
      })
    }
  }
}

export async function run({ client, msg, self, rawArgs, prefix, rich }) {
  try {
    const basic = await resolveTarget(client, msg, self, rawArgs)
    if (!basic?.id) throw new Error('USER_NOT_FOUND')

    const user = await getFullTarget(client, basic)
    const [points, profile] = await Promise.all([
      loadAgeDataset(),
      getProfilePhoto(client, user)
    ])

    const estimate = estimateCreationFromPoints(user.id, points)
    const displayName = safeText(
      user.displayName || [user.firstName, user.lastName].filter(Boolean).join(' '),
      String(user.id)
    )

    const attachments = profile
      ? {
          profile: InputMedia.photo(profile.buffer, {
            fileName: `profile_${user.id}.jpg`,
            fileMime: profile.mime || 'image/jpeg'
          })
        }
      : {}

    const html = buildInfoHtml(rich, user, estimate, profile?.source || '')
    const fallbackHtml = buildTextFallbackHtml(rich, user, estimate)

    return await sendNativeRich({
      client,
      msg,
      rich,
      html,
      attachments,
      fallbackHtml,
      displayName: `${displayName} • ${user.id}`
    })
  } catch (error) {
    return rich.reply(`
<h2>${rich.emoji('cancel')} USER INFO GAGAL</h2>
<table bordered striped>
<tr><th>${rich.emoji('code')} Format</th><td><code>${esc(prefix)}info @username</code> • <code>${esc(prefix)}info ID</code> • reply user</td></tr>
<tr><th>${rich.emoji('warning')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Coba reply pesan user atau gunakan username/ID yang sudah dikenal akun userbot.</blockquote>`, {
      title: 'User Info Gagal',
      description: errText(error)
    })
  }
}
