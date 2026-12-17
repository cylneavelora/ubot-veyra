import { prepareReplyMedia } from '../core/helpers/rich-media.js'

export const meta = {
  title: 'Transaksi Barang',
  description: 'Bukti transaksi selesai dengan Rich Media, slideshow foto, video, audio, file, dan waktu otomatis.',
  usage: '{prefix}done <nama barang>,<harga>,<payment>',
  category: 'Transaction',
  emoji: 'premium',
  aliases: ['donebarang']
}

const TIME_ZONE = String(
  process.env.TRANSAKSI_TIMEZONE || 'Asia/Jakarta'
).trim() || 'Asia/Jakarta'

const UPLOAD_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.TRANSAKSI_UPLOAD_TIMEOUT_MS || 15000)
)

const IMGBB_UPLOAD_URL = 'https://api.imgbb.com/1/upload'

// ISI API KEY IMGBB KAMU LANGSUNG DI SINI.
// Contoh:
// const IMGBB_API_KEYS = ['KEY_1', 'KEY_2']
const IMGBB_API_KEYS = [] // tidak dipakai lagi (foto lewat Bot API file_id)

function imgbbKeys() {
  return [
    ...new Set(
      IMGBB_API_KEYS
        .map((value) => String(value || '').trim())
        .filter(
          (value) =>
            value &&
            value !== 'ac7fefeb65038f093baf55e49a471d32'
        )
    )
  ]
}

const MAX_MEDIA_BYTES = Math.max(
  5 * 1024 * 1024,
  Number(process.env.TRANSAKSI_MAX_MEDIA_BYTES || 50 * 1024 * 1024)
)

const MAX_EVIDENCE_ITEMS = 1

const RICH_EMOJI = {
  stats: "5231200819986047254",
  fire: "5424972470023104089",
  check: "5206607081334906820",
  urgent: "5224607267797606837",
  news: "5456140674028019486",
  admin: "6269097065976961361",
  support: "6120933257044300971",
  sender: "5334998226636390258",
  red: "6122945749870187150",
  green: "5861665979968262792",
  bughdr: "6309739615649538026",
  proses: "5316698440434989602",
  effn: "6104969812792842196",
  effx: "5411590687663608498",
  cd: "6084396322444544568",
  dtk: "6044024639179460298",
  stusr: "5330237710655306682",
  pux: "6125115309650089324",
  fray: "6255963721705719771",
  ausr: "6120541225314426828",
  anam: "6012525821477000612",
  atps: "5857472077547703742",
  aver: "6282641460093260838",
  amode: "6266851803103499415",
  adev: "5830294593945475468",
  multi: "6064617293671831675"
}

const RICH_EMOJI_FALLBACK = {
  stats: "📊",
  fire: "🔥",
  check: "✅",
  urgent: "⚠️",
  news: "📰",
  admin: "🛡️",
  support: "💬",
  sender: "👤",
  red: "🔴",
  green: "🟢",
  bughdr: "🐞",
  proses: "⚙️",
  effn: "✨",
  effx: "💫",
  cd: "⏳",
  dtk: "⏱️",
  stusr: "👥",
  pux: "💎",
  fray: "⚡",
  ausr: "🙋",
  anam: "🏷️",
  atps: "📌",
  aver: "✅",
  amode: "🔧",
  adev: "🧑‍💻",
  multi: "🎯"
}

const CORE_EMOJI_POOL = [
  'premium',
  'sparkle',
  'star',
  'check',
  'folder',
  'pay',
  'time',
  'status',
  'info',
  'rocket',
  'shield',
  'chart',
  'user',
  'image',
  'calendar',
  'location',
  'quote',
  'success',
  'warning',
  'database',
  'code'
]

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function clean(value = '') {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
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

function customPremiumEmoji(key) {
  const id = RICH_EMOJI[key]
  if (!id) return ''
  const fallback = RICH_EMOJI_FALLBACK[key] || '✨'
  return `<tg-emoji emoji-id="${id}">${fallback}</tg-emoji>`
}

function shuffleArray(input = []) {
  const array = [...input]

  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[array[i], array[j]] = [array[j], array[i]]
  }

  return array
}

