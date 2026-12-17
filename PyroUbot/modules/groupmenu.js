import fs from 'node:fs'
import path from 'node:path'
import { html } from '@mtcute/node'

export const meta = {
  title: 'Group Menu',
  description: 'Administrasi group lengkap: promote/demote, kick/ban, mute, welcome, tagall, dan link 1x pakai.',
  usage: '{prefix}groupmenu',
  category: 'Group Admin',
  emoji: 'premium'
}

const DATA_FILE = path.resolve(
  process.cwd(),
  process.env.GROUPMENU_DATA_FILE || './data/groupmenu.json'
)
const BACKUP_FILE = `${DATA_FILE}.bak`
const TMP_FILE = `${DATA_FILE}.tmp`
const TAG_DELAY_MS = Math.max(
  1000,
  Number(process.env.GROUPMENU_TAG_DELAY_MS || 2000)
)
const TAG_BATCH_SIZE = Math.max(
  1,
  Math.min(5, Number(process.env.GROUPMENU_TAG_BATCH_SIZE || 5))
)

const RUNTIME_KEY = Symbol.for('raraa.groupmenu.runtime.v1')
const runtime = globalThis[RUNTIME_KEY] ||= {
  tagging: new Map(),
  data: null
}

const sleep = (ms) => new Promise((resolve) =>
  setTimeout(resolve, Math.max(0, Number(ms) || 0))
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
}

function defaultData() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    users: {}
  }
}

function normalizeWelcome(row = {}) {
  return {
    enabled: Boolean(row.enabled),
    text: String(row.text || ''),
    sourceChatId: Number(row.sourceChatId || 0),
    sourceMessageId: Number(row.sourceMessageId || 0),
    updatedAt: String(row.updatedAt || '')
  }
}

function normalizeData(raw = {}) {
  const users = {}
  for (const [userId, userRow] of Object.entries(raw?.users || {})) {
    const chats = {}
    for (const [chatId, chatRow] of Object.entries(userRow?.chats || {})) {
      chats[String(chatId)] = normalizeWelcome(chatRow)
    }
    users[String(userId)] = { chats }
  }
  return {
    version: 1,
    updatedAt: String(raw?.updatedAt || new Date().toISOString()),
    users
  }
}

function ensureDir() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
}

function readOne(file) {
  try {
    if (!fs.existsSync(file)) return null
    return normalizeData(JSON.parse(fs.readFileSync(file, 'utf8')))
  } catch {
    return null
  }
}

function atomicWrite(data) {
  ensureDir()
  const normalized = normalizeData({
    ...data,
    updatedAt: new Date().toISOString()
  })

  try {
    if (fs.existsSync(DATA_FILE)) fs.copyFileSync(DATA_FILE, BACKUP_FILE)
  } catch {}

  fs.writeFileSync(TMP_FILE, JSON.stringify(normalized, null, 2), {
    encoding: 'utf8',
    mode: 0o600
  })
  fs.renameSync(TMP_FILE, DATA_FILE)
  try { fs.chmodSync(DATA_FILE, 0o600) } catch {}
  return normalized
}

function data() {
  if (runtime.data) return runtime.data
  ensureDir()
  runtime.data = readOne(DATA_FILE) || readOne(BACKUP_FILE) || atomicWrite(defaultData())
  return runtime.data
}

function saveData() {
  runtime.data = atomicWrite(data())
  return runtime.data
}

function getWelcome(userId, chatId) {
  return normalizeWelcome(
    data().users?.[String(userId)]?.chats?.[String(chatId)] || {}
  )
}

function setWelcome(userId, chatId, patch = {}) {
  const db = data()
  const uid = String(userId)
  const cid = String(chatId)
  db.users[uid] ||= { chats: {} }
  db.users[uid].chats ||= {}
  db.users[uid].chats[cid] = normalizeWelcome({
    ...db.users[uid].chats[cid],
    ...patch,
    updatedAt: new Date().toISOString()
  })
  saveData()
  return db.users[uid].chats[cid]
}

function userName(user = {}) {
  return String(
    user.displayName ||
    [user.firstName, user.lastName].filter(Boolean).join(' ') ||
    user.username ||
    user.id ||
    'User'
  )
}

function userLabel(user = {}) {
  return user.username
    ? `<b>@${esc(user.username)}</b>`
    : `<a href="tg://user?id=${Number(user.id || 0)}"><b>${esc(userName(user))}</b></a>`
}

function mention(user = {}, label = '') {
  const id = Number(user?.id || 0)
  const username = String(user?.username || '').replace(/^@/, '').trim()
  const visible = String(label || '').trim() || (username ? `@${username}` : userName(user))
  return `<a href="tg://user?id=${id}">${esc(visible)}</a>`
}

function tagMentionEntity(user = {}) {
  const username = String(user?.username || '').replace(/^@/, '').trim()

  if (username) return `@${username}`

  try {
    if (typeof user?.mention === 'function') {
      return user.mention(null)
    }
  } catch {}

  return userName(user)
}

function dotMentionEntity(user = {}) {
  try {
    if (typeof user?.mention === 'function') {
      // Pakai text mention native mtcute. Label sengaja hanya titik supaya
      // username/nama tidak terlihat, tetapi Telegram tetap men-tag akun.
      return user.mention('.')
    }
  } catch {}

  // Fallback jarang dipakai kalau object member bukan User mtcute lengkap.
  const id = Number(user?.id || 0)
  return html(`<a href="tg://user?id=${id}">.</a>`)
}

function tagBatchPayload(text, chunk = [], includeText = false) {
  const prefix = includeText && String(text || '').trim()
    ? `${String(text).trim()}
`
    : ''

  const m = chunk.map((user) => dotMentionEntity(user))

  switch (m.length) {
    case 1: return html`${prefix}${m[0]}`
    case 2: return html`${prefix}${m[0]} ${m[1]}`
    case 3: return html`${prefix}${m[0]} ${m[1]} ${m[2]}`
    case 4: return html`${prefix}${m[0]} ${m[1]} ${m[2]} ${m[3]}`
    default: return html`${prefix}${m[0]} ${m[1]} ${m[2]} ${m[3]} ${m[4]}`
  }
}

