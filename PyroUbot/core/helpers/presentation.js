import { premiumEmoji } from './rich-ui.js'
import { config } from '../../config.js'

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function validHttpUrl(value = '') {
  const text = String(value || '').trim()
  return /^https?:\/\//i.test(text) ? text : ''
}

export function normalizeBotUsername(value = '') {
  return String(value || '').trim().replace(/^@/, '')
}

export function botDeepLink(botUsername = '', start = '') {
  const username = normalizeBotUsername(botUsername)
  if (!username) return ''
  const param = String(start || '').trim()
  return param
    ? `https://t.me/${username}?start=${encodeURIComponent(param)}`
    : `https://t.me/${username}`
}

export function helpMediaBlock(input = [], options = {}) {
  const payload = (
    input &&
    typeof input === 'object' &&
    !Array.isArray(input)
  )
    ? input
    : { photos: input }

  const allowVideo = options.allowVideo !== false
  const forcePhotoOnly = options.photoOnly === true

  const videos = forcePhotoOnly
    ? []
    : (Array.isArray(payload.videos)
        ? payload.videos
        : [payload.video]
      )
        .map(validHttpUrl)
        .filter(Boolean)
        .slice(0, 3)

  const photos = [...new Set(
    (Array.isArray(payload.photos)
      ? payload.photos
      : [payload.photos]
    )
      .map(validHttpUrl)
      .filter(Boolean)
      .slice(0, 8)
  )]

  // Prefer VIDEO di help awal jika tersedia (HELP_VIDEO_*), kecuali photoOnly / preferPhoto dipaksa.
  // Edit navigasi sebaiknya photoOnly agar stabil.
  if (allowVideo && videos.length && !forcePhotoOnly && (options.preferVideo || !photos.length || options.preferPhoto === false)) {
    const stableVideos = videos.slice(0, 3)
    if (stableVideos.length === 1) {
      return `<figure><video src="${escapeHtml(stableVideos[0])}"></video><figcaption>${premiumEmoji('rocket')} ${escapeHtml(config.botName)} USERBOT • Preview</figcaption></figure>`
    }
    return `<tg-slideshow>${stableVideos
      .map((url, index) =>
        `<video src="${escapeHtml(url)}" caption="Preview ${index + 1}/${stableVideos.length}"></video>`
      )
      .join('')}<figcaption>${premiumEmoji('rocket')} ${escapeHtml(config.botName)} USERBOT</figcaption></tg-slideshow>`
  }

  if (photos.length && (forcePhotoOnly || !allowVideo || options.preferPhoto !== false)) {
    if (photos.length === 1) {
      return `<figure><img src="${escapeHtml(photos[0])}"/><figcaption>${premiumEmoji('module')} ${escapeHtml(config.botName)} USERBOT</figcaption></figure>`
    }
    return `<tg-slideshow>${photos
      .map((url) => `<img src="${escapeHtml(url)}"/>`)
      .join('')}<figcaption>${premiumEmoji('module')} ${escapeHtml(config.botName)} USERBOT</figcaption></tg-slideshow>`
  }

  if (allowVideo && videos.length && !forcePhotoOnly) {
    const stableVideos = videos.slice(0, 3)
    if (stableVideos.length === 1) {
      return `<figure><video src="${escapeHtml(stableVideos[0])}"></video><figcaption>${premiumEmoji('rocket')} ${escapeHtml(config.botName)} USERBOT • Preview</figcaption></figure>`
    }
    return `<tg-slideshow>${stableVideos
      .map((url, index) =>
        `<video src="${escapeHtml(url)}" caption="Preview ${index + 1}/${stableVideos.length}"></video>`
      )
      .join('')}<figcaption>${premiumEmoji('rocket')} ${escapeHtml(config.botName)} USERBOT</figcaption></tg-slideshow>`
  }

  // Fallback photo if video empty
  if (photos.length === 1) {
    return `<figure><img src="${escapeHtml(photos[0])}"/><figcaption>${premiumEmoji('module')} ${escapeHtml(config.botName)} USERBOT</figcaption></figure>`
  }
  if (photos.length > 1) {
    return `<tg-slideshow>${photos
      .map((url) => `<img src="${escapeHtml(url)}"/>`)
      .join('')}<figcaption>${premiumEmoji('module')} ${escapeHtml(config.botName)} USERBOT</figcaption></tg-slideshow>`
  }

  return ''
}


export function helpAudioBlock(audio = '') {
  const url = validHttpUrl(audio)
  if (!url) return ''
  // Format lengkap seperti sample: judul MUSIC + banner + rich audio player
  return `
<h2>${premiumEmoji('rocket')} ${escapeHtml(config.botName)} MUSIC</h2>
<blockquote>${premiumEmoji('sparkle')} Putar audio langsung dari Help tanpa keluar dari Rich Message.</blockquote>
<figure>
<audio src="${escapeHtml(url)}"></audio>
<figcaption>${premiumEmoji('star')} ${escapeHtml(config.botName)} USERBOT • Rich Audio Player</figcaption>
</figure>`.trim()
}