function createPremiumEmojiDeck(rich) {
  const custom = Object.keys(RICH_EMOJI).map(
    (key) => ({ type: 'custom', key })
  )

  const core = CORE_EMOJI_POOL.map(
    (key) => ({ type: 'core', key })
  )

  let deck = shuffleArray([
    ...custom,
    ...core
  ])

  return function emoji() {
    if (!deck.length) {
      deck = shuffleArray([
        ...custom,
        ...core
      ])
    }

    const item = deck.shift()

    if (item?.type === 'custom') {
      return customPremiumEmoji(item.key)
    }

    try {
      return rich.emoji(item?.key || 'sparkle')
    } catch {
      return '✨'
    }
  }
}

function randomPremiumEmoji(rich) {
  const key =
    Object.keys(RICH_EMOJI)[
      Math.floor(
        Math.random() *
        Object.keys(RICH_EMOJI).length
      )
    ]

  if (key) {
    return customPremiumEmoji(key)
  }

  try {
    return rich.emoji('sparkle')
  } catch {
    return '✨'
  }
}

function dateParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat(
    'id-ID',
    {
      timeZone: TIME_ZONE,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }
  )

  const parts = Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((item) => item.type !== 'literal')
      .map((item) => [item.type, item.value])
  )

  return {
    dayName: parts.weekday || '-',
    day: parts.day || '-',
    month: parts.month || '-',
    year: parts.year || '-',
    hour: parts.hour || '00',
    minute: parts.minute || '00',
    second: parts.second || '00'
  }
}

function formatDateTime(date = new Date()) {
  const p = dateParts(date)

  return {
    date:
      `${p.dayName}, ${p.day} ${p.month} ${p.year}`,
    time:
      `${p.hour}:${p.minute}:${p.second}`,
    full:
      `${p.dayName}, ${p.day} ${p.month} ${p.year} • ${p.hour}:${p.minute}:${p.second}`,
    timezone: TIME_ZONE
  }
}

function formatMoney(value = '') {
  const original = clean(value)
  if (!original) return '-'

  let raw = original
    .toLowerCase()
    .replace(/\brupiah\b/g, '')
    .replace(/\brp\.?/g, '')
    .replace(/\s+/g, '')

  let multiplier = 1

  if (/(jt|juta)$/.test(raw)) {
    multiplier = 1_000_000
    raw = raw.replace(/(jt|juta)$/, '')
  } else if (/(rb|ribu|k)$/.test(raw)) {
    multiplier = 1_000
    raw = raw.replace(/(rb|ribu|k)$/, '')
  } else if (/(m|miliar)$/.test(raw)) {
    multiplier = 1_000_000_000
    raw = raw.replace(/(m|miliar)$/, '')
  }

  const normalized =
    raw
      .replace(/\./g, '')
      .replace(',', '.')

  const number = Number(normalized)

  if (
    Number.isFinite(number) &&
    number >= 0
  ) {
    return `Rp ${new Intl.NumberFormat('id-ID').format(
      Math.round(number * multiplier)
    )}`
  }

  return original
}

async function getReply(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

function messageText(message) {
  return String(
    message?.text ||
    message?.caption ||
    message?.message ||
    message?.raw?.message ||
    ''
  ).trim()
}

function mediaMime(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    message?.media?.document?.mimeType ||
    message?.media?.document?.mime_type ||
    message?.document?.mimeType ||
    message?.document?.mime_type ||
    ''
  ).toLowerCase()
}

function mediaType(message) {
  return String(
    message?.media?.type ||
    message?.media?.constructor?.name ||
    message?.raw?.media?._ ||
    ''
  ).toLowerCase()
}

function mediaFileName(message, kind = 'file') {
  const raw =
    String(
      message?.media?.fileName ||
      message?.media?.file_name ||
      message?.media?.document?.fileName ||
      message?.media?.document?.file_name ||
      ''
    ).trim()

  if (raw) return raw

  const mime = mediaMime(message)

  let ext = 'bin'

  if (kind === 'photo') {
    ext =
      mime.includes('png')
        ? 'png'
        : mime.includes('webp')
          ? 'webp'
          : 'jpg'
  } else if (kind === 'video') {
    ext =
      mime.includes('webm')
        ? 'webm'
        : mime.includes('quicktime')
          ? 'mov'
          : 'mp4'
  } else if (kind === 'audio') {
    ext =
      mime.includes('ogg')
        ? 'ogg'
        : mime.includes('mpeg')
          ? 'mp3'
          : 'm4a'
  } else if (kind === 'sticker') {
    ext =
      mime.includes('webm')
        ? 'webm'
        : mime.includes('tgs')
          ? 'tgs'
          : 'webp'
  }

  return `trx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`
}