async function richInfo(rich, {
  title,
  icon = 'premium',
  rows = [],
  quote = '',
  description = '',
  replyMarkup
}) {
  const body = rows.map(([rowIcon, label, value]) => `
<tr>
<th>${rich.emoji(rowIcon || 'dot')} ${esc(label)}</th>
<td>${value}</td>
</tr>`).join('')

  return rich.reply(`
<h2>${rich.emoji(icon)} ${esc(title)}</h2>
${body ? `<table bordered striped>${body}</table>` : ''}
${quote ? `<blockquote>${rich.emoji('sparkle')} ${quote}</blockquote>` : ''}`, {
    title,
    description: description || title,
    ...(replyMarkup ? { replyMarkup } : {})
  })
}

function isBasicGroup(chat = {}) {
  const type = String(chat?.chatType || '').toLowerCase()
  return type === 'group' || chat?.raw?._ === 'chat'
}

function isGroupChat(chat = {}) {
  const type = String(chat?.chatType || '').toLowerCase()
  return Boolean(
    chat?.isGroup === true ||
    ['group', 'supergroup', 'gigagroup'].includes(type) ||
    chat?.raw?._ === 'chat' ||
    chat?.raw?._ === 'channel' && chat?.raw?.megagroup === true
  )
}

/** Cukup di dalam group — userbot TIDAK perlu admin (mention tagall hanya mengirim pesan biasa). */
async function requireGroupChat(ctx) {
  const { client, msg } = ctx
  let chat = null
  try {
    chat = await client.getChat(msg.chat.id)
  } catch {
    chat = msg.chat
  }
  if (!isGroupChat(chat) && !isGroupChat(msg.chat)) {
    throw new Error('FITUR_INI_HANYA_UNTUK_GROUP')
  }
  return chat
}

async function requireGroupAdmin(ctx) {
  const { client, msg } = ctx
  let chat = null
  try {
    chat = await client.getChat(msg.chat.id)
  } catch {
    chat = msg.chat
  }

  if (!isGroupChat(chat)) {
    throw new Error('FITUR_INI_HANYA_UNTUK_GROUP')
  }

  const ownAdmin = Boolean(
    chat?.isAdmin === true ||
    chat?.adminRights ||
    chat?.raw?.creator === true ||
    chat?.raw?.adminRights
  )

  if (!ownAdmin) {
    throw new Error('USERBOT_HARUS_JADI_ADMIN_GROUP')
  }

  return chat
}

async function replyTarget(client, msg) {
  try {
    const replied = await client.getReplyTo(msg)
    if (!replied) return null
    try {
      const sender = await replied.getCompleteSender()
      if (sender?.id) return sender
    } catch {}
    return replied.sender?.id ? replied.sender : null
  } catch {
    return null
  }
}

function splitFirst(raw = '') {
  const text = String(raw || '').trim()
  if (!text) return { first: '', rest: '' }
  const match = text.match(/^(\S+)(?:\s+([\s\S]*))?$/)
  return {
    first: String(match?.[1] || ''),
    rest: String(match?.[2] || '').trim()
  }
}

async function resolveUser(client, token) {
  const raw = String(token || '').trim()
  if (!raw) throw new Error('TARGET_USER_BELUM_DIISI')
  const value = /^-?\d+$/.test(raw)
    ? Number(raw)
    : raw.replace(/^@/, '')

  try {
    return await client.getUser(value)
  } catch {
    if (typeof value === 'string') return client.getUser(`@${value}`)
    throw new Error('USER_NOT_FOUND')
  }
}

async function parseTarget(ctx, {
  allowEmpty = false
} = {}) {
  const { client, msg, rawArgs } = ctx
  const replied = await replyTarget(client, msg)
  if (replied?.id) {
    return {
      target: replied,
      rest: String(rawArgs || '').trim(),
      via: 'REPLY'
    }
  }

  const { first, rest } = splitFirst(rawArgs)
  if (!first) {
    if (allowEmpty) return { target: null, rest: '', via: 'NONE' }
    throw new Error('REPLY_USER_ATAU_MASUKKAN_USERNAME_ID')
  }

  return {
    target: await resolveUser(client, first),
    rest,
    via: 'ARGUMENT'
  }
}

async function targetMember(client, chatId, userId) {
  try {
    return await client.getChatMember(chatId, userId)
  } catch {
    return null
  }
}

function assertTargetAllowed(target, self, member, {
  allowSelf = false,
  allowCreator = false
} = {}) {
  if (!target?.id) throw new Error('TARGET_USER_TIDAK_VALID')
  if (!allowSelf && Number(target.id) === Number(self?.id || 0)) {
    throw new Error('TIDAK_BISA_MENARGET_AKUN_USERBOT_SENDIRI')
  }
  if (!allowCreator && String(member?.status || '').toLowerCase() === 'creator') {
    throw new Error('OWNER_GROUP_TIDAK_BISA_DITINDAK')
  }
}

function adminRights() {
  return {
    changeInfo: true,
    deleteMessages: true,
    banUsers: true,
    inviteUsers: true,
    pinMessages: true,
    manageCall: true,
    manageTopics: true,
    other: true,
    addAdmins: false,
    anonymous: false
  }
}

function emptyAdminRights() {
  return {
    changeInfo: false,
    deleteMessages: false,
    banUsers: false,
    inviteUsers: false,
    pinMessages: false,
    manageCall: false,
    manageTopics: false,
    other: false,
    addAdmins: false,
    anonymous: false
  }
}

function cleanRank(value = '') {
  const text = String(value || '').trim() || 'Admin'
  return text.slice(0, 16)
}

async function editLegacyAdmin(client, chatId, target, isAdmin) {
  const inputUser = await client.resolveUser(target.id)
  await client.call({
    _: 'messages.editChatAdmin',
    chatId: Math.abs(Number(chatId)),
    userId: inputUser,
    isAdmin: Boolean(isAdmin)
  })
}