export function roleAccessHtml({
  action = 'add',
  roleTitle = 'PREMIUM',
  targetName = 'Telegram User',
  targetUsername = '',
  targetId = 0,
  durationText = '',
  durationToken = '',
  addedAtText = '',
  expiresAtText = '',
  botUsername = ''
} = {}) {
  const username = normalizeBotUsername(botUsername)
  const botLink = botDeepLink(username, 'connect')
  const removed = action === 'remove'

  return `
<h2>${premiumEmoji(removed ? 'cancel' : 'check')} AKSES ${escapeHtml(roleTitle)} ${removed ? 'DIHAPUS' : 'AKTIF'}</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td><b>${escapeHtml(targetName || targetUsername || targetId)}</b></td></tr>
<tr><th>${premiumEmoji('tag')} Username</th><td>${targetUsername ? `<b>@${escapeHtml(String(targetUsername).replace(/^@/, ''))}</b>` : '<b>-</b>'}</td></tr>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${Number(targetId || 0)}</code></td></tr>
<tr><th>${premiumEmoji('star')} Title</th><td><b>${removed ? 'NONE' : escapeHtml(roleTitle)}</b></td></tr>
${removed ? '' : `<tr><th>${premiumEmoji('time')} Durasi</th><td><b>${escapeHtml(durationText)}</b>${durationToken ? ` • <code>${escapeHtml(durationToken)}</code>` : ''}</td></tr>`}
${removed ? '' : `<tr><th>${premiumEmoji('check')} Mulai</th><td><b>${escapeHtml(addedAtText || '-')}</b></td></tr>`}
${removed ? '' : `<tr><th>${premiumEmoji('time')} Expired</th><td><b>${escapeHtml(expiresAtText || '-')}</b></td></tr>`}
<tr><th>${premiumEmoji('rocket')} Control Bot</th><td>${username && botLink
    ? `<a href="${escapeHtml(botLink)}">@${escapeHtml(username)}</a>`
    : '<b>Control Bot</b>'}</td></tr>
</table>
<blockquote>${premiumEmoji(removed ? 'info' : 'sparkle')} ${
    removed
      ? 'Akses userbot dihentikan. Hubungi owner jika ingin mengaktifkan kembali.'
      : `Akses aktif. Hubungkan akun Telegram sendiri lewat tombol <b>CONNECT USERBOT</b>${username ? ` di @${escapeHtml(username)}` : ''}.`
  }</blockquote>`
}

export function roleAccessKeyboard(ui, botUsername = '', { removed = false } = {}) {
  const username = normalizeBotUsername(botUsername)
  if (!username || removed) return { inline_keyboard: [] }

  return {
    inline_keyboard: [[
      ui.button('CONNECT USERBOT', {
        url: botDeepLink(username, 'connect'),
        style: 'success',
        emoji: 'rocket'
      })
    ]]
  }
}


/**
 * Kartu panduan gaya Rombakan / Telegram native copy.
 * Blok <pre> menampilkan tombol salin resmi di klien Telegram.
 */
export function usageGuideHtml(opts = {}) {
  const prefix = String(opts.prefix ?? '.')
  const command = String(opts.command || '').replace(/^\.+/, '')
  const title = String(opts.title || command || 'Command')
  const description = String(opts.description || 'Ikuti format di bawah.')
  const usageLine = String(opts.usage || `${prefix}${command} <argumen>`)
  const example = opts.example ? String(opts.example) : ''
  const tip = opts.tip
    ? String(opts.tip)
    : ''
  const brand = String(opts.brand || process.env.__UBOT_BRAND_CREDITS || process.env.CREDITS_TEXT || process.env.WATERMARK_TEXT || (process.env.__UBOT_BRAND_NAME || process.env.USERBOT_NAME ? `userbot by: ${process.env.__UBOT_BRAND_NAME || process.env.USERBOT_NAME}` : 'userbot by: Userbot'))

  return `
<h2>${premiumEmoji('gear')} Cara Pakai .${escapeHtml(command || title)}</h2>
<p>${escapeHtml(description)}</p>
<pre>${escapeHtml(usageLine)}</pre>
${example ? `<blockquote>${premiumEmoji('sparkle')} Contoh: <code>${escapeHtml(example)}</code></blockquote>` : ''}
<blockquote>${premiumEmoji('info')} ${tip}</blockquote>
<footer>${premiumEmoji('premium')} ${escapeHtml(brand)}</footer>`
}