function classifyMedia(message) {
  if (!message?.media) return ''

  const mime = mediaMime(message)
  const type = mediaType(message)

  if (
    type.includes('photo') ||
    type.includes('messagemediaphoto')
  ) {
    return 'photo'
  }

  if (
    type.includes('sticker') ||
    mime === 'image/webp' ||
    mime === 'application/x-tgsticker'
  ) {
    return 'sticker'
  }

  if (
    type.includes('video') ||
    type.includes('animation') ||
    mime.startsWith('video/') ||
    mime === 'image/gif'
  ) {
    return 'video'
  }

  if (
    type.includes('audio') ||
    type.includes('voice') ||
    mime.startsWith('audio/')
  ) {
    return 'audio'
  }

  if (mime.startsWith('image/')) {
    return 'photo'
  }

  return 'document'
}

async function getReplyBundle(
  client,
  replied
) {
  if (!replied) return []

  // STABLE MODE:
  // sengaja hanya satu pesan yang direply.
  // Album/slideshow dimatikan supaya Rich Message tidak jatuh ke HTML mentah.
  return [replied]
}

async function downloadMedia(
  client,
  message
) {
  const buffer =
    Buffer.from(
      await client.downloadAsBuffer(
        message.media
      )
    )

  if (!buffer.length) {
    throw new Error(
      'MEDIA_EMPTY'
    )
  }

  if (
    buffer.length >
    MAX_MEDIA_BYTES
  ) {
    throw new Error(
      `MEDIA_TOO_LARGE_${buffer.length}`
    )
  }

  return buffer
}

async function uploadCatbox(
  buffer,
  name,
  mime
) {
  const form =
    new FormData()

  form.append(
    'reqtype',
    'fileupload'
  )

  form.append(
    'fileToUpload',
    new Blob(
      [buffer],
      {
        type:
          mime ||
          'application/octet-stream'
      }
    ),
    name
  )

  const response =
    await fetch(
      'https://catbox.moe/user/api.php',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 CelineUserbot/TransaksiRich'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `CATBOX_HTTP_${response.status}`
    )
  }

  const url =
    String(
      await response.text()
    ).trim()

  if (!/^https?:\/\//i.test(url)) {
    throw new Error(
      'CATBOX_URL_INVALID'
    )
  }

  return url
}

async function uploadLitterbox(
  buffer,
  name,
  mime
) {
  const form =
    new FormData()

  form.append(
    'reqtype',
    'fileupload'
  )

  form.append(
    'time',
    '12h'
  )

  form.append(
    'fileToUpload',
    new Blob(
      [buffer],
      {
        type:
          mime ||
          'application/octet-stream'
      }
    ),
    name
  )

  const response =
    await fetch(
      'https://litterbox.catbox.moe/resources/internals/api.php',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 CelineUserbot/TransaksiRich'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `LITTERBOX_HTTP_${response.status}`
    )
  }

  const url =
    String(
      await response.text()
    ).trim()

  if (!/^https?:\/\//i.test(url)) {
    throw new Error(
      'LITTERBOX_URL_INVALID'
    )
  }

  return url
}

async function uploadTmpfiles(
  buffer,
  name,
  mime
) {
  const form =
    new FormData()

  form.append(
    'file',
    new Blob(
      [buffer],
      {
        type:
          mime ||
          'application/octet-stream'
      }
    ),
    name
  )

  const response =
    await fetch(
      'https://tmpfiles.org/api/v1/upload',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 CelineUserbot/TransaksiRich'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `TMPFILES_HTTP_${response.status}`
    )
  }

  const json =
    await response.json()
      .catch(() => null)

  let url =
    String(
      json?.data?.url ||
      json?.url ||
      ''
    ).trim()

  if (!/^https?:\/\//i.test(url)) {
    throw new Error(
      'TMPFILES_URL_INVALID'
    )
  }

  url = url.replace(
    /^https?:\/\/tmpfiles\.org\//i,
    'https://tmpfiles.org/dl/'
  )

  return url
}

async function uploadTelegraph(
  buffer,
  name,
  mime
) {
  const form =
    new FormData()

  form.append(
    'file',
    new Blob(
      [buffer],
      {
        type:
          mime || 'image/jpeg'
      }
    ),
    name
  )

  const response =
    await fetch(
      'https://telegra.ph/upload',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 CelineUserbot/TransaksiRich'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `TELEGRAPH_HTTP_${response.status}`
    )
  }

  const json =
    await response.json()
      .catch(() => null)

  const src =
    String(
      json?.[0]?.src || ''
    ).trim()

  if (!src) {
    throw new Error(
      'TELEGRAPH_URL_INVALID'
    )
  }

  return src.startsWith('http')
    ? src
    : `https://telegra.ph${src}`
}