async function promote(ctx) {
  const { client, msg, self, rich } = ctx
  const chat = await requireGroupAdmin(ctx)
  const { target, rest } = await parseTarget(ctx)
  const member = await targetMember(client, msg.chat.id, target.id)
  assertTargetAllowed(target, self, member)
  const rank = cleanRank(rest)

  if (isBasicGroup(chat)) {
    await editLegacyAdmin(client, msg.chat.id, target, true)
  } else {
    await client.editAdminRights({
      chatId: msg.chat.id,
      userId: target.id,
      rights: adminRights(),
      rank
    })
  }

  return richInfo(rich, {
    title: 'PROMOTE BERHASIL',
    icon: 'success',
    rows: [
      ['user', 'User', userLabel(target)],
      ['star', 'Title Admin', `<b>${esc(rank)}</b>`],
      ['status', 'Status', '<b>ADMIN AKTIF</b>']
    ],
    quote: isBasicGroup(chat)
      ? 'Basic group berhasil dipromote. Custom title mengikuti dukungan Telegram pada tipe group tersebut.'
      : 'User berhasil dipromote dengan hak admin group standar.'
  })
}

async function demote(ctx) {
  const { client, msg, self, rich } = ctx
  const chat = await requireGroupAdmin(ctx)
  const { target } = await parseTarget(ctx)
  const member = await targetMember(client, msg.chat.id, target.id)
  assertTargetAllowed(target, self, member)

  if (isBasicGroup(chat)) {
    await editLegacyAdmin(client, msg.chat.id, target, false)
  } else {
    await client.editAdminRights({
      chatId: msg.chat.id,
      userId: target.id,
      rights: emptyAdminRights(),
      rank: ''
    })
  }

  return richInfo(rich, {
    title: 'DEMOTE BERHASIL',
    icon: 'check',
    rows: [
      ['user', 'User', userLabel(target)],
      ['status', 'Status', '<b>MEMBER BIASA</b>']
    ],
    quote: 'Hak admin user berhasil dilepas.'
  })
}

async function kick(ctx) {
  const { client, msg, self, rich } = ctx
  await requireGroupAdmin(ctx)
  const { target } = await parseTarget(ctx)
  const member = await targetMember(client, msg.chat.id, target.id)
  assertTargetAllowed(target, self, member)

  await client.kickChatMember({
    chatId: msg.chat.id,
    userId: target.id
  })

  return richInfo(rich, {
    title: 'KICK BERHASIL',
    icon: 'success',
    rows: [
      ['user', 'User', userLabel(target)],
      ['status', 'Action', '<b>KICK</b>']
    ],
    quote: 'User dikeluarkan dari group dan masih bisa masuk kembali jika memiliki link/diundang.'
  })
}

async function ban(ctx) {
  const { client, msg, self, rich } = ctx
  await requireGroupAdmin(ctx)
  const { target } = await parseTarget(ctx)
  const member = await targetMember(client, msg.chat.id, target.id)
  assertTargetAllowed(target, self, member)

  await client.banChatMember({
    chatId: msg.chat.id,
    participantId: target.id
  })

  return richInfo(rich, {
    title: 'BAN BERHASIL',
    icon: 'cancel',
    rows: [
      ['user', 'User', userLabel(target)],
      ['lock', 'Status', '<b>BANNED</b>']
    ],
    quote: 'User diblokir dari group sampai di-unban.'
  })
}

async function unban(ctx) {
  const { client, msg, rich } = ctx
  await requireGroupAdmin(ctx)
  const { target } = await parseTarget(ctx)

  await client.unbanChatMember({
    chatId: msg.chat.id,
    participantId: target.id
  })

  return richInfo(rich, {
    title: 'UNBAN BERHASIL',
    icon: 'success',
    rows: [
      ['user', 'User', userLabel(target)],
      ['check', 'Status', '<b>UNBANNED</b>']
    ],
    quote: 'Blokir group untuk user sudah dilepas.'
  })
}

function parseDuration(raw = '') {
  const text = String(raw || '').trim().toLowerCase()
  if (!text) {
    return { permanent: true, until: 0, label: 'PERMANEN' }
  }

  const m = text.match(/^(\d+)\s*(m|min|menit|minute|minutes|h|jam|hour|hours|d|hari|day|days|w|minggu|week|weeks|mo|mon|bulan|bln|month|months|y|yr|tahun|th|year|years)$/i)
  if (!m) {
    throw new Error('DURASI_INVALID_CONTOH_1m_1d_1bulan_1tahun')
  }

  const n = Math.max(1, Number(m[1] || 1))
  const unit = m[2].toLowerCase()
  let ms = 0
  let unitLabel = unit

  if (['m', 'min', 'menit', 'minute', 'minutes'].includes(unit)) {
    ms = n * 60 * 1000
    unitLabel = `${n} menit`
  } else if (['h', 'jam', 'hour', 'hours'].includes(unit)) {
    ms = n * 60 * 60 * 1000
    unitLabel = `${n} jam`
  } else if (['d', 'hari', 'day', 'days'].includes(unit)) {
    ms = n * 24 * 60 * 60 * 1000
    unitLabel = `${n} hari`
  } else if (['w', 'minggu', 'week', 'weeks'].includes(unit)) {
    ms = n * 7 * 24 * 60 * 60 * 1000
    unitLabel = `${n} minggu`
  } else if (['mo', 'mon', 'bulan', 'bln', 'month', 'months'].includes(unit)) {
    ms = n * 30 * 24 * 60 * 60 * 1000
    unitLabel = `${n} bulan`
  } else {
    ms = n * 365 * 24 * 60 * 60 * 1000
    unitLabel = `${n} tahun`
  }

  // Telegram menganggap restriction > ~366 hari sebagai permanent.
  if (ms > 366 * 24 * 60 * 60 * 1000) {
    return {
      permanent: true,
      until: 0,
      label: `PERMANEN (${unitLabel} melebihi batas timer Telegram)`
    }
  }

  return {
    permanent: false,
    until: Date.now() + ms,
    label: unitLabel
  }
}

