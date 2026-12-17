import fs from 'node:fs'
import path from 'node:path'

export const meta = {
  title: 'Notes Premium',
  description: 'Simpan dan ambil note semua tipe pesan, rich text, media, album/slide per akun userbot.',
  usage: '{prefix}addnote nama reply pesan • {prefix}get nama • {prefix}listnote • {prefix}delnote nama',
  category: 'Notes',
  emoji: 'database'
}

const DATA_FILE = path.resolve(
  process.cwd(),
  process.env.NOTES_DATA_FILE || './data/notes.json'
)

const TMP_FILE = `${DATA_FILE}.tmp`
const BACKUP_FILE = `${DATA_FILE}.bak`

const PAGE_SIZE = Math.max(
  5,
  Math.min(50, Number(process.env.NOTES_PAGE_SIZE || 20))
)

const NOTE_NAME_MAX = Math.max(
  64,
  Math.min(256, Number(process.env.NOTES_NAME_MAX || 128))
)

const NOTE_PREVIEW_MAX = Math.max(
  250,
  Math.min(4000, Number(process.env.NOTES_PREVIEW_MAX || 1200))
)


// ============================================================
// PREMIUM EMOJI TAMBAHAN
// Dipakai random agar tampilan Notes lebih hidup.
// ============================================================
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
  'success',
  'warning',
  'database',
  'code',
  'download',
  'menu',
  'dot'
]

function customPremiumEmoji(key) {
  const id = RICH_EMOJI[key]
  if (!id) return ''

  return `<tg-emoji emoji-id="${id}">${RICH_EMOJI_FALLBACK[key] || '✨'}</tg-emoji>`
}

function shuffleArray(input = []) {
  const rows = [...input]

  for (let index = rows.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    ;[rows[index], rows[randomIndex]] = [rows[randomIndex], rows[index]]
  }

  return rows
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
  const customKeys = Object.keys(RICH_EMOJI)
  const useCustom = Math.random() < 0.7

  if (useCustom && customKeys.length) {
    const key = customKeys[Math.floor(Math.random() * customKeys.length)]
    return customPremiumEmoji(key)
  }

  const core = CORE_EMOJI_POOL[Math.floor(Math.random() * CORE_EMOJI_POOL.length)]

  try {
    return rich.emoji(core || 'sparkle')
  } catch {
    return '✨'
  }
}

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

function defaultData() {
  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    users: {}
  }
}

function normalizeNote(row = {}) {
  const archiveMessageIds =
    Array.isArray(row.archiveMessageIds)
      ? row.archiveMessageIds.map(Number).filter(Boolean)
      : []

  const sourceMessageIds =
    Array.isArray(row.sourceMessageIds)
      ? row.sourceMessageIds.map(Number).filter(Boolean)
      : (
          Array.isArray(row.messageIds)
            ? row.messageIds.map(Number).filter(Boolean)
            : []
        )

  return {
    name: String(row.name || ''),
    key: String(row.key || ''),

    // Source asli hanya metadata/fallback untuk note versi lama.
    sourceChatId: Number(row.sourceChatId || 0),
    sourceMessageIds,

    // Note versi baru disimpan ulang ke Saved Messages akun userbot sendiri.
    // Ini membuat note jauh lebih tahan kalau pesan sumber nanti hilang.
    archiveChatId: Number(row.archiveChatId || 0),
    archiveMessageIds,
    archiveMode: String(row.archiveMode || ''),

    // Backward compatibility dengan schema lama.
    messageIds:
      archiveMessageIds.length
        ? archiveMessageIds
        : sourceMessageIds,

    itemCount: Number(
      row.itemCount ||
      archiveMessageIds.length ||
      sourceMessageIds.length ||
      0
    ),
    kind: String(row.kind || 'message'),
    preview: String(row.preview || ''),
    sourceLength: Number(row.sourceLength || 0),
    createdAt: String(row.createdAt || ''),
    updatedAt: String(row.updatedAt || '')
  }
}