async function uploadImgBB(
  buffer,
  name,
  mime
) {
  const keys =
    imgbbKeys()

  if (!keys.length) {
    throw new Error(
      'IMGBB_API_KEY_BELUM_DIISI_DI_CODE'
    )
  }

  let lastError =
    'IMGBB_UPLOAD_FAILED'

  for (const key of keys) {
    try {
      const form =
        new FormData()

      // ImgBB API v1 menerima file biner lewat multipart/form-data field "image".
      form.append(
        'image',
        new Blob(
          [buffer],
          {
            type:
              mime ||
              'image/jpeg'
          }
        ),
        name || 'upload.jpg'
      )

      form.append(
        'name',
        String(
          name ||
          `trx_${Date.now()}`
        ).replace(
          /\.[a-z0-9]+$/i,
          ''
        )
      )

      const url =
        new URL(
          IMGBB_UPLOAD_URL
        )

      url.searchParams.set(
        'key',
        key
      )

      const response =
        await fetch(
          url,
          {
            method: 'POST',
            body: form,
            signal:
              AbortSignal.timeout(
                UPLOAD_TIMEOUT_MS
              ),
            headers: {
              'Accept':
                'application/json',
              'User-Agent':
                'Mozilla/5.0 CelineUserbot/TransaksiImgBB'
            }
          }
        )

      const json =
        await response.json()
          .catch(() => null)

      if (
        !response.ok ||
        json?.success !== true
      ) {
        throw new Error(
          String(
            json?.error?.message ||
            json?.error?.code ||
            `IMGBB_HTTP_${response.status}`
          )
        )
      }

      const directUrl =
        String(
          json?.data?.url ||
          json?.data?.display_url ||
          json?.data?.image?.url ||
          ''
        ).trim()

      if (
        !/^https?:\/\/i\.ibb\.co\//i.test(
          directUrl
        ) &&
        !/^https?:\/\//i.test(
          directUrl
        )
      ) {
        throw new Error(
          'IMGBB_DIRECT_URL_INVALID'
        )
      }

      return directUrl
    } catch (error) {
      lastError =
        errText(error)
    }
  }

  throw new Error(
    `IMGBB_UPLOAD_FAILED: ${lastError}`
  )
}

async function uploadPublicMedia({
  buffer,
  name,
  mime,
  kind
}) {
  if (kind !== 'photo') {
    throw new Error(
      'ONLY_ONE_PHOTO_SUPPORTED'
    )
  }

  return uploadImgBB(
    buffer,
    name,
    mime
  )
}

async function buildEvidence({
  client,
  manager,
  self,
  replied
}) {
  if (!replied) {
    return { sourceCount: 0, note: '', items: [], failed: [] }
  }

  const note = messageText(replied) || ''

  // Foto / video dari reply dikirim lewat Bot API (file_id) lalu ditempel ke Rich Message
  // sebagai <img src="tg://photo?id=..."> + payload `media` — pola yang sama dengan .buildrich/.buildauto.
  // (Sebelumnya foto dipasang lewat URL ImgBB; Telegram menolaknya di inline → jatuh ke teks HTML mentah.)
  let media = null
  let mediaError = ''
  try {
    media = await prepareReplyMedia({ client, manager, self, replied })
  } catch (error) {
    mediaError = errText(error)
    console.warn('[DONE MEDIA]', mediaError)
  }

  if (!media) {
    return {
      sourceCount: 1,
      note,
      items: [],
      failed: mediaError ? [mediaError] : [],
      ignoredMedia: Boolean(replied?.media) && !mediaError
    }
  }

  return {
    sourceCount: 1,
    note,
    items: [{ kind: media.kind, index: 1, media }],
    failed: []
  }
}

function evidenceLabel(evidence) {
  if (!evidence?.sourceCount) return 'TANPA LAMPIRAN'

  const item = Array.isArray(evidence?.items) ? evidence.items[0] : null
  if (item?.kind === 'photo') return evidence?.note ? '1 FOTO + TEKS' : '1 FOTO'
  if (item?.kind === 'video') return evidence?.note ? '1 VIDEO + TEKS' : '1 VIDEO'
  if (evidence?.failed?.length) return 'MEDIA GAGAL DIUNGGAH'
  if (evidence?.note) return 'PESAN TEKS'
  if (evidence?.ignoredMedia) return 'MEDIA TIDAK DIGABUNG'
  return 'PESAN'
}