async function mute(ctx) {
  const { client, msg, self, rich } = ctx
  await requireGroupAdmin(ctx)
  const { target, rest } = await parseTarget(ctx)
  const member = await targetMember(client, msg.chat.id, target.id)
  assertTargetAllowed(target, self, member)
  const duration = parseDuration(rest)

  await client.restrictChatMember({
    chatId: msg.chat.id,
    userId: target.id,
    restrictions: {
      sendMessages: true
    },
    ...(duration.permanent ? {} : { until: duration.until })
  })

  return richInfo(rich, {
    title: 'MUTE BERHASIL',
    icon: 'lock',
    rows: [
      ['user', 'User', userLabel(target)],
      ['time', 'Durasi', `<b>${esc(duration.label)}</b>`],
      ['status', 'Status', '<b>MUTED</b>']
    ],
    quote: duration.permanent
      ? 'User dimute permanen sampai command unmute dijalankan.'
      : 'Mute akan dilepas otomatis oleh Telegram setelah durasi berakhir.'
  })
}

async function unmute(ctx) {
  const { client, msg, rich } = ctx
  await requireGroupAdmin(ctx)
  const { target } = await parseTarget(ctx)

  await client.unrestrictChatMember({
    chatId: msg.chat.id,
    participantId: target.id
  })

  return richInfo(rich, {
    title: 'UNMUTE BERHASIL',
    icon: 'success',
    rows: [
      ['user', 'User', userLabel(target)],
      ['check', 'Status', '<b>BISA KIRIM PESAN LAGI</b>']
    ],
    quote: 'Pembatasan kirim pesan user sudah dilepas.'
  })
}

async function setWelcomeCommand(ctx) {
  const { client, msg, self, rawArgs, rich } = ctx
  await requireGroupAdmin(ctx)
  const replied = await client.getReplyTo(msg).catch(() => null)
  const custom = String(rawArgs || '').trim()

  if (!custom && !replied) {
    return richInfo(rich, {
      title: 'FORMAT SETWELCOME',
      icon: 'warning',
      rows: [
        ['code', 'Text', `<code>${esc(ctx.prefix)}setwelcome Selamat datang {mention} di {group}</code>`],
        ['image', 'Media', `<code>Reply foto/video/text → ${esc(ctx.prefix)}setwelcome</code>`],
        ['tag', 'Placeholder', '<code>{mention} {name} {username} {id} {group}</code>']
      ],
      quote: 'Cukup set text biasa. Saat member baru masuk, sistem otomatis menyapa/tag @username-nya; kalau tidak punya username, dipakai mention tg://user. Reply media juga didukung.'
    })
  }

  let template = custom
  let sourceChatId = 0
  let sourceMessageId = 0

  if (replied) {
    const sourceText = String(replied.text || replied.caption || replied.message || '').trim()
    if (!template && !replied.media && sourceText) template = sourceText
    if (replied.media) {
      sourceChatId = Number(msg.chat.id)
      sourceMessageId = Number(replied.id || 0)
    }
  }

  if (!template) template = 'Selamat datang {mention} di {group}!'

  const row = setWelcome(self.id, msg.chat.id, {
    text: template,
    sourceChatId,
    sourceMessageId
  })

  return richInfo(rich, {
    title: 'WELCOME TERSIMPAN',
    icon: 'success',
    rows: [
      ['code', 'Template', `<blockquote>${esc(row.text)}</blockquote>`],
      ['image', 'Media', `<b>${row.sourceMessageId ? 'TERSIMPAN DARI REPLY' : 'TIDAK ADA'}</b>`],
      ['status', 'Welcome', `<b>${row.enabled ? 'ON' : 'OFF'}</b>`]
    ],
    quote: 'Gunakan welcome on untuk mengaktifkan. Sapaan member baru otomatis ditambahkan walau text yang diset tidak memakai placeholder.'
  })
}

async function welcomeToggle(ctx) {
  const { msg, self, rawArgs, rich } = ctx
  await requireGroupAdmin(ctx)
  const action = String(rawArgs || '').trim().toLowerCase()
  if (!['on', 'off'].includes(action)) {
    const row = getWelcome(self.id, msg.chat.id)
    return richInfo(rich, {
      title: 'WELCOME STATUS',
      icon: 'status',
      rows: [
        ['status', 'Status', `<b>${row.enabled ? 'ON' : 'OFF'}</b>`],
        ['code', 'Command', `<code>${esc(ctx.prefix)}welcome on</code> / <code>${esc(ctx.prefix)}welcome off</code>`],
        ['image', 'Media', `<b>${row.sourceMessageId ? 'AKTIF' : 'TIDAK ADA'}</b>`]
      ]
    })
  }

  const row = setWelcome(self.id, msg.chat.id, {
    enabled: action === 'on'
  })

  return richInfo(rich, {
    title: `WELCOME ${action.toUpperCase()}`,
    icon: action === 'on' ? 'success' : 'cancel',
    rows: [
      ['status', 'Status', `<b>${row.enabled ? 'ON' : 'OFF'}</b>`],
      ['group', 'Group', `<b>${esc(msg.chat.title || msg.chat.id)}</b>`]
    ],
    quote: row.enabled
      ? 'Member baru akan mendapat welcome otomatis.'
      : 'Auto welcome untuk group ini sudah dimatikan.'
  })
}

function templateWelcome(template, user, chat) {
  const username = user.username ? `@${String(user.username).replace(/^@/, '')}` : ''
  let source = String(template || '').trim()

  // User cukup set text biasa. Kalau tidak memasukkan placeholder user,
  // sistem otomatis menambahkan sapaan/tag member baru di bagian depan.
  if (!source) {
    source = 'Selamat datang {mention} di {group}!'
  } else if (!/\{(?:mention|name|username|id)\}/i.test(source)) {
    source = `Halo {mention} 👋\n${source}`
  }

  return source
    .replaceAll('{mention}', mention(user))
    .replaceAll('{name}', esc(userName(user)))
    .replaceAll('{username}', username ? mention(user, username) : mention(user))
    .replaceAll('{id}', String(Number(user.id || 0)))
    .replaceAll('{group}', esc(chat?.title || 'group'))
}