function normalizeData(raw = {}) {
  const users = {}

  for (const [userId, row] of Object.entries(raw?.users || {})) {
    const notes = {}

    for (const [key, note] of Object.entries(row?.notes || {})) {
      notes[String(key)] = normalizeNote(note)
    }

    users[String(userId)] = { notes }
  }

  return {
    version: 2,
    updatedAt: String(raw?.updatedAt || new Date().toISOString()),
    users
  }
}

function ensureDir() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
}

function atomicWrite(data) {
  ensureDir()

  const normalized = normalizeData({
    ...data,
    updatedAt: new Date().toISOString()
  })

  try {
    if (fs.existsSync(DATA_FILE)) {
      fs.copyFileSync(DATA_FILE, BACKUP_FILE)
    }
  } catch {}

  fs.writeFileSync(
    TMP_FILE,
    JSON.stringify(normalized, null, 2),
    { encoding: 'utf8', mode: 0o600 }
  )

  fs.renameSync(TMP_FILE, DATA_FILE)

  try { fs.chmodSync(DATA_FILE, 0o600) } catch {}
  try {
    if (fs.existsSync(BACKUP_FILE)) fs.chmodSync(BACKUP_FILE, 0o600)
  } catch {}

  return normalized
}

function readJson(file) {
  try {
    if (!fs.existsSync(file)) return null
    return normalizeData(
      JSON.parse(fs.readFileSync(file, 'utf8'))
    )
  } catch {
    return null
  }
}

function readData() {
  ensureDir()

  const primary = readJson(DATA_FILE)
  if (primary) return primary

  const backup = readJson(BACKUP_FILE)
  if (backup) {
    atomicWrite(backup)
    return backup
  }

  return atomicWrite(defaultData())
}

function updateData(mutator) {
  const data = readData()
  mutator(data)
  return atomicWrite(data)
}

function normalizeName(value = '') {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
}

function displayName(value = '') {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
}

function validName(value = '') {
  const name = displayName(value)

  if (!name || name.length > 64) return false
  if (/[\u0000-\u001F\u007F]/.test(name)) return false

  return true
}

function getUserNotes(userId) {
  const data = readData()
  return data.users[String(userId)]?.notes || {}
}

function getNote(userId, name) {
  const key = normalizeName(name)
  return normalizeNote(
    getUserNotes(userId)[key] || {}
  )
}

function saveNote(userId, note) {
  const normalized = normalizeNote(note)
  const key = normalizeName(normalized.name)

  updateData((data) => {
    const userKey = String(userId)

    if (!data.users[userKey]) {
      data.users[userKey] = { notes: {} }
    }

    data.users[userKey].notes[key] = {
      ...normalized,
      key,
      updatedAt: new Date().toISOString()
    }
  })

  return getNote(userId, normalized.name)
}

function deleteNote(userId, name) {
  const key = normalizeName(name)
  let removed = null

  updateData((data) => {
    const row = data.users[String(userId)]
    if (!row?.notes?.[key]) return

    removed = normalizeNote(row.notes[key])
    delete row.notes[key]
  })

  return removed
}

function listNotes(userId) {
  return Object.values(getUserNotes(userId))
    .map(normalizeNote)
    .filter((note) => note.name && (note.archiveMessageIds.length || note.sourceMessageIds.length || note.messageIds.length))
    .sort((a, b) =>
      a.name.localeCompare(b.name, 'id', { sensitivity: 'base' })
    )
}

function messagePreview(message) {
  const text = String(
    message?.text ||
    message?.caption ||
    message?.message ||
    message?.raw?.message ||
    ''
  )
    .trim()
    .replace(/\s+/g, ' ')

  if (!text) return ''

  return text.length > NOTE_PREVIEW_MAX
    ? `${text.slice(0, NOTE_PREVIEW_MAX)}...`
    : text
}