function buildPhotoBlock(
  rich,
  photos = []
) {
  const photo =
    photos?.[0]

  if (!photo?.url) {
    return ''
  }

  // ImgBB memberi direct HTTPS URL i.ibb.co.
  // Single <img> adalah format paling stabil untuk Rich Message.
  return `<img src="${esc(photo.url)}"/>`
}

function buildVideoBlock(
  rich,
  videos = []
) {
  return videos
    .map(
      (item, index) => `
<video src="${esc(item.url)}" caption="Bukti video ${index + 1}/${videos.length}"></video>`
    )
    .join('\n')
}

function buildAudioBlock(
  audios = []
) {
  return audios
    .map(
      (item, index) => `
<audio src="${esc(item.url)}" caption="Bukti audio ${index + 1}/${audios.length}"></audio>`
    )
    .join('\n')
}

function buildStickerBlock(
  rich,
  stickers = []
) {
  return stickers
    .map(
      (item, index) => `
<figure>
<img src="${esc(item.url)}"/>
<figcaption>${randomPremiumEmoji(rich)} Stiker bukti ${index + 1}/${stickers.length}</figcaption>
</figure>`
    )
    .join('\n')
}

function buildDocumentBlock(
  rich,
  documents = []
) {
  if (!documents.length) {
    return ''
  }

  return `
${documents
  .map(
    (item, index) =>
      `<p>${randomPremiumEmoji(rich)} <a href="${esc(item.url)}">Buka file bukti ${index + 1}</a></p>`
  )
  .join('\n')}`
}

function evidenceMediaHtml(rich, evidence) {
  const item = Array.isArray(evidence?.items) ? evidence.items[0] : null
  return item?.media?.html || ''
}

function evidenceNoteHtml(
  rich,
  evidence
) {
  const text =
    String(
      evidence?.note || ''
    ).trim()

  if (!text) {
    return ''
  }

  const preview =
    text.length > 900
      ? `${text.slice(0, 900)}…`
      : text

  return `
<p>${randomPremiumEmoji(rich)} <b>Bukti / Catatan</b></p>
<p>${esc(preview)}</p>`
}

function mediaStatusHtml(
  evidence
) {
  const failed =
    Array.isArray(evidence?.failed)
      ? evidence.failed.length
      : 0

  if (!failed) {
    return '<b>SEMUA MEDIA TERPASANG</b>'
  }

  return `<b>${Math.max(0, evidence.items.length)} BERHASIL • ${failed} GAGAL</b>`
}


function mediaRichRow(rich, evidence, emoji) {
  const item = Array.isArray(evidence?.items) ? evidence.items[0] : null
  if (!item) {
    if (evidence?.failed?.length) {
      return `
<tr>
  <th>${emoji()} Media</th>
  <td><b>GAGAL</b> • <code>${esc(String(evidence.failed[0]).slice(0, 80))}</code></td>
</tr>`
    }
    return ''
  }
  return `
<tr>
  <th>${emoji()} Media</th>
  <td><b>${item.kind === 'video' ? '1 VIDEO' : '1 FOTO'} • MENYATU DI RICH</b></td>
</tr>`
}

function errorHtml(
  rich,
  title,
  error
) {
  return `
<h2>${randomPremiumEmoji(rich)} ${esc(title)} GAGAL</h2>

<table bordered striped>
<tr>
  <th>${randomPremiumEmoji(rich)} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
<tr>
  <th>${randomPremiumEmoji(rich)} Status</th>
  <td><b>FAILED</b></td>
</tr>
</table>

<p>${randomPremiumEmoji(rich)} Coba ulangi command. Kalau pakai reply foto, pastikan bot kontrol pernah di-/start oleh akun ini.</p>
<footer>${randomPremiumEmoji(rich)} TRANSAKSI BARANG • RICH MEDIA</footer>`
}


function parseDone(rawArgs = '') {
  const parts =
    String(rawArgs || '')
      .trim()
      .split(',')
      .map(clean)

  if (parts.length < 3) {
    return null
  }

  const itemName =
    parts.shift() || ''

  const price =
    parts.shift() || ''

  const payment =
    parts.join(', ').trim()

  if (
    !itemName ||
    !price ||
    !payment
  ) {
    return null
  }

  return {
    itemName,
    price:
      formatMoney(price),
    payment
  }
}