function joinedIds(msg) {
  const action = msg?.action || {}
  const raw = msg?.raw?.action || msg?.raw?.message?.action || {}
  const ids = []

  const collect = (value) => {
    if (Array.isArray(value)) {
      for (const item of value) collect(item)
      return
    }
    const id = Number(value?.id || value || 0)
    if (id) ids.push(id)
  }

  collect(action.users)
  collect(action.userIds)
  collect(action.userId)
  collect(action.members)
  collect(raw.users)
  collect(raw.userIds)
  collect(raw.userId)

  const type = String(action.type || action._ || raw._ || '').toLowerCase()
  const joinedBySelfAction =
    type.includes('joinedbylink') ||
    type.includes('joined_by_link') ||
    type.includes('joinedbyrequest') ||
    type.includes('joined_by_request')

  if (joinedBySelfAction) collect(msg?.sender?.id)

  const isJoinAction =
    ids.length > 0 ||
    type.includes('chatadduser') ||
    type.includes('chat_add_user') ||
    type.includes('userjoined') ||
    type.includes('user_joined') ||
    joinedBySelfAction

  return isJoinAction ? [...new Set(ids)] : []
}

async function copyWelcomeSource(client, chatId, row) {
  if (!row.sourceMessageId || !row.sourceChatId) return false
  try {
    const found = await client.getMessages(row.sourceChatId, row.sourceMessageId)
    const source = Array.isArray(found) ? found[0] : found
    if (!source) return false
    await client.sendCopy({
      message: source,
      toChatId: chatId
    })
    return true
  } catch {
    return false
  }
}

async function incomingWelcome({
  client,
  msg,
  self,
  manager,
  rich
}) {
  if (!isGroupChat(msg.chat)) return
  const row = getWelcome(self.id, msg.chat.id)
  if (!row.enabled) return

  const ids = joinedIds(msg)
  if (!ids.length) return

  for (const id of ids.slice(0, 20)) {
    if (Number(id) === Number(self.id)) continue
    let user = null
    try { user = await client.getUser(id) } catch {}
    if (!user?.id || user?.isBot) continue

    const copied = await copyWelcomeSource(client, msg.chat.id, row)
    const rendered = templateWelcome(row.text, user, msg.chat)

    await manager.sendInlineRich(client, msg, self.id, `
<h2>${rich.emoji('premium')} SELAMAT DATANG</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Member</th><td>${userLabel(user)}</td></tr>
<tr><th>${rich.emoji('id')} ID</th><td><code>${Number(user.id)}</code></td></tr>
<tr><th>${rich.emoji('group')} Group</th><td><b>${esc(msg.chat.title || 'Group')}</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} ${rendered}</blockquote>`, {
      title: 'Welcome Member',
      description: userName(user),
      replyToMessageId: Number(msg.id || 0)
    }).catch(() => {})

    // Hindari flood kalau Telegram menggabungkan beberapa join dalam satu service msg.
    if (ids.length > 1 || copied) await sleep(350)
  }
}

function memberUser(row) {
  return row?.user || row?.peer || row?.member || row?.participant || row
}

function usableMember(row, selfId) {
  const user = memberUser(row)
  const status = String(row?.status || '').toLowerCase()
  return Boolean(
    user?.id &&
    !user?.isBot &&
    !user?.bot &&
    Number(user.id) !== Number(selfId) &&
    !['banned', 'left'].includes(status)
  )
}

const MEMBER_SEARCH_QUERIES = [...'abcdefghijklmnopqrstuvwxyz0123456789']

async function collectMembers(client, chatId, selfId) {
  const map = new Map()

  const add = (row) => {
    if (!usableMember(row, selfId)) return
    const user = memberUser(row)
    map.set(String(user.id), user)
  }

  // Admin dipanggil terpisah supaya pasti ikut selama API mengembalikannya.
  try {
    const admins = await client.getChatMembers(chatId, {
      type: 'admins',
      limit: 200
    })
    for (const row of Array.from(admins || [])) add(row)
  } catch {}

  if (typeof client.iterChatMembers === 'function') {
    try {
      for await (const row of client.iterChatMembers(chatId, {
        type: 'all',
        limit: 10000
      })) {
        add(row)
      }
    } catch {}
  }

  if (!map.size) {
    for (const type of ['recent', 'all']) {
      try {
        const rows = await client.getChatMembers(chatId, {
          type,
          limit: 200
        })
        for (const row of Array.from(rows || [])) add(row)
        if (map.size) break
      } catch {}
    }
  }

  // ── Userbot BUKAN admin: Telegram hanya memberi ±200 member per daftar. ──
  // Trik yang sama dengan Celine Veyra V260: cari per huruf/angka (a-z, 0-9) lalu gabungkan.
  // Tiap pencarian boleh mengembalikan ±200 member sendiri, jadi total jauh lebih banyak.
  if (map.size >= 150) {
    for (const q of MEMBER_SEARCH_QUERIES) {
      if (map.size >= 20000) break
      try {
        const rows = await client.getChatMembers(chatId, { query: q, type: 'all', limit: 200 })
        for (const row of Array.from(rows || [])) add(row)
      } catch {}
      await sleep(250)
    }
  }

  // ── Member disembunyikan / daftar tidak bisa dibaca: ambil dari yang pernah chat ──
  if (map.size < 5 && typeof client.iterHistory === 'function') {
    try {
      let seen = 0
      for await (const m of client.iterHistory(chatId, { limit: 1500 })) {
        seen++
        const sender = m?.sender
        if (sender && sender.type === 'user') add(sender)
        if (seen >= 1500) break
      }
    } catch {}
  }

  return [...map.values()]
}