function messageSourceLength(message) {
  return String(
    message?.text ||
    message?.caption ||
    message?.message ||
    message?.raw?.message ||
    ''
  ).length
}

function detectKind(message) {
  const type = String(
    message?.media?.type ||
    message?.media?.constructor?.name ||
    message?.raw?.media?._ ||
    message?.raw?._ ||
    ''
  ).toLowerCase()

  if (type.includes('photo')) return 'photo'
  if (type.includes('sticker')) return 'sticker'
  if (type.includes('video')) return 'video'
  if (type.includes('animation') || type.includes('gif')) return 'animation'
  if (type.includes('audio')) return 'audio'
  if (type.includes('voice')) return 'voice'
  if (type.includes('document')) return 'document'
  if (type.includes('poll')) return 'poll'
  if (type.includes('contact')) return 'contact'
  if (type.includes('venue')) return 'venue'
  if (type.includes('geo') || type.includes('location')) return 'location'
  if (type.includes('game')) return 'game'
  if (type.includes('story')) return 'story'
  if (type.includes('webpage')) return 'webpage'
  if (type.includes('rich')) return 'rich'

  if (message?.media) return 'media'

  if (
    String(
      message?.text ||
      message?.caption ||
      message?.message ||
      ''
    ).trim()
  ) {
    return 'text'
  }

  return 'message'
}

function kindLabel(kind = '') {
  const map = {
    text: 'TEXT',
    photo: 'PHOTO',
    sticker: 'STICKER',
    video: 'VIDEO',
    audio: 'AUDIO',
    voice: 'VOICE',
    document: 'DOCUMENT',
    animation: 'ANIMATION',
    poll: 'POLL',
    contact: 'CONTACT',
    venue: 'VENUE',
    location: 'LOCATION',
    game: 'GAME',
    story: 'STORY',
    webpage: 'WEB PAGE',
    rich: 'RICH MESSAGE',
    media: 'MEDIA',
    album: 'MEDIA GROUP / SLIDE'
  }

  return map[String(kind || '').toLowerCase()] || String(kind || 'MESSAGE').toUpperCase()
}

function formatDate(value = '') {
  if (!value) return '-'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'

  return date.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta'
  })
}

async function richInfo(rich, {
  title,
  icon = 'info',
  rows = [],
  quote = '',
  description = ''
}) {
  const emoji = createPremiumEmojiDeck(rich)

  const body = rows.map(([, label, value]) => `
<tr>
<th>${emoji()} ${esc(label)}</th>
<td>${value}</td>
</tr>`).join('')

  const html = `
<h2>${emoji()} ${esc(title)} ${emoji()}</h2>
${body ? `<table bordered striped>${body}</table>` : ''}
${quote ? `<p>${emoji()} ${quote}</p>` : ''}
<footer>${emoji()} NOTES PREMIUM • ${emoji()} PRIVATE USERBOT DATA</footer>`

  return rich.reply(html, {
    title,
    description: description || title
  })
}

async function repliedMessages(client, msg) {
  let replied = null

  try {
    replied = await client.getReplyTo(msg)
  } catch {}

  if (!replied) return []

  // If the replied message is part of an album/media group, capture the
  // complete group. mtcute getMessageGroup() is designed for this.
  try {
    const grouped = await client.getMessageGroup(replied)

    if (Array.isArray(grouped) && grouped.length > 1) {
      return grouped
        .filter(Boolean)
        .sort((a, b) => Number(a.id || 0) - Number(b.id || 0))
    }
  } catch {}

  return [replied]
}


function normalizeSentMessages(value) {
  if (!value) return []

  const rows =
    Array.isArray(value)
      ? value
      : [value]

  return rows
    .flatMap((row) => Array.isArray(row) ? row : [row])
    .filter(Boolean)
    .sort((a, b) => Number(a?.id || 0) - Number(b?.id || 0))
}