function helpHtml(
  rich,
  prefix
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  return `
<h2>${emoji()} TRANSAKSI BARANG ${emoji()}</h2>

<table bordered striped>
<tr>
  <th>${emoji()} Command</th>
  <td><code>${esc(prefix)}done nama barang,harga,payment</code></td>
</tr>
<tr>
  <th>${emoji()} Contoh</th>
  <td><code>${esc(prefix)}done userbot,5000,QRIS All Payment</code></td>
</tr>
<tr>
  <th>${emoji()} Reply</th>
  <td><b>TEXT • 1 FOTO • TANPA REPLY</b></td>
</tr>
</table>

<p>${emoji()} Reply 1 foto akan digabung langsung ke Rich Message menggunakan direct ImgBB link.</p>
<footer>${emoji()} TRANSAKSI BARANG • 1 FOTO • FULL RICH</footer>`
}

function successHtml({
  rich,
  data,
  stamp,
  evidence
}) {
  const emoji =
    createPremiumEmojiDeck(rich)

  const media =
    evidenceMediaHtml(
      rich,
      evidence
    )

  return `
${media}

<h2>${emoji()} 「 TRANSAKSI BERHASIL 」 ${emoji()}</h2>

<p>${emoji()} <b>DETAIL TRANSAKSI</b></p>

<table bordered striped>
<tr>
  <th>${emoji()} Barang</th>
  <td><b>${esc(data.itemName)}</b></td>
</tr>
<tr>
  <th>${emoji()} Nominal</th>
  <td><b>${esc(data.price)}</b></td>
</tr>
<tr>
  <th>${emoji()} Payment</th>
  <td><b>${esc(data.payment)}</b></td>
</tr>
<tr>
  <th>${emoji()} Tanggal</th>
  <td><b>${esc(stamp.date)}</b></td>
</tr>
<tr>
  <th>${emoji()} Waktu</th>
  <td><code>${esc(stamp.time)}</code></td>
</tr>
<tr>
  <th>${emoji()} Zona Waktu</th>
  <td><code>${esc(stamp.timezone)}</code></td>
</tr>
<tr>
  <th>${emoji()} Bukti</th>
  <td><b>${esc(evidenceLabel(evidence))}</b></td>
</tr>
${mediaRichRow(
  rich,
  evidence,
  emoji
)}
<tr>
  <th>${emoji()} Status</th>
  <td><b>PAID • DONE • SUCCESS</b></td>
</tr>
</table>

${evidenceNoteHtml(
  rich,
  evidence
)}

<p>${emoji()} <b>Terima kasih telah order.</b></p>
<p>${emoji()} Transaksi selesai dan tercatat pada <b>${esc(stamp.full)}</b>.</p>

<footer>${emoji()} PAYMENT VERIFIED • ${emoji()} TRANSACTION COMPLETED • ${emoji()} THANK YOU</footer>`
}

export async function run({
  client,
  msg,
  rawArgs,
  prefix,
  rich,
  manager,
  self
}) {
  const data =
    parseDone(rawArgs)

  if (!data) {
    return rich.reply(
      helpHtml(
        rich,
        prefix
      ),
      {
        title:
          'Transaksi Barang',
        description:
          'Format transaksi selesai'
      }
    )
  }

  try {
    const replied =
      await getReply(
        client,
        msg
      )

    const evidence =
      await buildEvidence({
        client,
        manager,
        self,
        replied
      })

    const stamp =
      formatDateTime(
        new Date()
      )

    const mediaItem = evidence.items?.[0] || null

    return rich.reply(
      successHtml({
        rich,
        data,
        stamp,
        evidence
      }),
      {
        title:
          `Transaksi • ${data.itemName}`,
        description:
          `${data.price} • ${data.payment}`,
        ...(mediaItem?.media?.media ? { media: mediaItem.media.media } : {})
      }
    )
  } catch (error) {
    console.error(
      '[DONE TRANSAKSI ERROR]',
      error?.stack ||
      error?.message ||
      error
    )

    return rich.reply(
      errorHtml(
        rich,
        'TRANSAKSI',
        error
      ),
      {
        title:
          'Transaksi Barang',
        description:
          errText(error)
      }
    )
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'done',
      'donebarang'
    ],
    run,
    {
      description:
        meta.description,
      usage:
        meta.usage,
      category:
        meta.category,
      emoji:
        meta.emoji
    }
  )
}