async function runTagallJob({
  client,
  msg,
  self,
  key,
  state,
  replied,
  customText
}) {
  try {
    const members = await collectMembers(client, msg.chat.id, self.id)
    if (!members.length) {
      // Pesan pendek biasa (bukan via bot) supaya tetap terkirim di group yang melarang inline.
      await client.sendText(
        msg.chat.id,
        'ℹ️ Tagall dibatalkan: Telegram tidak mengizinkan daftar member dibaca di group ini (member disembunyikan dan userbot bukan admin).'
      ).catch(() => {})
      throw new Error('MEMBER_TIDAK_DAPAT_DIBACA_TELEGRAM')
    }

    // Kalau command .tagall dipakai sambil reply text/media/sticker/file/apapun,
    // SEMUA batch tag akan menjadi reply ke pesan sumber yang sama. Tidak ada
    // copy source, tidak ada text tambahan — hanya titik mention.
    const sourceReplyId = Number(replied?.id || 0)
    const hasReply = Boolean(sourceReplyId)
    const batchText = hasReply ? '' : customText

    for (let i = 0; i < members.length; i += TAG_BATCH_SIZE) {
      if (state.cancelled) break

      const chunk = members.slice(i, i + TAG_BATCH_SIZE)
      const payload = tagBatchPayload(batchText, chunk, !hasReply)

      let delivered = false
      for (let attempt = 0; attempt < 2 && !delivered; attempt++) {
        try {
          await client.sendText(msg.chat.id, payload, {
            ...(hasReply ? { replyTo: sourceReplyId } : {})
          })
          delivered = true
        } catch (sendError) {
          const why = errText(sendError)
          // Tidak punya izin kirim di group ini → hentikan, tidak ada gunanya lanjut.
          if (/CHAT_WRITE_FORBIDDEN|USER_BANNED_IN_CHANNEL|CHAT_RESTRICTED|CHANNEL_PRIVATE/i.test(why)) throw sendError
          const wait = Number((why.match(/(?:FLOOD_WAIT|FLOOD_PREMIUM_WAIT|WAIT)[_\s:]?(\d+)/i) || [])[1] || 0)
          if (wait > 0 && wait <= 90 && attempt === 0) { await sleep((wait + 1) * 1000); continue }
          // Batch ini gagal (mis. satu member tidak bisa di-mention) → lewati, lanjutkan batch berikutnya.
          console.warn(`[GROUPMENU TAGALL] batch ${Math.floor(i / TAG_BATCH_SIZE) + 1} dilewati: ${why}`)
          break
        }
      }

      if (delivered) {
        state.sent++
        state.tagged += chunk.length
      }

      if (i + TAG_BATCH_SIZE < members.length && !state.cancelled) {
        await sleep(TAG_DELAY_MS)
      }
    }
  } catch (error) {
    // Jangan spam group dengan error/notif selesai. Cukup log di console.
    console.error(
      `[GROUPMENU TAGALL] user=${self.id} chat=${msg.chat.id}:`,
      errText(error)
    )
  } finally {
    // Hanya hapus state milik job ini. Tagall group lain tetap berjalan.
    if (runtime.tagging.get(key) === state) {
      runtime.tagging.delete(key)
    }
  }
}

async function tagall(ctx) {
  const { client, msg, self, rawArgs, rich } = ctx
  // Tagall = kirim mention biasa → boleh dijalankan userbot yang BUKAN admin (seperti Celine Veyra V260).
  await requireGroupChat(ctx)

  // Kunci per USERBOT + GROUP, bukan global. Jadi userbot yang sama bisa
  // menjalankan tagall bersamaan di beberapa group berbeda.
  const key = `${Number(self.id)}:${Number(msg.chat.id)}`

  if (runtime.tagging.has(key)) {
    return richInfo(rich, {
      title: 'TAGALL SEDANG BERJALAN',
      icon: 'warning',
      rows: [['code', 'Stop', `<code>${esc(ctx.prefix)}stoptag</code>`]],
      quote: 'Tagall hanya dibatasi satu proses untuk group ini. Group lain tetap bisa menjalankan tagall bersamaan.'
    })
  }

  const replied = await client.getReplyTo(msg).catch(() => null)
  const customText = String(rawArgs || '').trim() || 'Pemberitahuan untuk semua member!'
  const state = {
    cancelled: false,
    sent: 0,
    tagged: 0,
    chatId: Number(msg.chat.id),
    replyTo: Number(replied?.id || 0),
    startedAt: Date.now()
  }

  runtime.tagging.set(key, state)

  // Rapikan chat: command .tagall dihapus. Pesan sumber yang direply tetap ada
  // dan menjadi anchor reply untuk SEMUA batch sampai tagall selesai.
  try {
    await client.deleteMessagesById?.(msg.chat.id, [Number(msg.id)], { revoke: true })
  } catch {
    try {
      await client.deleteMessages?.(msg.chat.id, [Number(msg.id)], { revoke: true })
    } catch {}
  }

  // Jalankan background supaya dispatcher tetap responsif dan tagall di group
  // lain bisa dimulai tanpa menunggu proses group ini selesai.
  void runTagallJob({
    client,
    msg,
    self,
    key,
    state,
    replied,
    customText
  })

  return true
}

async function stopTag(ctx) {
  const { msg, self, rich } = ctx
  await requireGroupChat(ctx)
  const key = `${self.id}:${msg.chat.id}`
  const state = runtime.tagging.get(key)
  if (!state) {
    return richInfo(rich, {
      title: 'TAGALL TIDAK AKTIF',
      icon: 'info',
      quote: 'Tidak ada proses tagall yang sedang berjalan di group ini.'
    })
  }
  state.cancelled = true
  return richInfo(rich, {
    title: 'STOP TAGALL',
    icon: 'cancel',
    rows: [['status', 'Status', '<b>STOP REQUESTED</b>']],
    quote: 'Proses akan berhenti sebelum batch berikutnya dikirim.'
  })
}