async function archiveOneMessage(
  client,
  selfId,
  message
) {
  // 1) COPY native: terbaik untuk text/entity/media tanpa header forward.
  try {
    const copied =
      await client.sendCopy({
        message,
        toChatId: selfId
      })

    const rows =
      normalizeSentMessages(copied)

    if (rows.length) {
      return {
        messages: rows,
        mode: 'copy'
      }
    }
  } catch {}

  // 2) FORWARD fallback: berguna untuk tipe/special message yang tidak bisa dicopy.
  try {
    const forwarded =
      await client.forwardMessages({
        messages: [message],
        toChatId: selfId
      })

    const rows =
      normalizeSentMessages(forwarded)

    if (rows.length) {
      return {
        messages: rows,
        mode: 'forward'
      }
    }
  } catch {}

  throw new Error('NOTE_ARCHIVE_MESSAGE_UNSUPPORTED')
}

async function archiveMessages(
  client,
  selfId,
  messages
) {
  if (!messages.length) {
    throw new Error('NOTE_ARCHIVE_EMPTY')
  }

  // Album/media group dicoba sebagai satu grup dulu agar struktur slide native
  // tetap dipertahankan di Saved Messages.
  if (
    messages.length > 1 &&
    typeof client?.sendCopyGroup === 'function'
  ) {
    try {
      const copied =
        await client.sendCopyGroup({
          messages,
          toChatId: selfId
        })

      const rows =
        normalizeSentMessages(copied)

      if (rows.length) {
        return {
          messages: rows,
          mode: 'copy-group'
        }
      }
    } catch {}
  }

  const archived = []
  const modes = []

  for (const message of messages) {
    const result =
      await archiveOneMessage(
        client,
        selfId,
        message
      )

    archived.push(
      ...result.messages
    )
    modes.push(result.mode)
  }

  return {
    messages: archived,
    mode:
      [...new Set(modes)].length === 1
        ? modes[0]
        : 'mixed'
  }
}

async function deleteArchiveMessages(
  client,
  note
) {
  const chatId =
    Number(
      note?.archiveChatId || 0
    )

  const ids =
    Array.isArray(note?.archiveMessageIds)
      ? note.archiveMessageIds
          .map(Number)
          .filter(Boolean)
      : []

  if (!chatId || !ids.length) {
    return false
  }

  try {
    if (
      typeof client?.deleteMessagesById ===
      'function'
    ) {
      await client.deleteMessagesById(
        chatId,
        ids,
        {
          revoke: true
        }
      )

      return true
    }
  } catch {}

  try {
    await client.deleteMessages(
      chatId,
      ids,
      {
        revoke: true
      }
    )

    return true
  } catch {}

  return false
}