async function listAdmins(ctx) {
  const { client, msg, rich } = ctx
  await requireGroupAdmin(ctx)

  let rows = []
  try {
    const admins = await client.getChatMembers(msg.chat.id, {
      type: 'admins',
      limit: 200
    })
    rows = Array.from(admins || [])
  } catch (error) {
    throw new Error(`GAGAL_MEMBACA_ADMIN_${errText(error)}`)
  }

  const admins = rows
    .map((row) => ({ row, user: memberUser(row) }))
    .filter(({ user }) => user?.id)

  if (!admins.length) {
    return richInfo(rich, {
      title: 'LIST ADMIN GROUP',
      icon: 'info',
      rows: [['group', 'Group', `<b>${esc(msg.chat.title || msg.chat.id)}</b>`]],
      quote: 'Telegram tidak mengembalikan daftar admin untuk chat ini.'
    })
  }

  const pageSize = 12
  const totalPages = Math.ceil(admins.length / pageSize)

  for (let page = 0; page < totalPages; page++) {
    const chunk = admins.slice(page * pageSize, (page + 1) * pageSize)
    const body = chunk.map(({ row, user }, index) => {
      const username = String(user.username || '').replace(/^@/, '').trim()
      const role = String(row?.status || row?.role || '').toLowerCase()
      const title = String(row?.rank || row?.title || row?.customTitle || '').trim()
      const roleText = title || (role.includes('creator') || role.includes('owner') ? 'OWNER' : 'ADMIN')
      return `
<tr>
<th>${rich.emoji(user.isBot || user.bot ? 'module' : 'user')} ${page * pageSize + index + 1}</th>
<td><b>${esc(userName(user))}</b><br>${rich.emoji('tag')} ${username ? `<code>@${esc(username)}</code>` : '<i>Tidak ada username</i>'}<br>${rich.emoji('id')} <code>${Number(user.id)}</code><br>${rich.emoji('star')} <b>${esc(roleText)}</b></td>
</tr>`
    }).join('')

    await rich.reply(`
<h2>${rich.emoji('premium')} LIST ADMIN GROUP</h2>
<table bordered striped>
<tr><th>${rich.emoji('group')} Group</th><td><b>${esc(msg.chat.title || msg.chat.id)}</b></td></tr>
<tr><th>${rich.emoji('database')} Total Admin</th><td><b>${admins.length}</b></td></tr>
<tr><th>${rich.emoji('module')} Halaman</th><td><b>${page + 1}/${totalPages}</b></td></tr>
</table>

<table bordered striped>${body}</table>
<blockquote>${rich.emoji('sparkle')} Username dan ID admin ditampilkan sesuai data Telegram yang dapat dibaca userbot.</blockquote>`, {
      title: `List Admin ${page + 1}/${totalPages}`,
      description: `${admins.length} admin • ${msg.chat.title || msg.chat.id}`
    })

    if (page + 1 < totalPages) await sleep(350)
  }

  return true
}

function inviteLinkOf(value) {
  return String(
    value?.link ||
    value?.inviteLink ||
    value?.raw?.link ||
    ''
  ).trim()
}

async function getlink(ctx) {
  const { client, msg, rich, rawArgs } = ctx
  await requireGroupAdmin(ctx)

  const rawTarget = String(rawArgs || '').trim()
  const target = rawTarget
    ? await resolveUser(client, splitFirst(rawTarget).first)
    : null

  if (rawTarget && !target) {
    throw new Error('TARGET_USER_TIDAK_DITEMUKAN')
  }

  const invite = await client.createInviteLink(msg.chat.id, {
    usageLimit: 1,
    withApproval: false
  })
  const link = inviteLinkOf(invite)
  if (!/^https?:\/\/t\.me\//i.test(link)) {
    throw new Error('GAGAL_MENDAPATKAN_INVITE_LINK')
  }

  if (!target) {
    const replyMarkup = {
      inline_keyboard: [[
        rich.button('BUKA LINK 1X', {
          url: link,
          style: 'success',
          emoji: 'link'
        })
      ]]
    }

    return richInfo(rich, {
      title: 'LINK JOIN 1X PAKAI',
      icon: 'link',
      rows: [
        ['group', 'Group', `<b>${esc(msg.chat.title || msg.chat.id)}</b>`],
        ['database', 'Usage Limit', '<b>1 JOIN</b>'],
        ['link', 'Link', `<a href="${esc(link)}">${esc(link)}</a>`]
      ],
      quote: 'Link ini hanya dapat dipakai untuk 1 kali join. Setelah dipakai, Telegram otomatis menolak pemakaian berikutnya.',
      replyMarkup
    })
  }

  const targetPeer = target?.inputPeer || target
  const groupTitle = String(msg.chat.title || 'Group')
  const dm = html`🔗 <b>LINK JOIN 1X PAKAI</b>

👥 <b>Group:</b> ${groupTitle}
🎯 <b>Untuk:</b> ${tagMentionEntity(target)}
📦 <b>Limit:</b> 1 kali join

${link}

⚠️ Link akan habis setelah 1 akun berhasil masuk.`

  try {
    await client.sendText(targetPeer, dm, {
      disableWebPreview: true
    })
  } catch (error) {
    try {
      if (typeof client.revokeInviteLink === 'function') {
        await client.revokeInviteLink(msg.chat.id, link)
      }
    } catch {}
    throw new Error(`GAGAL_KIRIM_PRIVATE_${errText(error)}`)
  }

  return richInfo(rich, {
    title: 'LINK DIKIRIM PRIVATE',
    icon: 'success',
    rows: [
      ['user', 'Target', userLabel(target)],
      ['group', 'Group', `<b>${esc(groupTitle)}</b>`],
      ['database', 'Usage Limit', '<b>1 JOIN</b>'],
      ['check', 'Pengiriman', '<b>PRIVATE CHAT BERHASIL</b>']
    ],
    quote: 'Invite link tidak ditampilkan di group. Link 1x sudah dikirim langsung ke private chat target.'
  })
}

async function groupMenu(ctx) {
  const { rich, prefix } = ctx
  await requireGroupAdmin(ctx)
  return rich.reply(`
<h2>${rich.emoji('premium')} GROUP ADMIN MENU</h2>
<table bordered striped>
<tr><th>${rich.emoji('star')} Promote</th><td><code>${esc(prefix)}promote @user [title]</code> / reply user</td></tr>
<tr><th>${rich.emoji('user')} Demote</th><td><code>${esc(prefix)}demote @user</code></td></tr>
<tr><th>${rich.emoji('cancel')} Kick</th><td><code>${esc(prefix)}kick @user</code></td></tr>
<tr><th>${rich.emoji('lock')} Ban</th><td><code>${esc(prefix)}ban @user</code></td></tr>
<tr><th>${rich.emoji('check')} Unban</th><td><code>${esc(prefix)}unban @user</code></td></tr>
<tr><th>${rich.emoji('time')} Mute</th><td><code>${esc(prefix)}mute @user 1m</code> • tanpa durasi = permanen</td></tr>
<tr><th>${rich.emoji('success')} Unmute</th><td><code>${esc(prefix)}unmute @user</code></td></tr>
<tr><th>${rich.emoji('image')} Set Welcome</th><td><code>${esc(prefix)}setwelcome text</code> / reply media • tag member otomatis</td></tr>
<tr><th>${rich.emoji('status')} Welcome</th><td><code>${esc(prefix)}welcome on/off</code></td></tr>
<tr><th>${rich.emoji('group')} Tagall</th><td><code>${esc(prefix)}tagall [text]</code> / reply text-media • @username / tg mention</td></tr>
<tr><th>${rich.emoji('cancel')} Stop Tag</th><td><code>${esc(prefix)}stoptag</code></td></tr>
<tr><th>${rich.emoji('star')} List Admin</th><td><code>${esc(prefix)}listadmin</code> • username + ID + role</td></tr>
<tr><th>${rich.emoji('link')} Get Link</th><td><code>${esc(prefix)}getlink</code> = group • <code>${esc(prefix)}getlink @user|ID</code> = private</td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Semua fitur administrasi membutuhkan akun userbot menjadi admin group dan memiliki permission Telegram yang sesuai.</blockquote>`, {
    title: 'Group Admin Menu',
    description: 'Promote • Moderation • Welcome • Tagall • Invite'
  })
}

function wrap(handler) {
  return async (ctx) => {
    try {
      return await handler(ctx)
    } catch (error) {
      return richInfo(ctx.rich, {
        title: 'GROUP MENU ERROR',
        icon: 'cancel',
        rows: [
          ['warning', 'Error', `<code>${esc(errText(error))}</code>`],
          ['group', 'Chat', `<b>${esc(ctx.msg?.chat?.title || ctx.msg?.chat?.id || '-')}</b>`]
        ],
        quote: 'Pastikan command dijalankan di group, userbot adalah admin, dan permission admin mencukupi.'
      })
    }
  }
}

export default function register({ registry }) {
  registry.register(['groupmenu', 'gmenu'], wrap(groupMenu), {
    primary: 'groupmenu',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })

  registry.register('promote', wrap(promote), {
    description: 'Promote user menjadi admin. Default title: Admin.',
    usage: '{prefix}promote @user [title] atau reply user',
    category: 'Group Admin',
    emoji: 'star'
  })

  registry.register('demote', wrap(demote), {
    description: 'Turunkan admin menjadi member biasa.',
    usage: '{prefix}demote @user atau reply user',
    category: 'Group Admin',
    emoji: 'user'
  })

  registry.register('kick', wrap(kick), {
    description: 'Keluarkan member dari group tanpa ban permanen.',
    usage: '{prefix}kick @user atau reply user',
    category: 'Group Admin',
    emoji: 'cancel'
  })

  registry.register('ban', wrap(ban), {
    description: 'Ban member dari group.',
    usage: '{prefix}ban @user atau reply user',
    category: 'Group Admin',
    emoji: 'lock'
  })

  registry.register('unban', wrap(unban), {
    description: 'Lepas ban member.',
    usage: '{prefix}unban @user atau reply user',
    category: 'Group Admin',
    emoji: 'success'
  })

  registry.register('mute', wrap(mute), {
    description: 'Mute user sementara/permanen. m=menit, d=hari, bulan/tahun didukung.',
    usage: '{prefix}mute @user [1m|1d|1bulan|1tahun] atau reply user',
    category: 'Group Admin',
    emoji: 'time'
  })

  registry.register('unmute', wrap(unmute), {
    description: 'Lepas mute/restriction user.',
    usage: '{prefix}unmute @user atau reply user',
    category: 'Group Admin',
    emoji: 'success'
  })

  registry.register('setwelcome', wrap(setWelcomeCommand), {
    description: 'Set welcome text/media; member baru otomatis disapa/tag @username atau tg://user.',
    usage: '{prefix}setwelcome <text> atau reply media/text',
    category: 'Group Admin',
    emoji: 'image'
  })

  registry.register('welcome', wrap(welcomeToggle), {
    description: 'Aktif/nonaktif auto welcome member baru.',
    usage: '{prefix}welcome on/off',
    category: 'Group Admin',
    emoji: 'status'
  })

  registry.register('tagall', wrap(tagall), {
    description: 'Tag semua member/admin manusia. Reply text/media dicopy lalu batch hanya titik mention. Tanpa reply memakai text custom/default. 5 per batch, delay aman.',
    usage: '{prefix}tagall [text] atau reply text/media',
    category: 'Group Admin',
    emoji: 'group'
  })

  registry.register('stoptag', wrap(stopTag), {
    description: 'Hentikan proses tagall aktif.',
    usage: '{prefix}stoptag',
    category: 'Group Admin',
    emoji: 'cancel'
  })

  registry.register('listadmin', wrap(listAdmins), {
    description: 'Lihat semua admin group lengkap nama, username, ID, dan role/title.',
    usage: '{prefix}listadmin',
    category: 'Group Admin',
    emoji: 'star'
  })

  registry.register('getlink', wrap(getlink), {
    description: 'Buat invite link 1x. Tanpa target dikirim ke group; @username/ID dikirim private.',
    usage: '{prefix}getlink atau {prefix}getlink @user|ID',
    category: 'Group Admin',
    emoji: 'link'
  })

  if (typeof registry.onIncoming === 'function') {
    registry.onIncoming(incomingWelcome, {
      name: 'groupmenu-welcome'
    })
  }
}