async function addNote(ctx) {
  const {
    client,
    msg,
    self,
    rawArgs,
    prefix,
    rich
  } = ctx

  const name =
    displayName(rawArgs)

  if (!validName(name)) {
    const wm = String(process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra')
    return rich.reply(`
<h2>${rich.emoji('premium')} Cara Pakai .addnote</h2>
<p>Simpan pesan (teks/media) ke note private userbot.</p>
<pre>${esc(prefix)}addnote nama</pre>
<blockquote>${rich.emoji('sparkle')} Reply pesan yang ingin disimpan, lalu ketik perintah di atas.</blockquote>
<blockquote>${rich.emoji('info')} Nama: 1–${NOTE_NAME_MAX} karakter. Support: TEXT • PHOTO • VIDEO • STICKER • FILE • AUDIO • VOICE • POLL • ALBUM</blockquote>
<blockquote>${esc(wm)}</blockquote>`, {
      title: 'Cara Pakai .addnote',
      description: 'Reply pesan + nama note'
    })
  }

  const messages =
    await repliedMessages(
      client,
      msg
    )

  if (!messages.length) {
    return richInfo(rich, {
      title: 'ADDNOTE GAGAL',
      icon: 'cancel',
      rows: [
        ['warning', 'Masalah', '<b>Tidak ada pesan yang direply.</b>'],
        ['code', 'Contoh', `<code>${esc(prefix)}addnote ${esc(name || 'nama')}</code>`],
        ['premium', 'Support', '<b>Semua tipe pesan Telegram yang dapat dicopy/forward oleh akun userbot.</b>']
      ]
    })
  }

  const sourceChatId =
    Number(
      messages[0]?.chat?.id ||
      msg.chat?.id ||
      0
    )

  const sourceMessageIds =
    messages
      .map(
        (message) =>
          Number(message?.id || 0)
      )
      .filter(Boolean)

  if (
    !sourceChatId ||
    !sourceMessageIds.length
  ) {
    return richInfo(rich, {
      title: 'ADDNOTE GAGAL',
      icon: 'cancel',
      rows: [
        ['warning', 'Error', '<code>SOURCE_MESSAGE_INVALID</code>']
      ]
    })
  }

  let archived

  try {
    archived =
      await archiveMessages(
        client,
        Number(self.id),
        messages
      )
  } catch (error) {
    return richInfo(rich, {
      title: 'ADDNOTE GAGAL',
      icon: 'cancel',
      rows: [
        ['database', 'Nama Note', `<code>${esc(name)}</code>`],
        ['warning', 'Archive', '<b>Gagal menyimpan salinan ke Saved Messages.</b>'],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ]
    })
  }

  const archiveMessageIds =
    archived.messages
      .map(
        (message) =>
          Number(message?.id || 0)
      )
      .filter(Boolean)

  if (!archiveMessageIds.length) {
    return richInfo(rich, {
      title: 'ADDNOTE GAGAL',
      icon: 'cancel',
      rows: [
        ['warning', 'Error', '<code>ARCHIVE_MESSAGE_INVALID</code>']
      ]
    })
  }

  const existing =
    getNote(
      self.id,
      name
    )

  const kind =
    messages.length > 1
      ? 'album'
      : detectKind(
          messages[0]
        )

  const preview =
    messages
      .map(messagePreview)
      .filter(Boolean)
      .join(' | ')
      .slice(
        0,
        NOTE_PREVIEW_MAX
      )

  const sourceLength =
    messages.reduce(
      (total, message) =>
        total +
        messageSourceLength(
          message
        ),
      0
    )

  const now =
    new Date().toISOString()

  // Jika note lama sudah memakai archive, bersihkan archive lama setelah
  // salinan baru berhasil dibuat agar Saved Messages tidak menumpuk.
  if (
    existing?.archiveMessageIds?.length
  ) {
    await deleteArchiveMessages(
      client,
      existing
    ).catch(() => {})
  }

  const saved =
    saveNote(
      self.id,
      {
        name,
        key:
          normalizeName(name),

        sourceChatId,
        sourceMessageIds,

        archiveChatId:
          Number(self.id),
        archiveMessageIds,
        archiveMode:
          archived.mode,

        itemCount:
          archiveMessageIds.length,
        kind,
        preview,
        sourceLength,

        createdAt:
          existing?.name
            ? existing.createdAt || now
            : now,
        updatedAt:
          now
      }
    )

  const total =
    listNotes(
      self.id
    ).length

  return richInfo(rich, {
    title:
      existing?.name
        ? 'NOTE BERHASIL DIUPDATE'
        : 'NOTE BERHASIL DISIMPAN',
    icon: 'success',
    rows: [
      ['premium', 'Userbot', self.username
        ? `<b>@${esc(self.username)}</b>`
        : `<code>${self.id}</code>`],
      ['database', 'Nama Note', `<code>${esc(saved.name)}</code>`],
      ['folder', 'Tipe', `<b>${esc(kindLabel(saved.kind))}</b>`],
      ['database', 'Jumlah Item', `<b>${saved.itemCount}</b>`],
      ['chart', 'Karakter', `<b>${saved.sourceLength.toLocaleString('id-ID')}</b>`],
      ['check', 'Storage', '<b>SAVED MESSAGES ARCHIVE</b>'],
      ['status', 'Mode Simpan', `<b>${esc(String(saved.archiveMode || 'copy').toUpperCase())}</b>`],
      ['time', 'Tersimpan', `<code>${esc(formatDate(saved.updatedAt))}</code>`],
      ['chart', 'Total Note', `<b>${total}</b>`]
    ],
    quote: `Ambil dengan ${esc(prefix)}get ${esc(saved.name)}. Isi asli disimpan sebagai salinan Telegram, bukan dipotong ke JSON.`
  })
}

async function fetchStoredMessages(client, note) {
  const archiveChatId =
    Number(
      note?.archiveChatId || 0
    )

  const archiveIds =
    Array.isArray(note?.archiveMessageIds)
      ? note.archiveMessageIds
          .map(Number)
          .filter(Boolean)
      : []

  if (
    archiveChatId &&
    archiveIds.length
  ) {
    try {
      const rows =
        await client.getMessages(
          archiveChatId,
          archiveIds
        )

      const found =
        (Array.isArray(rows)
          ? rows
          : [rows])
          .filter(Boolean)
          .sort(
            (a, b) =>
              Number(a.id || 0) -
              Number(b.id || 0)
          )

      if (found.length) {
        return found
      }
    } catch {}
  }

  // Backward compatibility untuk note lama sebelum Saved Messages archive.
  const sourceChatId =
    Number(
      note?.sourceChatId || 0
    )

  const sourceIds =
    Array.isArray(note?.sourceMessageIds)
      ? note.sourceMessageIds
          .map(Number)
          .filter(Boolean)
      : (
          Array.isArray(note?.messageIds)
            ? note.messageIds
                .map(Number)
                .filter(Boolean)
            : []
        )

  if (
    !sourceChatId ||
    !sourceIds.length
  ) {
    return []
  }

  try {
    const rows =
      await client.getMessages(
        sourceChatId,
        sourceIds
      )

    return (Array.isArray(rows)
      ? rows
      : [rows])
      .filter(Boolean)
      .sort(
        (a, b) =>
          Number(a.id || 0) -
          Number(b.id || 0)
      )
  } catch {
    return []
  }
}

async function sendStoredNote(client, msg, messages) {
  if (!messages.length) {
    throw new Error('SOURCE_MESSAGE_NOT_FOUND')
  }

  // Jalur terbaik: pertahankan album/media-group.
  if (
    messages.length > 1 &&
    typeof client?.sendCopyGroup ===
      'function'
  ) {
    try {
      return await client.sendCopyGroup({
        messages,
        toChatId:
          msg.chat.id,
        replyTo:
          msg.id
      })
    } catch {}
  }

  const sent = []

  for (
    let index = 0;
    index < messages.length;
    index++
  ) {
    const message =
      messages[index]

    // Copy native mempertahankan entities, caption dan media sebanyak mungkin.
    try {
      const copied =
        await client.sendCopy({
          message,
          toChatId:
            msg.chat.id,
          ...(index === 0
            ? {
                replyTo:
                  msg.id
              }
            : {})
        })

      sent.push(
        ...normalizeSentMessages(
          copied
        )
      )

      continue
    } catch {}

    // Fallback special/rich/protected-by-copy: forward asli.
    try {
      const forwarded =
        await client.forwardMessages({
          messages: [message],
          toChatId:
            msg.chat.id
        })

      sent.push(
        ...normalizeSentMessages(
          forwarded
        )
      )

      continue
    } catch (error) {
      throw new Error(
        `NOTE_ITEM_SEND_FAILED_${index + 1}: ${errText(error)}`
      )
    }
  }

  return sent
}

async function getNoteCommand(ctx) {
  const {
    client,
    msg,
    self,
    rawArgs,
    prefix,
    rich
  } = ctx

  const name = displayName(rawArgs)

  if (!validName(name)) {
    return richInfo(rich, {
      title: 'FORMAT GET NOTE',
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(prefix)}get nama</code>`],
        ['info', 'Alternatif', `<code>${esc(prefix)}getnote nama</code>`],
        ['database', 'Daftar', `<code>${esc(prefix)}listnote</code>`]
      ]
    })
  }

  const note = getNote(self.id, name)

  if (
    !note?.name ||
    !(
      note.archiveMessageIds.length ||
      note.sourceMessageIds.length ||
      note.messageIds.length
    )
  ) {
    return richInfo(rich, {
      title: 'NOTE TIDAK DITEMUKAN',
      icon: 'cancel',
      rows: [
        ['database', 'Nama', `<code>${esc(name)}</code>`],
        ['chart', 'Total Note', `<b>${listNotes(self.id).length}</b>`]
      ],
      quote: `Gunakan ${esc(prefix)}listnote untuk melihat nama note yang tersedia.`
    })
  }

  const messages = await fetchStoredMessages(client, note)

  if (!messages.length) {
    return richInfo(rich, {
      title: 'SOURCE NOTE TIDAK TERSEDIA',
      icon: 'cancel',
      rows: [
        ['database', 'Nama Note', `<code>${esc(note.name)}</code>`],
        ['folder', 'Tipe', `<b>${esc(kindLabel(note.kind))}</b>`],
        ['id', 'Source Chat', `<code>${note.sourceChatId || '-'}</code>`],
        ['database', 'Archive', note.archiveMessageIds.length
          ? `<b>${note.archiveMessageIds.length} item di Saved Messages</b>`
          : '<b>NOTE VERSI LAMA</b>']
      ],
      quote: 'Archive Saved Messages atau pesan sumber tidak tersedia. Untuk note versi lama, simpan ulang dengan addnote agar memakai archive baru.'
    })
  }

  let sent

  try {
    sent = await sendStoredNote(
      client,
      msg,
      messages
    )
  } catch (error) {
    return richInfo(rich, {
      title: 'GET NOTE GAGAL',
      icon: 'cancel',
      rows: [
        ['database', 'Nama Note', `<code>${esc(note.name)}</code>`],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ]
    })
  }

  // Tidak ada notif sukses setelah GET.
  // Isi note langsung dikirim lalu command selesai.
  return true
}

async function listNoteCommand(ctx) {
  const {
    self,
    args,
    prefix,
    rich
  } = ctx

  const notes = listNotes(self.id)
  const emoji = createPremiumEmojiDeck(rich)

  if (!notes.length) {
    return richInfo(rich, {
      title: 'DAFTAR NOTE',
      icon: 'database',
      rows: [
        ['chart', 'Total', '<b>0</b>'],
        ['code', 'Tambah', `<code>${esc(prefix)}addnote nama</code> sambil reply pesan`]
      ],
      quote: 'Belum ada note tersimpan untuk akun userbot ini.'
    })
  }

  const requested = Math.max(
    1,
    Number(args?.[0] || 1)
  )

  const totalPages = Math.max(
    1,
    Math.ceil(notes.length / PAGE_SIZE)
  )

  const page = Math.min(
    requested,
    totalPages
  )

  const start = (page - 1) * PAGE_SIZE
  const current = notes.slice(
    start,
    start + PAGE_SIZE
  )

  const rows = current.map((note, index) => `
<tr>
<th>${emoji()} ${start + index + 1}</th>
<td>
<b>${esc(note.name)}</b><br>
<code>${esc(kindLabel(note.kind))}</code> • <code>${note.itemCount} item</code>
${note.preview ? `<br><small>${esc(note.preview)}</small>` : ''}
</td>
</tr>`).join('')

  return rich.reply(`
<h2>${emoji()} DAFTAR NOTE ${emoji()}</h2>
<table bordered striped>
<tr><th>${emoji()} Userbot</th><td>${self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`}</td></tr>
<tr><th>${emoji()} Total Note</th><td><b>${notes.length}</b></td></tr>
<tr><th>${emoji()} Halaman</th><td><b>${page}/${totalPages}</b></td></tr>
</table>

<h3>${emoji()} NOTE TERSIMPAN</h3>
<table bordered striped>${rows}</table>

<p>${emoji()} Ambil note dengan <code>${esc(prefix)}get nama</code>. Hapus dengan <code>${esc(prefix)}delnote nama</code>.${totalPages > 1 ? ` Halaman lain: <code>${esc(prefix)}listnote ${page < totalPages ? page + 1 : 1}</code>.` : ''}</p>

<footer>${emoji()} NOTES PREMIUM • ${emoji()} ${notes.length} SAVED</footer>`, {
    title: 'Daftar Note',
    description: `${notes.length} note tersimpan`
  })
}

async function deleteNoteCommand(ctx) {
  const {
    client,
    self,
    rawArgs,
    prefix,
    rich
  } = ctx

  const name = displayName(rawArgs)

  if (!validName(name)) {
    return richInfo(rich, {
      title: 'FORMAT DELNOTE',
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(prefix)}delnote nama</code>`],
        ['database', 'Daftar', `<code>${esc(prefix)}listnote</code>`]
      ]
    })
  }

  const removed = deleteNote(self.id, name)

  if (!removed) {
    return richInfo(rich, {
      title: 'NOTE TIDAK DITEMUKAN',
      icon: 'cancel',
      rows: [
        ['database', 'Nama', `<code>${esc(name)}</code>`]
      ]
    })
  }

  const archiveDeleted =
    await deleteArchiveMessages(
      client,
      removed
    )

  return richInfo(rich, {
    title: 'NOTE BERHASIL DIHAPUS',
    icon: 'success',
    rows: [
      ['database', 'Nama Note', `<code>${esc(removed.name)}</code>`],
      ['folder', 'Tipe', `<b>${esc(kindLabel(removed.kind))}</b>`],
      ['database', 'Jumlah Item', `<b>${removed.itemCount}</b>`],
      ['check', 'Archive', removed.archiveMessageIds.length
        ? `<b>${archiveDeleted ? 'DIHAPUS DARI SAVED MESSAGES' : 'TIDAK TERHAPUS'}</b>`
        : '<b>NOTE VERSI LAMA</b>'],
      ['chart', 'Sisa Note', `<b>${listNotes(self.id).length}</b>`]
    ],
    quote: removed.archiveMessageIds.length
      ? 'Metadata note dan salinan archive Saved Messages dibersihkan.'
      : 'Metadata note dihapus. Pesan sumber Telegram asli tetap tidak ikut dihapus.'
  })
}

export default function register({ registry }) {
  registry.register('addnote', addNote, {
    description: 'Simpan reply semua tipe pesan, rich text, media, album/slide sebagai note archive.',
    usage: '{prefix}addnote nama sambil reply pesan apa pun',
    emoji: 'database'
  })

  registry.register(['get', 'getnote'], getNoteCommand, {
    description: 'Ambil note tersimpan berdasarkan nama.',
    usage: '{prefix}get nama',
    emoji: 'download'
  })

  registry.register(
    ['listnote', 'listnode', 'notes', 'notelist'],
    listNoteCommand,
    {
      description: 'Lihat daftar note tersimpan akun userbot.',
      usage: '{prefix}listnote [halaman]',
      emoji: 'folder'
    }
  )

  registry.register(['delnote', 'deletenote'], deleteNoteCommand, {
    description: 'Hapus note tersimpan berdasarkan nama.',
    usage: '{prefix}delnote nama',
    emoji: 'cancel'
  })
}
