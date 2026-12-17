import fs from 'node:fs'
import path from 'node:path'
import * as mongo from '../core/mongo-backend.js'
import { createProgressReporter, spinnerFrame } from '../core/helpers/cfd-progress.js'
import { newRichKey, isInlineStopped, endInlineSession } from '../core/rich-bridge.js'

export const meta = {
  title: 'CFD Broadcast',
  description: 'CFD pilihan target (group / user / channel / all) + setdelay + autocfd group nonstop. Support media, sticker, file.',
  usage: '{prefix}cfd group|user|channel|all (reply) • {prefix}setdelay 2 • {prefix}autocfd 30',
  category: 'Broadcast',
  emoji: 'rocket'
}

const DATA_FILE = path.resolve(
  process.cwd(),
  process.env.BROADCAST_DATA_FILE || './data/broadcast-forward.json'
)

const TMP_FILE = `${DATA_FILE}.tmp`
const BACKUP_FILE = `${DATA_FILE}.bak`

const DEFAULT_SEND_DELAY_SECONDS = Math.max(
  1,
  Number(process.env.BROADCAST_DEFAULT_DELAY_SECONDS || 1)
)

const MAX_SEND_DELAY_SECONDS = Math.max(
  DEFAULT_SEND_DELAY_SECONDS,
  Number(process.env.BROADCAST_MAX_DELAY_SECONDS || 300)
)

const MIN_AUTOFW_SECONDS = Math.max(
  10,
  Number(process.env.BROADCAST_MIN_INTERVAL_SECONDS || 10)
)

const MAX_AUTOFW_SECONDS = Math.max(
  MIN_AUTOFW_SECONDS,
  Number(process.env.BROADCAST_MAX_INTERVAL_SECONDS || 86400)
)

// Persist across module hot-reloads so an already-running autofw does not
// create duplicate timers when V42 reloads this module.

const MONGO_BC_COLL = 'broadcast_user_data'

async function ensureMongoReady() {
  if (!mongo?.isEnabled?.()) return false
  if (mongo?.isReady?.()) return true
  try {
    await mongo.connect?.(3)
  } catch (e) {
    console.warn('[broadcast] mongo connect:', e?.message || e)
  }
  return Boolean(mongo?.isReady?.())
}

function withTimeout(promise, ms, fallback = null) {
  let timer = null
  return Promise.race([
    Promise.resolve(promise),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms)
      timer.unref?.()
    })
  ]).finally(() => { if (timer) clearTimeout(timer) })
}

// Backup Mongo di-debounce & TIDAK PERNAH ditunggu oleh command (addbl/unbl).
// Sebelumnya addbl menunggu Mongo 2x; saat Atlas lambat command menggantung
// puluhan detik dan seluruh bot terlihat lemot / tidak respon.
const mongoSyncTimers = new Map()
function queueMongoSync(userId, userRow, delayMs = 1500) {
  const key = String(userId)
  const prev = mongoSyncTimers.get(key)
  if (prev?.timer) clearTimeout(prev.timer)
  const entry = { row: userRow, timer: null }
  entry.timer = setTimeout(() => {
    mongoSyncTimers.delete(key)
    withTimeout(syncUserToMongo(userId, entry.row), 12000, false)
      .then((ok) => {
        if (ok) {
          console.log(
            `[broadcast] mongo backup OK user=${userId} bl=${Object.keys(entry.row?.blacklist || {}).length}`
          )
        } else {
          console.warn(`[broadcast] mongo backup SKIP user=${userId} (mongo offline/timeout, data lokal aman)`)
        }
      })
      .catch((e) => console.warn('[broadcast] mongo backup:', e?.message || e))
  }, delayMs)
  entry.timer.unref?.()
  mongoSyncTimers.set(key, entry)
}

async function syncUserToMongo(userId, userRow) {
  try {
    if (!mongo?.isEnabled?.()) return false
    if (!(await ensureMongoReady())) return false
    const payload = {
      _id: String(userId),
      userId: String(userId),
      blacklist: userRow?.blacklist && typeof userRow.blacklist === 'object'
        ? userRow.blacklist
        : {},
      delaySec: userRow?.delaySec,
      auto: userRow?.auto || {},
      updatedAt: new Date().toISOString()
    }
    await mongo.upsert(MONGO_BC_COLL, String(userId), payload)
    return true
  } catch (e) {
    console.warn('[broadcast] mongo sync:', e?.message || e)
    return false
  }
}

/** Hapus satu entry blacklist di dokumen user di Mongo (setelah unbl). */
async function removeBlacklistKeyFromMongo(userId, targetId) {
  try {
    if (!mongo?.isEnabled?.()) return
    if (!(await ensureMongoReady())) return
    const uid = String(userId)
    const tid = String(targetId)
    const doc = await mongo.getOne?.(MONGO_BC_COLL, uid)
    if (!doc || typeof doc !== 'object') {
      // Tetap sync state lokal terbaru
      await syncUserToMongo(userId, getUserData(userId))
      return
    }
    const bl = doc.blacklist && typeof doc.blacklist === 'object' ? { ...doc.blacklist } : {}
    if (Object.prototype.hasOwnProperty.call(bl, tid)) {
      delete bl[tid]
    }
    await mongo.upsert(MONGO_BC_COLL, uid, {
      ...doc,
      _id: uid,
      userId: uid,
      blacklist: bl,
      updatedAt: new Date().toISOString()
    })
  } catch (e) {
    console.warn('[broadcast] mongo unbl:', e?.message || e)
    try { await syncUserToMongo(userId, getUserData(userId)) } catch {}
  }
}

async function hydrateBlacklistFromMongo() {
  try {
    if (!mongo?.isEnabled?.()) return false
    if (!(await ensureMongoReady())) return false
    const all = await mongo.loadAsObject?.(MONGO_BC_COLL)
    if (!all || typeof all !== 'object') return false
    let n = 0
    updateData((store) => {
      if (!store.users) store.users = {}
      for (const [uid, doc] of Object.entries(all)) {
        if (!doc || typeof doc !== 'object') continue
        const local = normalizeUser(store.users[uid] || {})
        const remoteBl = doc.blacklist && typeof doc.blacklist === 'object' ? doc.blacklist : {}
        const localBl = local.blacklist || {}
        // Remote (Mongo) = source of truth untuk recovery antar-server.
        // Local hanya menambah entry yang belum ada di remote.
        const mergedBl = { ...remoteBl }
        for (const [k, v] of Object.entries(localBl)) {
          if (!Object.prototype.hasOwnProperty.call(mergedBl, k)) {
            mergedBl[k] = v
          }
        }
        store.users[uid] = normalizeUser({
          ...local,
          blacklist: mergedBl,
          delaySec: local.delaySec || doc.delaySec || DEFAULT_SEND_DELAY_SECONDS,
          auto: local.auto?.enabled ? local.auto : (doc.auto || local.auto)
        })
        n++
      }
      return store
    })
    if (n) console.log(`[broadcast] hydrate mongo blacklist users=${n}`)
    return n > 0
  } catch (e) {
    console.warn('[broadcast] hydrate mongo:', e?.message || e)
    return false
  }
}

const RUNTIME_KEY = Symbol.for('raraa.broadcast.forward.runtime.v2')
const runtime = globalThis[RUNTIME_KEY] ||= {
  timers: new Map(),
  autoRunning: new Set(),
  manualRunning: new Set(),
  lastContext: new Map()
}

if (!(runtime.timers instanceof Map)) runtime.timers = new Map()
if (!(runtime.autoRunning instanceof Set)) runtime.autoRunning = new Set()
if (!(runtime.manualRunning instanceof Set)) runtime.manualRunning = new Set()
if (!(runtime.lastContext instanceof Map)) runtime.lastContext = new Map()

const READY_HOOKS_KEY = Symbol.for('raraa.userbot.ready.hooks.v1')
function readyHooks() {
  const existing = globalThis[READY_HOOKS_KEY]
  if (existing instanceof Map) return existing
  const hooks = new Map()
  globalThis[READY_HOOKS_KEY] = hooks
  return hooks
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

function errorText(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
}

// ───────────────────────── analisa kegagalan CFD ─────────────────────────
// Semua kegagalan disimpan (bukan hanya 30 terakhir) dan dikelompokkan per penyebab.
const MAX_FAILURES_STORED = Math.max(60, Number(process.env.BROADCAST_MAX_FAILURES || 500))
const FAIL_DISPLAY_MAX = Math.max(30, Number(process.env.BROADCAST_FAIL_DISPLAY || 150))
const UNSENDABLE_TTL_MS = Math.max(1, Number(process.env.BROADCAST_UNSENDABLE_TTL_HOURS || 72)) * 3600 * 1000
const PREFLIGHT_PERMS = !/^(0|false|no|off)$/i.test(String(process.env.BROADCAST_PREFLIGHT_PERMS || 'true'))

// code → [penjelasan singkat, permanen?]  (permanen = layak dilewati otomatis di CFD berikutnya)
const FAIL_INFO = {
  CHAT_WRITE_FORBIDDEN: ['Akun tidak boleh kirim pesan di sini (group dikunci admin / akun dibisukan atau dibatasi)', true],
  USER_BANNED_IN_CHANNEL: ['Akun di-banned dari group/channel', true],
  CHAT_ADMIN_REQUIRED: ['Hanya admin yang boleh kirim', true],
  CHAT_RESTRICTED: ['Chat membatasi akun ini', true],
  CHANNEL_PRIVATE: ['Group/channel privat atau akun sudah dikeluarkan', true],
  CHANNEL_INVALID: ['Group/channel tidak valid lagi', true],
  PEER_ID_INVALID: ['Target tidak bisa diakses lagi', true],
  USER_PRIVACY_RESTRICTED: ['Privasi user melarang pesan dari akun ini', true],
  USER_IS_BLOCKED: ['Akun diblokir oleh user ini', true],
  INPUT_USER_DEACTIVATED: ['Akun target sudah dihapus', true],
  CHAT_SEND_INLINE_FORBIDDEN: ['Group melarang pesan "via bot" (sumber CFD adalah pesan rich via @bot)', false],
  CHAT_SEND_PLAIN_FORBIDDEN: ['Group melarang pesan teks biasa', true],
  CHAT_SEND_MEDIA_FORBIDDEN: ['Group melarang media', false],
  CHAT_SEND_PHOTOS_FORBIDDEN: ['Group melarang foto', false],
  CHAT_SEND_VIDEOS_FORBIDDEN: ['Group melarang video', false],
  CHAT_SEND_STICKERS_FORBIDDEN: ['Group melarang stiker', false],
  CHAT_SEND_GIFS_FORBIDDEN: ['Group melarang GIF', false],
  CHAT_SEND_DOCS_FORBIDDEN: ['Group melarang dokumen/file', false],
  CHAT_SEND_AUDIOS_FORBIDDEN: ['Group melarang audio', false],
  CHAT_SEND_VOICES_FORBIDDEN: ['Group melarang voice note', false],
  CHAT_SEND_POLL_FORBIDDEN: ['Group melarang polling', false],
  SLOWMODE_WAIT: ['Slow mode aktif di group', false],
  FLOOD_WAIT: ['Kena limit kirim Telegram (flood)', false],
  PEER_FLOOD: ['Akun dibatasi spam oleh Telegram', false],
  MESSAGE_EMPTY: ['Isi pesan dianggap kosong', false],
  TOPIC_CLOSED: ['Topik forum ditutup', false]
}

/** "Telegram API error 403: CHAT_WRITE_FORBIDDEN" → "CHAT_WRITE_FORBIDDEN" */
function failureCode(text = '') {
  const t = String(text || '')
  const flood = t.match(/(FLOOD_WAIT|FLOOD_PREMIUM_WAIT|SLOWMODE_WAIT)/i)
  if (flood) return /SLOWMODE/i.test(flood[1]) ? 'SLOWMODE_WAIT' : 'FLOOD_WAIT'
  const m = t.match(/\b([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)\b/)
  if (m) return m[1]
  return t.replace(/\s+/g, ' ').trim().slice(0, 60) || 'UNKNOWN_ERROR'
}

function failureInfo(code) {
  return FAIL_INFO[code] || null
}

/** Kelompokkan kegagalan per penyebab (terbanyak dulu). */
function groupFailures(failures = []) {
  const map = new Map()
  for (const row of failures) {
    const code = failureCode(row.error)
    if (!map.has(code)) map.set(code, [])
    map.get(code).push(row)
  }
  return [...map.entries()]
    .map(([code, items]) => ({ code, items, info: failureInfo(code)?.[0] || '' }))
    .sort((a, b) => b.items.length - a.items.length)
}

function defaultData() {
  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    users: {}
  }
}

function ensureDir() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
}

function normalizeTarget(row = {}) {
  return {
    id: Number(row?.id || 0),
    type: ['user', 'group', 'channel'].includes(String(row?.type || ''))
      ? String(row.type)
      : 'group',
    title: String(row?.title || row?.id || 'Unknown Target'),
    username: String(row?.username || '')
  }
}

function normalizeFailure(row = {}) {
  return {
    id: Number(row?.id || 0),
    type: String(row?.type || 'group'),
    title: String(row?.title || row?.id || 'Unknown Target'),
    error: String(row?.error || 'UNKNOWN_ERROR')
  }
}

function normalizeUser(row = {}) {
  const blacklist = row.blacklist && typeof row.blacklist === 'object'
    ? row.blacklist
    : {}

  const rawDelay = Number(row.delaySec)
  const delaySec = Number.isFinite(rawDelay) && rawDelay >= 1
    ? Math.min(MAX_SEND_DELAY_SECONDS, rawDelay)
    : DEFAULT_SEND_DELAY_SECONDS

  const rawManual = row.manual && typeof row.manual === 'object'
    ? row.manual
    : {}

  const unsendable = row.unsendable && typeof row.unsendable === 'object' ? row.unsendable : {}

  return {
    blacklist,
    unsendable,
    delaySec,
    auto: row.auto && typeof row.auto === 'object'
      ? {
          enabled: Boolean(row.auto.enabled),
          intervalSec: Number(row.auto.intervalSec || 0),
          sourceChatId: Number(row.auto.sourceChatId || 0),
          sourceMessageId: Number(row.auto.sourceMessageId || 0),
          notifyChatId: Number(row.auto.notifyChatId || 0),
          startedAt: String(row.auto.startedAt || ''),
          lastRunAt: String(row.auto.lastRunAt || ''),
          nextRunAt: Number(row.auto.nextRunAt || 0)
        }
      : {
          enabled: false,
          intervalSec: 0,
          sourceChatId: 0,
          sourceMessageId: 0,
          notifyChatId: 0,
          startedAt: '',
          lastRunAt: '',
          nextRunAt: 0
        },
    manual: {
      active: Boolean(rawManual.active),
      jobId: String(rawManual.jobId || ''),
      mode: normalizeBroadcastMode(rawManual.mode) || 'group',
      sourceChatId: Number(rawManual.sourceChatId || 0),
      sourceMessageId: Number(rawManual.sourceMessageId || 0),
      notifyChatId: Number(rawManual.notifyChatId || 0),
      targets: Array.isArray(rawManual.targets)
        ? rawManual.targets.map(normalizeTarget).filter((item) => item.id)
        : [],
      cursor: Math.max(0, Number(rawManual.cursor || 0)),
      success: Math.max(0, Number(rawManual.success || 0)),
      failed: Math.max(0, Number(rawManual.failed || 0)),
      skippedBlacklist: Math.max(0, Number(rawManual.skippedBlacklist || 0)),
      skippedChannelPermission: Math.max(0, Number(rawManual.skippedChannelPermission || 0)),
      skippedUnsendable: Math.max(0, Number(rawManual.skippedUnsendable || 0)),
      failures: Array.isArray(rawManual.failures)
        ? rawManual.failures.map(normalizeFailure).slice(-MAX_FAILURES_STORED)
        : [],
      typeStats: rawManual.typeStats && typeof rawManual.typeStats === 'object'
        ? rawManual.typeStats
        : emptyTypeStats(),
      // PENTING: jangan hilangkan field ini — sebelumnya ter-strip sehingga
      // mode COPY selalu jatuh ke FORWARD dan progress message ID hilang.
      sendMethod: normalizeSendMethod(rawManual.sendMethod) || 'forward',
      progressChatId: rawManual.progressChatId != null
        ? Number(rawManual.progressChatId)
        : null,
      progressMessageId: rawManual.progressMessageId != null
        ? Number(rawManual.progressMessageId)
        : null,
      startedAt: String(rawManual.startedAt || ''),
      completedAt: String(rawManual.completedAt || ''),
      lastCheckpointAt: String(rawManual.lastCheckpointAt || '')
    }
  }
}

function normalizeData(raw = {}) {
  const data = raw && typeof raw === 'object' ? raw : {}
  const users = {}

  for (const [id, row] of Object.entries(data.users || {})) {
    users[String(id)] = normalizeUser(row)
  }

  return {
    version: 2,
    updatedAt: String(data.updatedAt || new Date().toISOString()),
    users
  }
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

let dataCache = null
let dataCacheSig = ''
function fileSig(file) {
  try {
    const st = fs.statSync(file)
    return `${st.mtimeMs}:${st.size}`
  } catch { return '' }
}

function readData() {
  ensureDir()

  // Cache berbasis mtime+size: file JSON (bisa ribuan target) tidak diparse
  // ulang di setiap getUserData()/blacklistMap(). Perubahan eksternal tetap terdeteksi.
  const sig = fileSig(DATA_FILE)
  if (dataCache && sig && sig === dataCacheSig) return dataCache

  const primary = readJson(DATA_FILE)
  if (primary) {
    dataCache = primary
    dataCacheSig = sig
    return primary
  }

  const backup = readJson(BACKUP_FILE)
  if (backup) {
    atomicWrite(backup)
    return backup
  }

  return atomicWrite(defaultData())
}

function updateData(mutator) {
  // clone: mutator yang error di tengah jalan tidak mencemari cache.
  const data = structuredClone(readData())
  mutator(data)
  const written = atomicWrite(data)
  dataCache = written
  dataCacheSig = fileSig(DATA_FILE)
  return written
}

function getUserData(userId) {
  const data = readData()
  return normalizeUser(data.users[String(userId)] || {})
}

function updateUserData(userId, mutator) {
  let output

  updateData((data) => {
    const key = String(userId)
    const current = normalizeUser(data.users[key] || {})
    output = mutator(current) || current
    data.users[key] = normalizeUser(output)
  })

  // Backup blacklist & settings ke Mongo: antrean debounce, non-blocking.
  try { queueMongoSync(userId, output) } catch {}

  return output
}

/** Pastikan blacklist ter-hydrate dari Mongo jika lokal kosong */
async function getBlacklistEnsured(userId) {
  const local = blacklistMap(userId)
  if (Object.keys(local).length > 0) return local
  try { await withTimeout(hydrateBlacklistFromMongo(), 6000, false) } catch {}
  return blacklistMap(userId)
}

function isGroupPeer(peer) {
  return Boolean(
    peer &&
    peer.type === 'chat' &&
    peer.isGroup === true &&
    peer.isLikelyUnavailable !== true &&
    peer.isMember !== false
  )
}

function isUserPeer(peer, selfId = 0) {
  if (!peer || peer.type !== 'user') return false
  if (peer.isDeleted === true || peer.isLikelyUnavailable === true) return false

  const id = Number(peer.id || 0)
  if (!id || (selfId && id === Number(selfId))) return false

  return true
}

function isBroadcastChannelPeer(peer) {
  return Boolean(
    peer &&
    peer.type === 'chat' &&
    peer.isGroup !== true &&
    String(peer.chatType || '').toLowerCase() === 'channel' &&
    peer.isLikelyUnavailable !== true &&
    peer.isMember !== false
  )
}

function canPostToChannel(peer) {
  if (!isBroadcastChannelPeer(peer)) return false
  if (peer.isCreator === true) return true
  if (peer.isAdmin !== true) return false

  const rights = peer.adminRights || {}
  const explicitPostRight =
    rights.postMessages ??
    rights.post_messages ??
    rights.post ??
    rights.sendMessages ??
    rights.send_messages

  // Some mtcute/Telegram layers do not expose postMessages on a min peer.
  // If the account is an admin and the right is unknown, include it and let
  // Telegram be the final permission check during the actual forward.
  return explicitPostRight !== false
}

function chatTitle(chat) {
  return String(
    chat?.displayName ||
    chat?.title ||
    chat?.username ||
    chat?.id ||
    'Unknown Chat'
  )
}

function targetTitle(peer, type) {
  if (type === 'user') {
    const name = String(
      peer?.displayName ||
      [peer?.firstName, peer?.lastName].filter(Boolean).join(' ') ||
      peer?.username ||
      peer?.id ||
      'Unknown User'
    )
    return peer?.username ? `${name} (@${peer.username})` : name
  }

  return chatTitle(peer)
}

function blacklistMap(userId) {
  return getUserData(userId).blacklist || {}
}

async function getReplyMessage(client, msg) {
  // Beberapa client/mtcute di Saved Messages tidak selalu expose getReplyTo.
  // Coba beberapa jalur agar CFD bisa dipakai di Saved Messages (mode inline).
  try {
    if (typeof client.getReplyTo === 'function') {
      const r = await client.getReplyTo(msg)
      if (r) return r
    }
  } catch {}

  try {
    const replyId =
      Number(msg?.replyToMessage?.id || 0) ||
      Number(msg?.replyTo?.messageId || 0) ||
      Number(msg?.replyTo?.replyToMsgId || 0) ||
      Number(msg?.replyToMsgId || 0) ||
      0
    const chatId = msg?.chat?.id
    if (replyId && chatId != null && typeof client.getMessages === 'function') {
      const list = await client.getMessages(chatId, [replyId])
      const found = Array.isArray(list) ? list[0] : list
      if (found) return found
    }
  } catch {}

  try {
    if (msg?.replyToMessage) return msg.replyToMessage
  } catch {}

  return null
}

function isBlacklistablePeer(peer, selfId = 0) {
  return Boolean(
    isUserPeer(peer, selfId) ||
    isGroupPeer(peer) ||
    isBroadcastChannelPeer(peer)
  )
}

function blacklistPeerType(peer, selfId = 0) {
  if (isUserPeer(peer, selfId)) return 'user'
  if (isGroupPeer(peer)) return 'group'
  if (isBroadcastChannelPeer(peer)) return 'channel'
  return ''
}

async function resolveBlacklistTarget(client, msg, rawTarget = '', selfId = 0) {
  const raw = String(rawTarget || '').trim()

  // Tanpa argument: otomatis pakai chat tempat command dijalankan.
  // Jadi di private chat cukup ketik `addbl` / `unbl` saja.
  if (!raw) {
    return isBlacklistablePeer(msg.chat, selfId) ? msg.chat : null
  }

  const target = /^-?\d+$/.test(raw)
    ? Number(raw)
    : raw

  // Coba sebagai chat (group/channel) terlebih dahulu.
  try {
    const chat = await client.getChat(target)
    if (isBlacklistablePeer(chat, selfId)) return chat
  } catch {}

  // Fallback untuk private user via ID / @username.
  try {
    const userTarget = typeof target === 'string'
      ? target.replace(/^@/, '')
      : target
    const user = await client.getUser(userTarget)
    return isBlacklistablePeer(user, selfId) ? user : null
  } catch {
    return null
  }
}

function normalizeBroadcastMode(value = '') {
  const mode = String(value || '').trim().toLowerCase()

  if (!mode) return ''
  if (['group', 'groups', 'grup', 'gc'].includes(mode)) return 'group'
  if (['user', 'users', 'private', 'pm', 'contact', 'kontak'].includes(mode)) return 'user'
  if (['channel', 'channels', 'ch', 'kanal'].includes(mode)) return 'channel'
  if (['all', 'semua'].includes(mode)) return 'all'
  return ''
}

function modeLabel(mode) {
  if (mode === 'group') return 'GROUP'
  if (mode === 'user') return 'USER / PRIVATE CHAT'
  if (mode === 'channel') return 'CHANNEL (admin post)'
  if (mode === 'all') return 'ALL • USER + GROUP + CHANNEL ADMIN'
  return String(mode || '-').toUpperCase()
}

function normalizeSendMethod(value) {
  const m = String(value || '').trim().toLowerCase()
  if (!m) return 'forward'
  if (['copy', 'copas', 'paste', 'copypaste', 'copy-paste', 'cp'].includes(m)) return 'copy'
  if (['forward', 'fw', 'fwd', 'teruskan'].includes(m)) return 'forward'
  return ''
}

function sendMethodLabel(method) {
  return method === 'copy' ? 'COPY PASTE' : 'FORWARD'
}

/** Target yang TERBUKTI tidak bisa dikirimi (CHAT_WRITE_FORBIDDEN dll) — dilewati otomatis sampai TTL habis. */
function unsendableMap(userId) {
  const raw = getUserData(userId).unsendable || {}
  const now = Date.now()
  const live = {}
  for (const [id, row] of Object.entries(raw)) {
    if (row && Number(row.at || 0) + UNSENDABLE_TTL_MS > now) live[id] = row
  }
  return live
}

function rememberUnsendable(userId, target, errorMessage, richSource = false) {
  const code = failureCode(errorMessage)
  const info = failureInfo(code)
  if (!info) return
  // Kode yang bergantung pada JENIS pesan hanya dicatat untuk pesan jenis itu (rich via bot).
  const permanent = info[1] === true
  const richOnly = code === 'CHAT_SEND_INLINE_FORBIDDEN' && richSource
  if (!permanent && !richOnly) return
  try {
    updateUserData(userId, (row) => {
      row.unsendable = row.unsendable || {}
      row.unsendable[String(target.id)] = {
        code,
        title: String(target.title || '').slice(0, 60),
        rich: richOnly,
        at: Date.now()
      }
      return row
    })
  } catch {}
}

function clearUnsendable(userId) {
  let count = 0
  updateUserData(userId, (row) => {
    count = Object.keys(row.unsendable || {}).length
    row.unsendable = {}
    return row
  })
  return count
}

/** Grup yang jelas tidak bisa ditulis userbot (default permission melarang kirim & bukan admin). */
function peerReadOnlyForMe(peer) {
  if (!PREFLIGHT_PERMS || !peer) return false
  if (peer.isCreator === true || peer.isAdmin === true) return false
  const perms = peer.defaultPermissions || peer.defaultBannedRights || peer.raw?.defaultBannedRights
  return Boolean(perms && perms.sendMessages === true)
}

async function collectBroadcastTargets(client, userId, mode = 'group', { sourceIsRich = false } = {}) {
  const blacklist = blacklistMap(userId)
  const unsendable = unsendableMap(userId)
  const targets = []
  let skippedBlacklist = 0
  let skippedChannelPermission = 0
  let skippedUnsendable = 0

  for await (const dialog of client.iterDialogs({
    archived: 'keep',
    pinned: 'keep'
  })) {
    const peer = dialog?.peer
    if (!peer) continue

    let type = ''

    if ((mode === 'user' || mode === 'all') && isUserPeer(peer, userId)) {
      type = 'user'
    } else if ((mode === 'group' || mode === 'all') && isGroupPeer(peer)) {
      type = 'group'
    } else if ((mode === 'channel' || mode === 'all') && isBroadcastChannelPeer(peer)) {
      if (!canPostToChannel(peer)) {
        skippedChannelPermission++
        continue
      }
      type = 'channel'
    } else {
      continue
    }

    const id = Number(peer.id || 0)
    if (!id) continue

    // Blacklist berlaku ke semua tipe target: private user, group, dan channel.
    if (Object.prototype.hasOwnProperty.call(blacklist, String(id))) {
      skippedBlacklist++
      continue
    }

    // Lewati otomatis: group yang read-only untuk akun ini / sebelumnya terbukti CHAT_WRITE_FORBIDDEN dll.
    const known = unsendable[String(id)]
    if (known && (!known.rich || sourceIsRich)) { skippedUnsendable++; continue }
    if (type === 'group' && peerReadOnlyForMe(peer)) { skippedUnsendable++; continue }

    targets.push({
      id,
      type,
      title: targetTitle(peer, type),
      username: String(peer.username || '')
    })
  }

  const unique = [...new Map(
    targets.map((target) => [`${target.type}:${target.id}`, target])
  ).values()]

  const counts = {
    user: unique.filter((row) => row.type === 'user').length,
    group: unique.filter((row) => row.type === 'group').length,
    channel: unique.filter((row) => row.type === 'channel').length
  }

  return {
    targets: unique,
    counts,
    skippedBlacklist,
    skippedChannelPermission,
    skippedUnsendable
  }
}

async function collectGroups(client, userId) {
  const result = await collectBroadcastTargets(client, userId, 'group')
  return {
    groups: result.targets,
    skippedBlacklist: result.skippedBlacklist
  }
}

function formatDuration(ms = 0) {
  const total = Math.max(0, Number(ms) || 0)
  if (total < 1000) return `${Math.round(total)} ms`
  if (total < 60000) return `${(total / 1000).toFixed(1)} detik`
  return `${(total / 60000).toFixed(1)} menit`
}

function sourceSummary(source) {
  const text = String(
    source?.text ||
    source?.caption ||
    ''
  ).trim()

  if (text) {
    const clean = text.replace(/\s+/g, ' ')
    return clean.length > 100
      ? `${clean.slice(0, 100)}...`
      : clean
  }

  return `Message ID ${source?.id || '-'}`
}

async function richInfoPlain(ctx, {
  title,
  rows = [],
  quote = ''
}) {
  const lines = [`${title}`]
  for (const row of rows) {
    const label = Array.isArray(row) ? row[1] : ''
    const value = Array.isArray(row) ? String(row[2] || '').replace(/<[^>]+>/g, '') : ''
    lines.push(`${label}: ${value}`)
  }
  if (quote) lines.push(String(quote).replace(/<[^>]+>/g, ''))
  try {
    return await ctx.client.sendText(ctx.msg.chat.id, lines.join('\n'), { replyTo: ctx.msg.id })
  } catch {
    return null
  }
}

function progressBar(pct, barLen = 12) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0))
  const fill = Math.max(0, Math.min(barLen, Math.round((p / 100) * barLen)))
  return '█'.repeat(fill) + '░'.repeat(barLen - fill)
}

/** HTML section PROGRES CFD — menyatu rapat di bawah tabel status. */
function progressSectionHtml(rich, {
  sendMethod = 'forward',
  done = 0,
  total = 0,
  success = 0,
  failed = 0,
  frame = 0,
  finished = false,
  status = ''
} = {}) {
  const pct = total ? Math.floor((done / total) * 100) : 0
  const bar = progressBar(pct)
  // Spinner kecil selama proses berjalan; ✅ saat selesai. Ini yang membuat
  // animasi tetap "hidup" walau target sedikit / delay antar target panjang.
  const tail = status === 'stopped'
    ? '🛑'
    : status === 'error'
      ? '❌'
      : (finished || pct >= 100 ? '✅' : spinnerFrame(frame))
  const methodLabel = sendMethodLabel(sendMethod)
  const modeTitle = methodLabel === 'COPY PASTE' ? 'CFD COPY PASTE' : 'CFD FORWARD'
  const emoji = rich?.emoji ? rich.emoji.bind(rich) : (v) => v
  // Tanpa <br/> ekstra supaya jarak ke tabel atas tidak melebar
  return `<h3>${emoji('chart')} PROGRES CFD</h3>
<table bordered striped>
<tr><th>${emoji('hourglass')} Mode</th><td><b>${esc(modeTitle)}</b></td></tr>
<tr><th>${emoji('loading')} Loading</th><td><code>${bar}</code> <b>${pct}%</b> ${tail}</td></tr>
<tr><th>${emoji('mail')} Target</th><td><b>${done}/${total}</b></td></tr>
<tr><th>${emoji('check')} Berhasil dikirim</th><td><b>${success}</b></td></tr>
<tr><th>${emoji('cancel')} Gagal dikirim</th><td><b>${failed}</b></td></tr>
</table>`
}

/** Plain text progress (fallback editMessage real-time). */
function progressPlainText({
  sendMethod = 'forward',
  done = 0,
  total = 0,
  success = 0,
  failed = 0
} = {}) {
  const pct = total ? Math.floor((done / total) * 100) : 0
  const bar = progressBar(pct)
  const methodLabel = sendMethodLabel(sendMethod)
  const modeTitle = methodLabel === 'COPY PASTE' ? 'CFD COPY PASTE' : 'CFD FORWARD'
  return (
    `📊 PROGRES CFD\n` +
    `⏳ ${modeTitle}\n` +
    `${bar} ${pct}%\n` +
    `📨 ${done}/${total} target\n` +
    `✅ Berhasil dikirim: ${success}\n` +
    `❌ Gagal dikirim: ${failed}`
  )
}

/** Satu HTML gabungan: tabel status + PROGRES CFD (untuk send/edit SATU pesan). */
function buildCfdStatusHtml(richOrEmoji, {
  title = 'BROADCAST DIMULAI',
  icon = 'rocket',
  rows = [],
  quote = '',
  sendMethod = 'forward',
  done = 0,
  total = 0,
  success = 0,
  failed = 0,
  frame = 0,
  finished = false,
  status = ''
} = {}) {
  const emoji = typeof richOrEmoji?.emoji === 'function'
    ? richOrEmoji.emoji.bind(richOrEmoji)
    : (typeof richOrEmoji === 'function' ? richOrEmoji : (v) => v)

  const body = (rows || []).map(([rowIcon, label, value]) => `
<tr>
<th>${emoji(rowIcon || 'dot')} ${esc(label)}</th>
<td>${value}</td>
</tr>`).join('')

  const progressHtml = progressSectionHtml(
    { emoji },
    { sendMethod, done, total, success, failed, frame, finished, status }
  )

  return `
<h2>${emoji(icon)} ${esc(title)}</h2>
${body ? `<table bordered striped>${body}</table>` : ''}
${progressHtml}
${quote ? `<blockquote>${emoji('sparkle')} ${quote}</blockquote>` : ''}`.trim()
}

function extractMessageId(result) {
  if (!result) return null
  // Bentuk baru sendInlineRich: { ok, messageId, chatId, route }
  if (result && typeof result === 'object' && result.messageId != null) {
    const mid = Number(result.messageId || 0)
    if (mid > 0) return mid
  }
  const id = Number(
    result?.message_id ||
    result?.messageId ||
    result?.id ||
    result?.message?.id ||
    result?.message?.message_id ||
    (Array.isArray(result) ? result[0]?.message_id || result[0]?.id : 0) ||
    0
  )
  return id > 0 ? id : null
}

async function richInfo(rich, {
  title,
  icon = 'info',
  rows = [],
  quote = '',
  description = '',
  progress = null
}) {
  const body = rows.map(([rowIcon, label, value]) => `
<tr>
<th>${rich.emoji(rowIcon || 'dot')} ${esc(label)}</th>
<td>${value}</td>
</tr>`).join('')

  const progressHtml = progress
    ? progressSectionHtml(rich, progress)
    : ''

  const html = `
<h2>${rich.emoji(icon)} ${esc(title)}</h2>
${body ? `<table bordered striped>${body}</table>` : ''}
${progressHtml}
${quote ? `<blockquote>${rich.emoji('sparkle')} ${quote}</blockquote>` : ''}`

  return rich.reply(html, {
    title,
    description: description || title
  })
}

function emptyTypeStats() {
  return {
    user: { total: 0, success: 0, failed: 0 },
    group: { total: 0, success: 0, failed: 0 },
    channel: { total: 0, success: 0, failed: 0 }
  }
}

function broadcastResultHtml(rich, {
  title,
  mode,
  intervalSec = 0,
  delaySec = DEFAULT_SEND_DELAY_SECONDS,
  source,
  total,
  success,
  failed,
  skippedBlacklist = 0,
  skippedChannelPermission = 0,
  skippedUnsendable = 0,
  elapsedMs,
  failures = [],
  typeStats = emptyTypeStats(),
  resumed = false,
  stopped = false
}) {
  if (stopped) title = 'BROADCAST DIHENTIKAN'
  // Semua kegagalan ditampilkan (dikelompokkan per penyebab), bukan hanya 25 baris pertama.
  const groups = groupFailures(failures)
  const shownBudget = { left: FAIL_DISPLAY_MAX }
  const summaryRows = groups.map((g) => `
<tr>
<th>${rich.emoji('warning')} ${g.items.length}</th>
<td><b>${esc(g.code)}</b>${g.info ? `<br>${esc(g.info)}` : ''}</td>
</tr>`).join('')
  let hiddenCount = 0
  const failDetails = groups.map((g) => {
    const take = Math.max(0, Math.min(g.items.length, shownBudget.left))
    shownBudget.left -= take
    hiddenCount += g.items.length - take
    if (!take) return ''
    const rows = g.items.slice(0, take).map((row, index) => `
<tr>
<td>${index + 1}</td>
<td><b>${esc(row.title)}</b> • <code>${esc(String(row.type || '').toUpperCase())}</code></td>
</tr>`).join('')
    return `
<details>
<summary>${rich.emoji('warning')} ${esc(g.code)} (${g.items.length}) — ketuk untuk lihat target</summary>
<table bordered striped>
<tr><th>#</th><th>Target</th></tr>
${rows}
</table>
</details>`
  }).join('')
  const failBlock = failures.length ? `
<h3>${rich.emoji('warning')} PENYEBAB GAGAL (${failures.length})</h3>
<table bordered striped>
<tr><th>Jumlah</th><th>Alasan</th></tr>
${summaryRows}
</table>
${failDetails}
${hiddenCount ? `<p>… dan <b>${hiddenCount}</b> target lain dengan alasan yang sama (tidak ditampilkan agar pesan tidak terlalu panjang).</p>` : ''}
${failed > failures.length ? `<p>Catatan: ${failed - failures.length} kegagalan lama tidak tersimpan di daftar (batas ${MAX_FAILURES_STORED}).</p>` : ''}` : ''

  const typeRows = ['user', 'group', 'channel']
    .filter((type) => Number(typeStats?.[type]?.total || 0) > 0)
    .map((type) => {
      const stat = typeStats[type]
      const label = type === 'user'
        ? 'User'
        : type === 'group'
          ? 'Group'
          : 'Channel Admin'

      return `<tr><th>${rich.emoji(type === 'user' ? 'user' : type === 'group' ? 'folder' : 'news')} ${label}</th><td><b>${stat.success}/${stat.total}</b> sukses • <b>${stat.failed}</b> gagal</td></tr>`
    })
    .join('')

  return `
<h2>${rich.emoji(failed ? 'warning' : 'success')} ${esc(title)}</h2>
<table bordered striped>
<tr><th>${rich.emoji('premium')} Mode</th><td><b>${esc(modeLabel(mode))}</b></td></tr>
${resumed ? `<tr><th>${rich.emoji('refresh')} Resume</th><td><b>LANJUT DARI CHECKPOINT</b></td></tr>` : ''}
<tr><th>${rich.emoji('code')} Source</th><td><code>${esc(sourceSummary(source))}</code></td></tr>
${intervalSec ? `<tr><th>${rich.emoji('refresh')} Auto Interval</th><td><b>${intervalSec} detik</b></td></tr>` : ''}
<tr><th>${rich.emoji('time')} Delay / Target</th><td><b>${Number(delaySec)} detik</b></td></tr>
<tr><th>${rich.emoji('database')} Total Target</th><td><b>${total}</b></td></tr>
<tr><th>${rich.emoji('success')} Berhasil</th><td><b>${success}</b></td></tr>
<tr><th>${rich.emoji('cancel')} Gagal</th><td><b>${failed}</b></td></tr>
<tr><th>${rich.emoji('lock')} Blacklist Skip</th><td><b>${skippedBlacklist}</b></td></tr>
${skippedUnsendable ? `<tr><th>${rich.emoji('shield')} Dilewati Otomatis</th><td><b>${skippedUnsendable}</b> (sebelumnya terbukti tidak bisa dikirimi)</td></tr>` : ''}
${skippedChannelPermission ? `<tr><th>${rich.emoji('shield')} Channel Bukan Admin</th><td><b>${skippedChannelPermission}</b> dilewati</td></tr>` : ''}
<tr><th>${rich.emoji('time')} Durasi</th><td><code>${esc(formatDuration(elapsedMs))}</code></td></tr>
</table>
${typeRows ? `
<h3>${rich.emoji('chart')} DETAIL TARGET</h3>
<table bordered striped>${typeRows}</table>` : ''}
${failBlock}
<blockquote>${rich.emoji('sparkle')} Delay & checkpoint tersimpan. Blacklist di-backup ke MongoDB (jika MONGODB_URI aktif).</blockquote>`
}

function parseFloodWaitSeconds(error) {
  const text = errorText(error)
  const match = text.match(/(?:FLOOD_WAIT|FLOOD_PREMIUM_WAIT|WAIT)[_\s:]?(\d+)/i)
  return match ? Number(match[1]) : 0
}

/**
 * COPY PASTE via MTCute native sendCopy (sama seperti spam_message / notes).
 * TIDAK memakai forwardMessages → tidak ada label "Diteruskan dari".
 */
async function copyOneTargetCore(client, sourceMessage, target) {
  try {
    if (typeof client.sendCopy === 'function') {
      await client.sendCopy({
        message: sourceMessage,
        toChatId: target.id
      })
      return { ok: true, method: 'copy' }
    }

    // Fallback manual (jarang): kirim teks / media ulang
    const text = String(
      sourceMessage?.text ||
      sourceMessage?.message ||
      sourceMessage?.caption ||
      ''
    ).trim()

    if (sourceMessage?.media && typeof client.downloadAsBuffer === 'function') {
      const { InputMedia } = await import('@mtcute/node')
      let buf = mediaBufferCache.get(sourceMessage.media)
      if (!buf) {
        buf = Buffer.from(await client.downloadAsBuffer(sourceMessage.media))
        mediaBufferCache.set(sourceMessage.media, buf)
      }
      const type = String(sourceMessage.media.type || '').toLowerCase()
      const mime = String(
        sourceMessage.media.mimeType ||
        sourceMessage.media.mime_type ||
        ''
      ).toLowerCase()
      let media
      if (type === 'photo' || mime.startsWith('image/')) {
        media = InputMedia.photo(buf, { fileName: 'cfd.jpg', caption: text || undefined })
      } else if (type === 'video' || type === 'animation' || mime.startsWith('video/')) {
        media = InputMedia.video(buf, { fileName: 'cfd.mp4', caption: text || undefined })
      } else if (type === 'audio' || type === 'voice' || mime.startsWith('audio/')) {
        media = InputMedia.audio(buf, { fileName: 'cfd.mp3', caption: text || undefined })
      } else if (type === 'sticker' || mime.includes('webp')) {
        media = InputMedia.sticker(buf, { fileName: 'cfd.webp' })
      } else {
        media = InputMedia.document(buf, { fileName: 'cfd.bin', caption: text || undefined })
      }
      await client.sendMedia(target.id, media)
      return { ok: true, method: 'copy-fallback-media' }
    }

    if (text) {
      await client.sendText(target.id, text)
      return { ok: true, method: 'copy-fallback-text' }
    }

    return { ok: false, error: new Error('COPY_FAILED_EMPTY_SOURCE') }
  } catch (error) {
    return { ok: false, error }
  }
}

const mediaBufferCache = new WeakMap()

function sourceHasPlainContent(sourceMessage) {
  const text = String(
    sourceMessage?.text || sourceMessage?.message || sourceMessage?.caption || ''
  ).trim()
  return Boolean(text || sourceMessage?.media)
}

/**
 * Pesan rich "via @bot" (teks promosi rich) tidak punya text/media biasa di
 * sisi MTProto, jadi "copy" biasa mengirim pesan KOSONG → MESSAGE_EMPTY.
 * Solusi: forward TANPA label pengirim (noAuthor) — isinya (rich/tabel/foto)
 * tetap utuh dan tidak ada tulisan "Forwarded from", sama efeknya dengan copy.
 */
async function forwardWithoutAuthor(client, sourceMessage, target) {
  const attempts = [
    () => client.forwardMessages({ messages: [sourceMessage], toChatId: target.id, noAuthor: true }),
    () => client.forwardMessages({ messages: [sourceMessage], toChatId: target.id, dropAuthor: true })
  ]
  let lastError = null
  for (const fn of attempts) {
    try {
      await fn()
      return { ok: true, method: 'copy-forward-noauthor' }
    } catch (error) {
      lastError = error
      if (!/unknown|not supported|is not a function|invalid/i.test(errorText(error))) break
    }
  }
  return { ok: false, error: lastError || new Error('FORWARD_NOAUTHOR_FAILED') }
}

async function copyOneTarget(client, sourceMessage, target) {
  // Sumber tanpa teks/media biasa (rich message) → langsung jalur noAuthor.
  if (!sourceHasPlainContent(sourceMessage)) {
    return forwardWithoutAuthor(client, sourceMessage, target)
  }

  // Teks / foto / video / audio / sticker / file → copy asli.
  const result = await copyOneTargetCore(client, sourceMessage, target)
  if (result.ok) return result

  // Copy ditolak karena isi dianggap kosong/tidak didukung → coba noAuthor.
  if (/MESSAGE_EMPTY|MEDIA_EMPTY|MEDIA_INVALID|COPY_FAILED_EMPTY_SOURCE|not supported|unsupported/i.test(errorText(result.error))) {
    const viaForward = await forwardWithoutAuthor(client, sourceMessage, target)
    if (viaForward.ok) return viaForward
  }
  return result
}

async function forwardOneTarget(client, sourceMessage, target, method = 'forward') {
  const run = async () => {
    if (method === 'copy') {
      return copyOneTarget(client, sourceMessage, target)
    }
    await client.forwardMessages({
      messages: [sourceMessage],
      toChatId: target.id
    })
    return { ok: true, method: 'forward' }
  }

  try {
    return await run()
  } catch (error) {
    const waitSec = parseFloodWaitSeconds(error)
    if (waitSec > 0 && waitSec <= 120) {
      await sleep((waitSec + 1) * 1000)
      try {
        return await run()
      } catch (retryError) {
        return { ok: false, error: retryError }
      }
    }
    return { ok: false, error }
  }
}

async function forwardBroadcast({
  client,
  userId,
  sourceMessage,
  mode = 'group',
  intervalSec = 0
}) {
  const started = Date.now()
  const saved = getUserData(userId)
  const delaySec = Number(saved.delaySec || DEFAULT_SEND_DELAY_SECONDS)
  const sourceIsRich = !sourceHasPlainContent(sourceMessage)
  const {
    targets,
    skippedBlacklist,
    skippedChannelPermission,
    skippedUnsendable
  } = await collectBroadcastTargets(client, userId, mode, { sourceIsRich })

  let success = 0
  let failed = 0
  const failures = []
  const typeStats = emptyTypeStats()

  for (const target of targets) {
    typeStats[target.type].total++

    const result = await forwardOneTarget(
      client,
      sourceMessage,
      target,
      'forward'
    )

    if (result.ok) {
      success++
      typeStats[target.type].success++
    } else {
      failed++
      typeStats[target.type].failed++
      failures.push({
        id: target.id,
        type: target.type,
        title: target.title,
        error: errorText(result.error)
      })
      rememberUnsendable(userId, target, errorText(result.error), sourceIsRich)
    }

    if (delaySec > 0) {
      await sleep(delaySec * 1000)
    }
  }

  return {
    mode,
    intervalSec,
    delaySec,
    source: sourceMessage,
    total: targets.length,
    success,
    failed,
    skippedBlacklist,
    skippedChannelPermission,
    skippedUnsendable,
    elapsedMs: Date.now() - started,
    failures,
    typeStats
  }
}

async function forwardToGroups({
  client,
  userId,
  sourceMessage,
  intervalSec = 0,
  mode = 'AUTO FORWARD'
}) {
  const result = await forwardBroadcast({
    client,
    userId,
    sourceMessage,
    mode: 'group',
    intervalSec
  })

  return {
    ...result,
    reportMode: mode
  }
}

async function setBroadcastDelay(ctx) {
  const { self, rawArgs, rich } = ctx
  const input = String(rawArgs || '').trim()
  const current = getUserData(self.id).delaySec

  if (!input || ['status', 'info'].includes(input.toLowerCase())) {
    return richInfo(rich, {
      title: 'BROADCAST DELAY',
      icon: 'time',
      rows: [
        ['premium', 'Userbot', self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`],
        ['time', 'Delay Aktif', `<b>${current} detik</b>`],
        ['code', 'Ubah', `<code>${esc(ctx.prefix)}setdelay 2</code>`],
        ['database', 'Default', `<b>${DEFAULT_SEND_DELAY_SECONDS} detik</b>`]
      ],
      quote: 'Delay ini dipakai di antara setiap target broadcast cfd/bcfd dan setiap target autofw.'
    })
  }

  const seconds = Number(input)
  if (!Number.isFinite(seconds) || seconds < 1 || seconds > MAX_SEND_DELAY_SECONDS) {
    return richInfo(rich, {
      title: 'SET DELAY GAGAL',
      icon: 'warning',
      rows: [
        ['code', 'Format', `<code>${esc(ctx.prefix)}setdelay 2</code>`],
        ['time', 'Range', `<b>1 - ${MAX_SEND_DELAY_SECONDS} detik</b>`],
        ['database', 'Delay Sekarang', `<b>${current} detik</b>`]
      ],
      quote: 'Contoh setdelay 2 berarti jeda 2 detik setelah setiap target broadcast.'
    })
  }

  updateUserData(self.id, (row) => {
    row.delaySec = seconds
    return row
  })

  return richInfo(rich, {
    title: 'BROADCAST DELAY DIUPDATE',
    icon: 'success',
    rows: [
      ['premium', 'Userbot', self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`],
      ['time', 'Delay Baru', `<b>${seconds} detik</b>`],
      ['check', 'Status', '<b>TERSIMPAN</b>'],
      ['rocket', 'Berlaku', '<b>BCFD / CFD / AUTOFW</b>']
    ],
    quote: `Mulai sekarang setiap target broadcast diberi jeda ${seconds} detik.`
  })
}

function managerRich(manager, userId) {
  return {
    emoji: (name = 'sparkle') => manager.controlUI.emoji(name),
    reply: (html, options = {}) =>
      manager.controlUI.sendRich(Number(userId), html, options)
  }
}

async function getSavedSource(client, sourceChatId, sourceMessageId) {
  const sourceList = await client.getMessages(
    Number(sourceChatId),
    Number(sourceMessageId)
  )

  return Array.isArray(sourceList)
    ? sourceList[0]
    : sourceList
}

function checkpointManual(userId, jobId, patch = {}) {
  return updateUserData(userId, (row) => {
    if (!row.manual.active || row.manual.jobId !== String(jobId)) return row
    row.manual = {
      ...row.manual,
      ...patch,
      lastCheckpointAt: new Date().toISOString()
    }
    return row
  }).manual
}

/** Tombol Stop CFD (inline keyboard asli → inline_message_id tetap tersedia). */
function cfdStopMarkup(key) {
  return {
    inline_keyboard: [[{
      text: '🛑 STOP CFD',
      style: 'danger',
      callback_data: `cfdp:stop:${key}`
    }]]
  }
}

/**
 * Fungsi edit untuk createProgressReporter. Urutan jalur:
 *  1) inline  : bot edit lewat inline_message_id (pesan rich "via @bot") ← utama
 *  2) bot     : pesan milik bot (chat_id + message_id), tetap rich, di tempat
 *  3) plain   : akun userbot edit pesan teks biasa (fallback terakhir)
 */
function makeProgressEdit({
  client,
  controlUI = null,
  chatId = null,
  messageId = null,
  inlineMessageId = '',
  buildHtml = null,
  stopMarkup = null,
  sendMethod = 'forward'
}) {
  return async (state, { final = false, frame = 0 } = {}) => {
    const st = { ...state, frame }

    if (inlineMessageId && controlUI?.editRich && typeof buildHtml === 'function') {
      await controlUI.editRich({
        inlineMessageId,
        html: buildHtml(st),
        // Tombol Stop dipertahankan selama berjalan, dicabut saat state akhir.
        replyMarkup: final ? { inline_keyboard: [] } : (stopMarkup || undefined),
        bodyButtons: false,
        noDowngrade: true,
        retries: 1
      })
      return
    }

    if (messageId && chatId && controlUI?.editRich && typeof buildHtml === 'function') {
      await controlUI.editRich({
        chatId,
        messageId,
        html: buildHtml(st),
        inPlace: true,
        bodyButtons: false,
        noDowngrade: true,
        retries: 1
      })
      return
    }

    if (messageId && chatId) {
      const text = progressPlainText({
        sendMethod,
        done: st.done,
        total: st.total,
        success: st.success,
        failed: st.failed
      })
      const attempts = [
        () => client.editMessage({ chatId, message: messageId, text }),
        () => client.editMessage(chatId, messageId, text),
        () => client.editMessage({ chatId: Number(chatId), message: Number(messageId), text })
      ]
      let lastError = null
      for (const fn of attempts) {
        try {
          await fn()
          return
        } catch (error) {
          if (/not modified/i.test(errorText(error))) return
          lastError = error
        }
      }
      if (lastError) throw lastError
    }
  }
}

function sleepInterruptible(ms, shouldStop) {
  return new Promise((resolve) => {
    const end = Date.now() + Math.max(0, Number(ms) || 0)
    const step = () => {
      if (shouldStop?.() || Date.now() >= end) return resolve()
      setTimeout(step, Math.min(250, Math.max(20, end - Date.now())))
    }
    step()
  })
}

async function runPersistedManualJob({
  userId,
  client,
  resumed = false,
  progressChatId = null,
  progressMessageId = null,
  /** Reporter siap pakai dari caller (jalur inline + Stop). Jika null → dibuat dari parameter lama. */
  progress = null,
  /** Key sesi inline: dipakai membaca permintaan Stop dari tombol. */
  stopKey = '',
  /** Fungsi opsional: (state) => html string untuk edit rich */
  buildStatusHtml = null,
  /** manager.controlUI untuk editRich */
  controlUI = null
}) {
  const key = String(userId)
  if (runtime.manualRunning.has(key)) return null

  let job = getUserData(userId).manual
  if (!job.active || !job.jobId) return null

  runtime.manualRunning.add(key)
  const started = Date.now()
  const sendMethod = normalizeSendMethod(job.sendMethod) || 'forward'
  console.log(`[CFD] job=${job.jobId} method=${sendMethod} targets=${job.targets?.length || 0}`)

  // Progress real-time — EDIT SATU pesan yang sama (bukan kirim pesan baru).
  let reporter = progress
  if (!reporter) {
    const progChat = progressChatId || job.progressChatId || null
    const progMsgId = progressMessageId || job.progressMessageId || null
    if (progChat && progMsgId) {
      reporter = createProgressReporter({
        edit: makeProgressEdit({
          client,
          controlUI,
          chatId: progChat,
          messageId: progMsgId,
          buildHtml: buildStatusHtml,
          sendMethod
        })
      })
    }
  }

  const isStopped = () => Boolean(stopKey && isInlineStopped(stopKey))
  let snapshot = { done: 0, total: 0, success: 0, failed: 0 }
  let stoppedByUser = false
  let runError = null

  try {
    const source = await getSavedSource(
      client,
      job.sourceChatId,
      job.sourceMessageId
    )
    if (!source) throw new Error('SOURCE_MESSAGE_NOT_FOUND')

    const total = job.targets.length
    let cursor = Math.min(job.cursor, total)
    let success = job.success
    let failed = job.failed
    let failures = [...job.failures]
    const typeStats = {
      ...emptyTypeStats(),
      ...(job.typeStats || {})
    }
    const delaySec = getUserData(userId).delaySec

    snapshot = { done: cursor, total, success, failed }
    reporter?.start?.({ ...snapshot, finished: false, status: 'running' })

    for (let index = cursor; index < total; index++) {
      const latest = getUserData(userId).manual
      if (!latest.active || latest.jobId !== job.jobId) break

      if (isStopped()) {
        stoppedByUser = true
        break
      }

      const target = latest.targets[index] || job.targets[index]
      if (!typeStats[target.type]) typeStats[target.type] = { total: 0, success: 0, failed: 0 }
      typeStats[target.type].total++

      const result = await forwardOneTarget(client, source, target, sendMethod)
      if (result.ok) {
        success++
        typeStats[target.type].success++
      } else {
        failed++
        typeStats[target.type].failed++
        failures.push({
          id: target.id,
          type: target.type,
          title: target.title,
          error: errorText(result.error)
        })
        rememberUnsendable(userId, target, errorText(result.error), !sourceHasPlainContent(source))
      }

      cursor = index + 1
      failures = failures.slice(-MAX_FAILURES_STORED)
      checkpointManual(userId, job.jobId, {
        cursor,
        success,
        failed,
        failures,
        typeStats
      })

      // Bar naik tepat setelah tiap target selesai (0 → 100% sesuai total target).
      snapshot = { done: cursor, total, success, failed }
      reporter?.update?.({ ...snapshot, status: 'running' })

      if (delaySec > 0 && cursor < total) {
        await sleepInterruptible(delaySec * 1000, isStopped)
      }
    }

    if (!stoppedByUser && isStopped()) stoppedByUser = true

    if (stoppedByUser) {
      // Hentikan job secara permanen (bukan auto-resume setelah restart).
      updateUserData(userId, (row) => {
        if (row.manual.jobId === job.jobId) {
          row.manual.active = false
          row.manual.completedAt = new Date().toISOString()
          row.manual.lastCheckpointAt = new Date().toISOString()
        }
        return row
      })
    }

    job = getUserData(userId).manual
    if (job.active && job.cursor >= job.targets.length) {
      updateUserData(userId, (row) => {
        if (row.manual.jobId === job.jobId) {
          row.manual.active = false
          row.manual.completedAt = new Date().toISOString()
          row.manual.lastCheckpointAt = new Date().toISOString()
        }
        return row
      })
    }

    const finalJob = getUserData(userId).manual

    // State akhir (100% / dihentikan) — ditunggu sampai benar-benar terkirim.
    await reporter?.finish?.({
      done: stoppedByUser ? finalJob.cursor : finalJob.targets.length,
      total: finalJob.targets.length,
      success: finalJob.success,
      failed: finalJob.failed,
      finished: true,
      status: stoppedByUser ? 'stopped' : 'done'
    })

    return {
      mode: finalJob.mode,
      delaySec,
      source,
      total: finalJob.targets.length,
      success: finalJob.success,
      failed: finalJob.failed,
      skippedBlacklist: finalJob.skippedBlacklist,
      skippedChannelPermission: finalJob.skippedChannelPermission,
      skippedUnsendable: finalJob.skippedUnsendable || 0,
      elapsedMs: Date.now() - started,
      failures: finalJob.failures,
      typeStats: finalJob.typeStats,
      resumed,
      stopped: stoppedByUser
    }
  } catch (error) {
    runError = error
    // Jangan biarkan pesan progress menggantung di "berjalan" selamanya.
    try {
      await reporter?.finish?.({ ...snapshot, finished: true, status: 'error' })
    } catch {}
    throw error
  } finally {
    reporter?.stop?.()
    if (stopKey) endInlineSession(stopKey)
    runtime.manualRunning.delete(key)
    if (runError) console.warn(`[CFD] job berhenti karena error: ${errorText(runError)}`)
  }
}

async function runManualBroadcast(ctx) {
  const { client, msg, self, rich, rawArgs, manager } = ctx
  const raw = String(rawArgs || '').trim()
  const parts = raw.split(/\s+/).filter(Boolean)
  const firstArg = parts[0] || ''
  const secondArg = parts[1] || ''
  const mode = normalizeBroadcastMode(firstArg)
  // method: forward (default) | copy — bisa di arg ke-2 atau ke-1 jika mode sudah jelas
  let sendMethod = normalizeSendMethod(secondArg) || normalizeSendMethod(firstArg) || 'forward'
  if (!normalizeSendMethod(secondArg) && normalizeBroadcastMode(firstArg)) {
    // cfd group → default forward; cfd group copy → copy
    sendMethod = normalizeSendMethod(secondArg) || 'forward'
  }
  const source = await getReplyMessage(client, msg)

  if (!mode || !source) {
    const delaySec = getUserData(self.id).delaySec
    const p = esc(ctx.prefix)
    return rich.reply(`
<h1>${rich.emoji('rocket')} CFD • BROADCAST</h1>
<p><b>Sistem pilihan target</b> pilih format + metode, lalu reply pesan sumber.</p>

<blockquote>${rich.emoji('sparkle')} Support <b>teks, foto, video, audio, sticker, file/dokumen</b>.</blockquote>

<h2>${rich.emoji('time')} SET DELAY</h2>
<table bordered striped>
<tr><th>${rich.emoji('time')} Delay saat ini</th><td><b>${delaySec} detik / target</b></td></tr>
<tr><th>${rich.emoji('code')} Ubah delay</th><td><code>${p}setdelay 2</code></td></tr>
</table>

<h2>${rich.emoji('sparkle')} PILIH FORMAT CFD</h2>
<p>Reply pesan sumber, lalu jalankan:</p>
<table bordered striped>
<tr><th>${rich.emoji('folder')} Group</th><td><code>${p}cfd group</code></td></tr>
<tr><th>${rich.emoji('user')} User</th><td><code>${p}cfd user</code></td></tr>
<tr><th>${rich.emoji('news')} Channel</th><td><code>${p}cfd channel</code></td></tr>
<tr><th>${rich.emoji('rocket')} All</th><td><code>${p}cfd all</code></td></tr>
</table>

<h2>${rich.emoji('code')} METODE KIRIM</h2>
<table bordered striped>
<tr><th>${rich.emoji('refresh')} Forward</th><td><code>${p}cfd group forward</code><br>Ada label <b>Forwarded from</b></td></tr>
<tr><th>${rich.emoji('copy')} Copy Paste</th><td><code>${p}cfd group copy</code><br>Isi dikirim ulang tanpa label forward</td></tr>
</table>
<blockquote>${rich.emoji('info')} Default metode = <b>FORWARD</b> jika tidak ditulis.</blockquote>

<h2>${rich.emoji('refresh')} CFD AUTO GROUP</h2>
<table bordered striped>
<tr><th>${rich.emoji('folder')} Auto Group</th><td><code>${p}autocfd 30</code></td></tr>
<tr><th>${rich.emoji('cancel')} Stop</th><td><code>${p}autocfd off</code></td></tr>
</table>
<blockquote>${rich.emoji('info')} <b>autocfd</b> nonstop ke <b>group</b> setiap N detik. Angka = interval detik (min 10). Checkpoint = AUTO RESUME.</blockquote>

<hr>
<p>${rich.emoji('check')} Blacklist: <code>${p}addbl</code> • <code>${p}unbl</code> • <code>${p}listbl</code></p>
`, {
      title: 'CFD • Pilih Format',
      description: 'Delay ' + delaySec + 's • forward/copy'
    })
  }

  const old = getUserData(self.id).manual
  if (old.active && old.cursor < old.targets.length) {
    return richInfo(rich, {
      title: 'BROADCAST MASIH BERJALAN',
      icon: 'refresh',
      rows: [
        ['database', 'Mode', `<b>${esc(modeLabel(old.mode))}</b>`],
        ['chart', 'Progress', `<b>${old.cursor}/${old.targets.length}</b>`],
        ['success', 'Berhasil', `<b>${old.success}</b>`],
        ['cancel', 'Gagal', `<b>${old.failed}</b>`]
      ],
      quote: 'Job aktif tersimpan dan akan tetap dilanjutkan otomatis setelah restart/reconnect.'
    })
  }

  const delaySec = getUserData(self.id).delaySec
  const sourceChatId = Number(source.chat?.id || msg.chat?.id || 0)
  const sourceMessageId = Number(source.id || 0)
  if (!sourceChatId || !sourceMessageId) throw new Error('SOURCE_MESSAGE_INVALID')

  const collected = await collectBroadcastTargets(client, self.id, mode, { sourceIsRich: !sourceHasPlainContent(source) })
  const jobId = `${Date.now()}-${sourceMessageId}`

  updateUserData(self.id, (row) => {
    row.manual = {
      active: true,
      jobId,
      mode,
      sourceChatId,
      sourceMessageId,
      notifyChatId: Number(msg.chat?.id || 0),
      targets: collected.targets,
      cursor: 0,
      success: 0,
      failed: 0,
      skippedBlacklist: collected.skippedBlacklist,
      skippedChannelPermission: collected.skippedChannelPermission,
      skippedUnsendable: collected.skippedUnsendable || 0,
      failures: [],
      typeStats: emptyTypeStats(),
      sendMethod: sendMethod || 'forward',
      progressChatId: msg?.chat?.id || null,
      progressMessageId: null,
      startedAt: new Date().toISOString(),
      completedAt: '',
      lastCheckpointAt: new Date().toISOString()
    }
    return row
  })

  runtime.lastContext.set(String(self.id), { manager, rich })

  const autoOn = Boolean(getUserData(self.id).auto?.enabled)
  const checkpointText = autoOn
    ? '<b>AKTIF • AUTO RESUME</b>'
    : '<b>1 Putaran CFD berlangsung</b>'
  const checkpointQuote = autoOn
    ? 'Auto CFD aktif. Progress disimpan; jika panel restart, broadcast lanjut dari checkpoint terakhir.'
    : 'Satu putaran CFD manual. Progress real-time di-edit pada pesan ini (bukan pesan terpisah). Setelah selesai, job berakhir (bukan auto resume).'

  const statusRows = [
    ['premium', 'Userbot', self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`],
    ['code', 'Source', `<code>${esc(sourceSummary(source))}</code>`],
    ['database', 'Mode', `<b>${esc(modeLabel(mode))}</b>`],
    ['code', 'Metode', `<b>${esc(sendMethodLabel(sendMethod))}</b>`],
    ['database', 'Target', `<b>${collected.targets.length}</b>`],
    ['time', 'Delay', `<b>${delaySec} detik / target</b>`],
    ['refresh', 'Checkpoint', checkpointText]
  ]

  // state: { done, total, success, failed, frame, finished, status }
  const makeHtml = (state = {}) => buildCfdStatusHtml(rich, {
    title: 'BROADCAST DIMULAI',
    icon: 'rocket',
    rows: statusRows,
    quote: checkpointQuote,
    sendMethod: sendMethod || 'forward',
    done: Number(state.done || 0),
    total: Number(state.total ?? collected.targets.length),
    success: Number(state.success || 0),
    failed: Number(state.failed || 0),
    frame: Number(state.frame || 0),
    finished: Boolean(state.finished),
    status: String(state.status || '')
  })

  // SATU pesan status + live edit progress (pola .report Celine V260):
  //  1) Rich "via @bot" lewat INLINE + tombol Stop (inline keyboard asli) →
  //     bot mendapat inline_message_id → progress di-edit real-time.
  //     Jalur ini yang juga dipakai di Saved Messages.
  //  2) Fallback: rich.reply biasa (id pesan jika tersedia) / sendRich bot.
  //  3) Fallback terakhir: teks biasa yang di-edit oleh akun userbot.
  const controlUI = manager?.controlUI || null
  const progressChatId = Number(msg?.chat?.id || 0) || null
  const totalTargets = collected.targets.length
  const startHtml = makeHtml({ done: 0, total: totalTargets, success: 0, failed: 0 })
  const richKey = newRichKey()
  const stopMarkup = cfdStopMarkup(richKey)

  let progressMessageId = null
  let inlineMessageId = ''
  let statusRoute = ''
  let stopKey = ''

  // 1) INLINE + inline_message_id
  try {
    const sent = await rich.reply(startHtml, {
      title: 'Broadcast Dimulai',
      description: `${totalTargets} target • ${sendMethodLabel(sendMethod)}`,
      key: richKey,
      replyMarkup: stopMarkup,
      keepKeyboard: true,
      trackInline: true
    })
    progressMessageId = extractMessageId(sent) || null
    inlineMessageId = String(sent?.inlineMessageId || '')
    if (inlineMessageId) {
      statusRoute = 'inline'
      stopKey = richKey
    } else if (progressMessageId) {
      statusRoute = 'rich-noid'
    }
  } catch (e) {
    console.warn('[CFD] rich.reply status gagal:', e?.message || e)
  }

  // Pesan inline pertama yang TIDAK punya inline_message_id tidak bisa di-edit bot
  // (hanya akun userbot, dan itu merusak format rich). Kalau nanti ada pesan
  // pengganti yang bisa di-edit, pesan beku ini dihapus agar tidak ada duplikat 0%.
  const frozenInlineMessageId = !inlineMessageId ? progressMessageId : null
  const dropFrozenMessage = async () => {
    if (!frozenInlineMessageId || !progressChatId) return
    const attempts = [
      () => client.deleteMessagesById(progressChatId, [frozenInlineMessageId], { revoke: true }),
      () => client.deleteMessagesById(progressChatId, [frozenInlineMessageId]),
      () => client.deleteMessages?.(progressChatId, [frozenInlineMessageId])
    ]
    for (const fn of attempts) {
      try { await fn(); return } catch {}
    }
  }

  // 2) Tidak ada inline_message_id → coba pesan status milik bot (bisa di-edit lewat
  //    chat_id + message_id). Tidak dipakai di Saved Messages: bot tidak bisa
  //    mengirim ke "Pesan Tersimpan" (akan nyasar ke PM bot).
  if (!inlineMessageId && !rich?.isSavedMessages && controlUI && typeof controlUI.sendRich === 'function' && progressChatId) {
    try {
      const sent = await controlUI.sendRich(progressChatId, startHtml, { skipCredits: false })
      const botMsgId = extractMessageId(sent)
      if (botMsgId) {
        progressMessageId = botMsgId
        statusRoute = 'bot'
        await dropFrozenMessage()
      }
    } catch (e) {
      console.warn('[CFD] sendRich status gagal:', e?.message || e)
    }
  }

  // 3) Teks biasa terakhir
  if (!inlineMessageId && statusRoute !== 'bot' && progressChatId) {
    try {
      const plain =
        `🚀 BROADCAST DIMULAI\n` +
        `Userbot: ${self.username ? '@' + self.username : self.id}\n` +
        `Mode: ${modeLabel(mode)} • ${sendMethodLabel(sendMethod)}\n` +
        `Target: ${totalTargets} • Delay: ${delaySec}s\n\n` +
        progressPlainText({
          sendMethod: sendMethod || 'forward',
          done: 0,
          total: totalTargets,
          success: 0,
          failed: 0
        })
      const pm = await client.sendText(progressChatId, plain, { replyTo: msg.id })
      const plainId = extractMessageId(pm)
      if (plainId) {
        progressMessageId = plainId
        statusRoute = 'plain'
        await dropFrozenMessage()
      }
    } catch (e2) {
      console.warn('[CFD] plain status gagal:', e2?.message || e2)
    }
  }

  if (progressMessageId || inlineMessageId) {
    checkpointManual(self.id, getUserData(self.id).manual.jobId, {
      progressChatId,
      progressMessageId
    })
    console.log(
      `[CFD] status route=${statusRoute} chat=${progressChatId} ` +
      `msg=${progressMessageId || '-'} inline=${inlineMessageId ? 'yes' : 'no'}`
    )
  } else {
    console.warn('[CFD] status message kosong — progress live tidak bisa di-edit')
  }

  if (statusRoute !== 'inline') {
    console.warn(
      '[CFD] Progress TIDAK memakai edit inline. Pastikan control bot punya Inline Mode + ' +
      'Inline Feedback (BotFather → /setinlinefeedback → Enabled) agar animasi rich berjalan.'
    )
  }

  const reporter = createProgressReporter({
    edit: makeProgressEdit({
      client,
      controlUI,
      chatId: progressChatId,
      messageId: progressMessageId,
      inlineMessageId,
      buildHtml: makeHtml,
      stopMarkup,
      sendMethod: sendMethod || 'forward'
    })
  })

  // Live progress: berjalan bila ada inline_message_id atau message id.
  const result = await runPersistedManualJob({
    userId: self.id,
    client,
    resumed: false,
    progressChatId,
    progressMessageId,
    progress: (inlineMessageId || progressMessageId) ? reporter : null,
    stopKey,
    buildStatusHtml: makeHtml,
    controlUI
  })

  if (!result) return true

  return rich.reply(
    broadcastResultHtml(rich, {
      title: 'BROADCAST SELESAI',
      ...result
    }),
    {
      title: result.stopped ? 'Broadcast Dihentikan' : 'Broadcast Selesai',
      description: `${result.success}/${result.total} target berhasil`
    }
  )
}

async function notifyAutoCycle({ manager, rich, userId, result }) {
  const html = broadcastResultHtml(rich, {
    title: 'AUTO FORWARD SELESAI',
    ...result
  })

  try {
    await manager.controlUI.sendRich(userId, html)
    return true
  } catch {
    try {
      if (typeof rich?.reply === 'function') {
        await rich.reply(html, {
          title: 'Auto Forward Selesai',
          description: `${result.success}/${result.total} group berhasil`
        })
        return true
      }
    } catch {}
  }
  return false
}

async function runAutoCycle(userId) {
  const key = String(userId)
  if (runtime.autoRunning.has(key)) return false

  const context = runtime.lastContext.get(key)
  if (!context) return false

  const { manager, rich } = context
  const saved = getUserData(userId).auto

  if (!saved.enabled) {
    stopAutoTimer(userId, { persist: false })
    return false
  }

  const currentRuntime = manager.get(userId)
  const client = currentRuntime?.client
  if (!client || !manager.has(userId)) return false

  runtime.autoRunning.add(key)

  try {
    const source = await getSavedSource(
      client,
      saved.sourceChatId,
      saved.sourceMessageId
    )
    if (!source) throw new Error('SOURCE_MESSAGE_NOT_FOUND')

    const result = await forwardToGroups({
      client,
      userId,
      sourceMessage: source,
      intervalSec: saved.intervalSec,
      mode: 'AUTO FORWARD'
    })

    await notifyAutoCycle({ manager, rich, userId, result })
    return result
  } catch (error) {
    const html = `
<h2>${rich.emoji('cancel')} AUTO FORWARD GAGAL</h2>
<table bordered striped>
<tr><th>${rich.emoji('id')} User ID</th><td><code>${userId}</code></td></tr>
<tr><th>${rich.emoji('warning')} Error</th><td><code>${esc(errorText(error))}</code></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Timer tetap aktif dan akan mencoba lagi pada jadwal berikutnya.</blockquote>`
    try { await manager.controlUI.sendRich(userId, html) } catch {}
    return false
  } finally {
    runtime.autoRunning.delete(key)
  }
}

function stopAutoTimer(userId, { persist = true } = {}) {
  const key = String(userId)
  const timer = runtime.timers.get(key)

  if (timer) {
    clearTimeout(timer)
    runtime.timers.delete(key)
  }

  if (persist) {
    updateUserData(userId, (row) => {
      row.auto.enabled = false
      row.auto.nextRunAt = 0
      return row
    })
  }
}

function startAutoTimer(userId, intervalSec, nextRunAt = 0) {
  const key = String(userId)
  stopAutoTimer(userId, { persist: false })

  const saved = getUserData(userId).auto
  if (!saved.enabled) return null

  const intervalMs = Math.max(1000, Number(intervalSec || saved.intervalSec || 1) * 1000)
  const targetAt = Number(nextRunAt || saved.nextRunAt || (Date.now() + intervalMs))
  const delay = Math.max(300, targetAt - Date.now())

  const timer = setTimeout(async () => {
    runtime.timers.delete(key)
    const current = getUserData(userId).auto
    if (!current.enabled) return

    await runAutoCycle(userId).catch(() => false)

    const finishedAt = Date.now()
    const latestBeforeWrite = getUserData(userId).auto
    const next = finishedAt + Math.max(1000, Number(latestBeforeWrite.intervalSec || intervalSec || 1) * 1000)

    updateUserData(userId, (row) => {
      if (row.auto.enabled) {
        row.auto.lastRunAt = new Date(finishedAt).toISOString()
        row.auto.nextRunAt = next
      }
      return row
    })

    const latest = getUserData(userId).auto
    if (latest.enabled) {
      startAutoTimer(userId, latest.intervalSec, latest.nextRunAt)
    }
  }, delay)

  timer.unref?.()
  runtime.timers.set(key, timer)
  return timer
}

async function setAutoForward(ctx) {
  const { client, msg, self, rawArgs, rich, manager } = ctx
  const input = String(rawArgs || '').trim().toLowerCase()

  if (['off', 'stop', 'disable', '0'].includes(input)) {
    stopAutoTimer(self.id, { persist: true })
    return richInfo(rich, {
      title: 'AUTO FORWARD DIMATIKAN',
      icon: 'cancel',
      rows: [
        ['user', 'Userbot', self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`],
        ['status', 'Status', '<b>OFF</b>']
      ],
      quote: 'Timer autofw untuk akun userbot ini sudah dihentikan.'
    })
  }

  if (['status', 'info'].includes(input)) {
    const saved = getUserData(self.id).auto
    const nextIn = saved.nextRunAt ? Math.max(0, saved.nextRunAt - Date.now()) : 0

    return richInfo(rich, {
      title: 'AUTO FORWARD STATUS',
      icon: 'status',
      rows: [
        ['status', 'Status', `<b>${saved.enabled ? 'ON' : 'OFF'}</b>`],
        ['refresh', 'Interval Auto', `<code>${saved.intervalSec || 0} detik</code>`],
        ['time', 'Delay / Target', `<code>${getUserData(self.id).delaySec} detik</code>`],
        ['database', 'Source Chat', `<code>${saved.sourceChatId || '-'}</code>`],
        ['code', 'Source Message', `<code>${saved.sourceMessageId || '-'}</code>`],
        ['refresh', 'Next Run', saved.enabled ? `<b>${esc(formatDuration(nextIn))}</b>` : '<b>-</b>'],
        ['database', 'Resume Restart', '<b>AKTIF</b>']
      ]
    })
  }

  const intervalSec = Number(input)
  if (!Number.isFinite(intervalSec) || intervalSec < MIN_AUTOFW_SECONDS || intervalSec > MAX_AUTOFW_SECONDS) {
    return richInfo(rich, {
      title: 'FORMAT AUTO FORWARD',
      icon: 'warning',
      rows: [
        ['code', 'Mulai', `<code>${esc(ctx.prefix)}autofw 30</code> sambil reply pesan`],
        ['time', 'Jeda', `<b>${MIN_AUTOFW_SECONDS} - ${MAX_AUTOFW_SECONDS} detik</b>`],
        ['cancel', 'Stop', `<code>${esc(ctx.prefix)}autofw off</code>`],
        ['status', 'Status', `<code>${esc(ctx.prefix)}autofw status</code>`]
      ],
      quote: 'Jadwal tersimpan ke JSON dan dilanjutkan otomatis setelah restart panel.'
    })
  }

  const source = await getReplyMessage(client, msg)
  if (!source) {
    return richInfo(rich, {
      title: 'SOURCE AUTO FORWARD BELUM ADA',
      icon: 'warning',
      rows: [
        ['code', 'Contoh', `<code>${esc(ctx.prefix)}autofw ${intervalSec}</code>`],
        ['info', 'Wajib', '<b>Command harus mereply pesan yang ingin di-forward.</b>']
      ]
    })
  }

  const sourceChatId = Number(source.chat?.id || msg.chat.id || 0)
  const sourceMessageId = Number(source.id || 0)
  if (!sourceChatId || !sourceMessageId) {
    return richInfo(rich, {
      title: 'SOURCE TIDAK VALID',
      icon: 'cancel',
      rows: [['warning', 'Status', '<b>Message ID atau chat ID tidak ditemukan.</b>']]
    })
  }

  const now = Date.now()
  updateUserData(self.id, (row) => {
    row.auto = {
      enabled: true,
      intervalSec,
      sourceChatId,
      sourceMessageId,
      notifyChatId: Number(msg.chat.id || 0),
      startedAt: new Date(now).toISOString(),
      lastRunAt: '',
      nextRunAt: now + intervalSec * 1000
    }
    return row
  })

  runtime.lastContext.set(String(self.id), { manager, rich })
  startAutoTimer(self.id, intervalSec, now + intervalSec * 1000)

  return richInfo(rich, {
    title: 'AUTO FORWARD AKTIF',
    icon: 'success',
    rows: [
      ['user', 'Userbot', self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`],
      ['refresh', 'Interval Auto', `<b>${intervalSec} detik</b>`],
      ['time', 'Delay / Target', `<b>${getUserData(self.id).delaySec} detik</b>`],
      ['code', 'Source', `<code>${esc(sourceSummary(source))}</code>`],
      ['database', 'Target', '<b>SEMUA GROUP</b>'],
      ['lock', 'Blacklist', '<b>AKTIF</b>'],
      ['refresh', 'Resume Restart', '<b>AKTIF • JADWAL TERSIMPAN</b>']
    ],
    quote: `Jika panel restart, timer melanjutkan jadwal tersimpan. Untuk berhenti gunakan ${esc(ctx.prefix)}autofw off.`
  })
}

async function resumeBroadcastState({ userId, manager, client }) {
  const id = Number(userId || 0)
  if (!id || !manager || !client) return false

  const rich = managerRich(manager, id)
  runtime.lastContext.set(String(id), { manager, rich })
  const saved = getUserData(id)

  if (saved.auto.enabled && saved.auto.intervalSec > 0) {
    let nextAt = Number(saved.auto.nextRunAt || 0)
    if (!nextAt) {
      nextAt = Date.now() + saved.auto.intervalSec * 1000
      updateUserData(id, (row) => {
        row.auto.nextRunAt = nextAt
        return row
      })
    }

    startAutoTimer(
      id,
      saved.auto.intervalSec,
      nextAt <= Date.now() ? Date.now() + 350 : nextAt
    )
    console.log(`[AUTOFW RESUME] user=${id} interval=${saved.auto.intervalSec}s`)
  }

  if (saved.manual.active && saved.manual.cursor < saved.manual.targets.length) {
    console.log(
      `[BROADCAST RESUME] user=${id} ` +
      `mode=${saved.manual.mode} progress=${saved.manual.cursor}/${saved.manual.targets.length}`
    )

    const timer = setTimeout(async () => {
      try {
        const result = await runPersistedManualJob({
          userId: id,
          client,
          resumed: true
        })

        if (result) {
          await manager.controlUI.sendRich(
            id,
            broadcastResultHtml(rich, {
              title: 'BROADCAST RESUME SELESAI',
              ...result,
              resumed: true
            }),
            {
              title: 'Broadcast Resume Selesai',
              description: `${result.success}/${result.total} target berhasil`
            }
          ).catch(() => {})
        }
      } catch (error) {
        console.warn(`[BROADCAST RESUME] user=${id}: ${errorText(error)}`)
      }
    }, 350)
    timer.unref?.()
  }

  return true
}

async function safeRichInfo(ctx, rich, opts) {
  // Coba rich message dulu. Kalau group/channel menolak rich/HTML,
  // kirim teks polos agar tetap terbaca (bukan HTML mentah).
  try {
    if (rich && typeof rich.reply === 'function') {
      return await richInfo(rich, opts)
    }
  } catch (e) {
    console.warn('[addbl] rich failed:', e?.message || e)
  }
  const lines = [String(opts.title || 'INFO')]
  for (const row of opts.rows || []) {
    const label = Array.isArray(row) ? String(row[1] || '') : ''
    const value = Array.isArray(row)
      ? String(row[2] || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      : ''
    if (label) lines.push(`${label}: ${value}`)
  }
  if (opts.quote) {
    lines.push(String(opts.quote).replace(/<[^>]+>/g, ''))
  }
  try {
    return await ctx.client.sendText(ctx.msg.chat.id, lines.join('\n'), { replyTo: ctx.msg.id })
  } catch (e2) {
    try {
      return await ctx.msg.replyText(lines.join('\n'))
    } catch {
      return null
    }
  }
}

async function addBlacklist(ctx) {
  const {
    client,
    msg,
    self,
    rawArgs,
    rich
  } = ctx

  const chat = await resolveBlacklistTarget(client, msg, rawArgs, self.id)

  if (!chat) {
    return safeRichInfo(ctx, rich, {
      title: 'ADD BLACKLIST GAGAL',
      icon: 'warning',
      rows: [
        ['code', 'Chat Saat Ini', `${ctx.prefix}addbl`],
        ['id', 'Dengan ID', `${ctx.prefix}addbl -100xxxxxxxxxx`],
        ['link', 'Username', `${ctx.prefix}addbl @username`],
        ['folder', 'Support', 'PRIVATE USER • GROUP • SUPERGROUP • CHANNEL']
      ],
      quote: 'Cukup ketik addbl di private chat/group/channel target. ID atau @username tetap didukung sebagai alternatif.'
    })
  }

  const id = Number(chat.id)
  const type = blacklistPeerType(chat, self.id)
  const title = targetTitle(chat, type)

  const savedRow = updateUserData(self.id, (row) => {
    row.blacklist[String(id)] = {
      id,
      type,
      title,
      username: String(chat.username || ''),
      addedAt: new Date().toISOString()
    }
    return row
  })

  // Backup Mongo per-user sudah diantrekan oleh updateUserData() (non-blocking).
  // Jangan di-await di sini: balasan addbl harus instan walau Mongo lambat.
  void savedRow

  const total = Object.keys(blacklistMap(self.id)).length
  const typeLabel = type === 'user'
    ? 'PRIVATE USER'
    : type === 'channel'
      ? 'CHANNEL'
      : 'GROUP'
  const typeIcon = type === 'user' ? 'user' : type === 'channel' ? 'news' : 'folder'

  // Tetap coba rich dulu (tampilan keren di chat yang support).
  // safeRichInfo otomatis plain text jika rich ditolak.
  return safeRichInfo(ctx, rich, {
    title: `${typeLabel} MASUK BLACKLIST`,
    icon: 'lock',
    rows: [
      [typeIcon, 'Tipe', `<b>${typeLabel}</b>`],
      [typeIcon, typeLabel, `<b>${esc(title)}</b>`],
      ['id', 'Target ID', `<code>${id}</code>`],
      ['lock', 'Status', '<b>TIDAK KENA BROADCAST</b>'],
      ['database', 'Total Blacklist', `<b>${total}</b>`],
      ['cloud', 'Backup Mongo', mongo?.isEnabled?.() ? '<b>TERSIMPAN</b>' : '<b>OFF (set MONGODB_URI)</b>']
    ],
    quote: type === 'user'
      ? 'User private ini otomatis dilewati saat cfd/bcfd user dan cfd/bcfd all. Data di-backup ke Mongo per user.'
      : 'Target ini otomatis dilewati oleh mode broadcast yang sesuai. Data di-backup ke Mongo per user.'
  })
}

async function removeBlacklist(ctx) {
  const {
    client,
    msg,
    self,
    rawArgs,
    rich
  } = ctx

  const raw = String(rawArgs || '').trim()
  let id = 0
  let title = ''
  let type = ''

  if (raw && /^-?\d+$/.test(raw)) {
    id = Number(raw)
    const saved = blacklistMap(self.id)[String(id)] || {}
    title = saved.title || ''
    type = saved.type || ''
  } else {
    const chat = await resolveBlacklistTarget(client, msg, raw, self.id)
    if (chat) {
      id = Number(chat.id)
      type = blacklistPeerType(chat, self.id)
      title = targetTitle(chat, type)
    }
  }

  if (!id) {
    return richInfo(rich, {
      title: 'UNBLACKLIST GAGAL',
      icon: 'warning',
      rows: [
        [
          'code',
          'Chat Saat Ini',
          `<code>${esc(ctx.prefix)}unbl</code>`
        ],
        [
          'id',
          'Dengan ID',
          `<code>${esc(ctx.prefix)}unbl -100xxxxxxxxxx</code>`
        ],
        [
          'link',
          'Username',
          `<code>${esc(ctx.prefix)}unbl @username</code>`
        ],
        [
          'folder',
          'Support',
          '<b>PRIVATE USER • GROUP • SUPERGROUP • CHANNEL</b>'
        ]
      ],
      quote: 'Cukup ketik unbl langsung di private chat/group/channel yang sebelumnya diblacklist.'
    })
  }

  const savedBefore = blacklistMap(self.id)[String(id)] || {}
  if (!title) title = savedBefore.title || ''
  if (!type) type = savedBefore.type || ''

  let existed = false

  const afterRow = updateUserData(self.id, (row) => {
    existed = Object.prototype.hasOwnProperty.call(
      row.blacklist,
      String(id)
    )
    delete row.blacklist[String(id)]
    return row
  })

  // Hapus dari Mongo + sync state terbaru (agar ganti server tidak membawa entry lama)
  if (existed) {
    withTimeout(removeBlacklistKeyFromMongo(self.id, id), 12000)
      .catch((e) => console.warn('[unbl] mongo sync:', e?.message || e))
    void afterRow
  }

  const total = Object.keys(blacklistMap(self.id)).length
  const typeLabel = type === 'user'
    ? 'PRIVATE USER'
    : type === 'channel'
      ? 'CHANNEL'
      : type === 'group'
        ? 'GROUP'
        : 'TARGET'
  const typeIcon = type === 'user' ? 'user' : type === 'channel' ? 'news' : 'folder'

  return richInfo(rich, {
    title: existed ? 'TARGET DIHAPUS DARI BLACKLIST' : 'TARGET TIDAK ADA DI BLACKLIST',
    icon: existed ? 'success' : 'info',
    rows: [
      [typeIcon, 'Tipe', `<b>${typeLabel}</b>`],
      [typeIcon, 'Target', `<b>${esc(title || id)}</b>`],
      ['id', 'Target ID', `<code>${id}</code>`],
      ['unlock', 'Status', '<b>KENA BROADCAST LAGI</b>'],
      ['database', 'Sisa Blacklist', `<b>${total}</b>`],
      ['cloud', 'Backup Mongo', existed
        ? (mongo?.isEnabled?.() ? '<b>DIHAPUS DARI MONGO</b>' : '<b>OFF</b>')
        : '<b>—</b>']
    ],
    quote: 'Data blacklist per user. Perubahan unbl ikut dihapus dari backup Mongo.'
  })
}

async function listBlacklist(ctx) {
  const {
    self,
    rich
  } = ctx

  // Hydrate dari Mongo dulu agar data addbl tidak "hilang" setelah ganti server
  try { await withTimeout(hydrateBlacklistFromMongo(), 6000, false) } catch {}
  const map = await getBlacklistEnsured(self.id)
  const rows = Object.values(map)
  const userCount = rows.filter((row) => row.type === 'user').length
  const groupCount = rows.filter((row) => !row.type || row.type === 'group').length
  const channelCount = rows.filter((row) => row.type === 'channel').length

  if (!rows.length) {
    return safeRichInfo(ctx, rich, {
      title: 'BLACKLIST BROADCAST',
      icon: 'lock',
      rows: [
        ['database', 'Total', '<b>0</b>'],
        ['user', 'Private User', '<b>0</b>'],
        ['folder', 'Group', '<b>0</b>'],
        ['news', 'Channel', '<b>0</b>'],
        ['check', 'Status', '<b>SEMUA TARGET VALID KENA BROADCAST</b>'],
        ['cloud', 'Backup Mongo', mongo?.isEnabled?.() ? '<b>AKTIF</b>' : '<b>OFF</b>']
      ],
      quote: 'Belum ada target di blacklist. Pakai addbl di chat target, atau addbl @user / addbl -100xxx.'
    })
  }

  const body = rows
    .slice(0, 60)
    .map((row, index) => {
      const isUser = row.type === 'user'
      const isChannel = row.type === 'channel'
      const typeLabel = isUser ? 'PRIVATE USER' : isChannel ? 'CHANNEL' : 'GROUP'
      const icon = isUser ? 'user' : isChannel ? 'news' : (index % 2 ? 'lock' : 'folder')
      return `
<tr>
<th>${rich.emoji(icon)} ${index + 1}</th>
<td><b>${esc(row.title || row.id)}</b><br><code>${typeLabel}</code> • <code>${Number(row.id)}</code>${row.username ? `<br><code>@${esc(row.username)}</code>` : ''}</td>
</tr>`
    })
    .join('')

  try {
    return await rich.reply(`
<h2>${rich.emoji('lock')} BLACKLIST BROADCAST</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Userbot</th><td>${self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`}</td></tr>
<tr><th>${rich.emoji('database')} Total</th><td><b>${rows.length}</b></td></tr>
<tr><th>${rich.emoji('user')} Private User</th><td><b>${userCount}</b></td></tr>
<tr><th>${rich.emoji('folder')} Group</th><td><b>${groupCount}</b></td></tr>
<tr><th>${rich.emoji('news')} Channel</th><td><b>${channelCount}</b></td></tr>
</table>
<h3>${rich.emoji('folder')} TARGET DIBLACKLIST</h3>
<table bordered striped>${body}</table>
<blockquote>${rich.emoji('sparkle')} Data blacklist per user di-backup ke file + Mongo. Ganti server tidak perlu addbl ulang.</blockquote>`, {
      title: 'Blacklist Broadcast',
      description: `${rows.length} target diblacklist`
    })
  } catch (e) {
    console.warn('[listbl] rich failed:', e?.message || e)
    const lines = [
      'BLACKLIST BROADCAST',
      `Total: ${rows.length}`,
      `Private User: ${userCount}`,
      `Group: ${groupCount}`,
      `Channel: ${channelCount}`,
      '',
      ...rows.slice(0, 30).map((r, i) =>
        `${i + 1}. ${r.title || r.id} (${r.type || 'group'}) [${r.id}]`
      )
    ]
    try {
      return await ctx.client.sendText(ctx.msg.chat.id, lines.join('\n'), { replyTo: ctx.msg.id })
    } catch {
      return ctx.msg.replyText(lines.join('\n'))
    }
  }
}

/** .cfdskip → daftar target yang dilewati otomatis; .cfdskip reset → kosongkan (coba kirim lagi ke semua). */
async function cfdSkipCommand(ctx) {
  const { self, rich, rawArgs } = ctx
  const arg = String(rawArgs || '').trim().toLowerCase()

  if (/^(reset|clear|hapus|kosong)/.test(arg)) {
    const n = clearUnsendable(self.id)
    return richInfo(rich, {
      title: 'DAFTAR SKIP OTOMATIS DIKOSONGKAN',
      icon: 'success',
      rows: [['database', 'Dihapus', `<b>${n}</b> target`]],
      quote: 'CFD berikutnya akan mencoba lagi semua group (yang gagal akan tercatat ulang otomatis).'
    })
  }

  const map = unsendableMap(self.id)
  const entries = Object.entries(map)
  const byCode = new Map()
  for (const [, row] of entries) byCode.set(row.code, (byCode.get(row.code) || 0) + 1)
  const rows = [...byCode.entries()].sort((a, b) => b[1] - a[1])
    .map(([code, n]) => ['warning', code, `<b>${n}</b> target${failureInfo(code)?.[0] ? `<br>${esc(failureInfo(code)[0])}` : ''}`])

  return richInfo(rich, {
    title: 'SKIP OTOMATIS CFD',
    icon: 'shield',
    rows: [['database', 'Total dilewati', `<b>${entries.length}</b> target`], ...rows],
    quote: `Target yang terbukti tidak bisa dikirimi (mis. CHAT_WRITE_FORBIDDEN) dilewati otomatis selama ${Math.round(UNSENDABLE_TTL_MS / 3600000)} jam supaya CFD lebih cepat & bersih. Kosongkan: <code>${esc(ctx.prefix || '.')}cfdskip reset</code>`
  })
}

export default function register({ registry }) {
  // Satu command CFD dengan pilihan format (group / user / channel / all)
  // bcfd tetap alias agar tidak putus, tapi tidak ditampilkan sebagai fitur terpisah
  registry.register(['cfd', 'bcfd'], runManualBroadcast, {
    description: 'CFD pilihan target + metode forward/copy. Progress real-time. Reply pesan sumber.',
    usage: '{prefix}cfd group|user|channel|all [forward|copy] (reply pesan)',
    emoji: 'rocket',
    category: 'Broadcast'
  })

  registry.register('setdelay', setBroadcastDelay, {
    description: 'Atur jeda antar-target CFD (detik). Default 1 detik.',
    usage: '{prefix}setdelay 2',
    emoji: 'time',
    category: 'Broadcast'
  })

  registry.register('addbl', addBlacklist, {
    description: 'Blacklist private user/group/channel agar dilewati CFD.',
    usage: '{prefix}addbl (di chat target)',
    emoji: 'lock',
    category: 'Broadcast'
  })

  registry.register(['unbl', 'delbl'], removeBlacklist, {
    description: 'Hapus target dari blacklist CFD.',
    usage: '{prefix}unbl (di chat target)',
    emoji: 'unlock',
    category: 'Broadcast'
  })

  registry.register(['listbl', 'blist'], listBlacklist, {
    description: 'Lihat blacklist CFD akun userbot ini.',
    usage: '{prefix}listbl',
    emoji: 'database',
    category: 'Broadcast'
  })

  registry.register(['cfdskip', 'skipcfd'], cfdSkipCommand, {
    description: 'Lihat / kosongkan daftar target yang dilewati otomatis CFD (CHAT_WRITE_FORBIDDEN dll).',
    usage: '{prefix}cfdskip • {prefix}cfdskip reset',
    emoji: 'shield',
    category: 'Broadcast'
  })

  // CFD AUTO GROUP — nonstop ke group sampai dihentikan
  registry.register(['autocfd', 'cfdauto', 'autofw'], setAutoForward, {
    description: 'CFD auto group: kirim nonstop ke group setiap N detik sampai di-stop. Reply pesan sumber.',
    usage: '{prefix}autocfd 30 (reply pesan) • {prefix}autocfd off',
    emoji: 'refresh',
    category: 'Broadcast'
  })

  readyHooks().set('broadcast-forward', async (...args) => {
    try {
      await ensureMongoReady()
      await hydrateBlacklistFromMongo()
    } catch (e) {
      console.warn('[broadcast] ready hydrate:', e?.message || e)
    }
    return resumeBroadcastState(...args)
  })

  // Hydrate segera saat module load (jangan tunggu userbot ready saja)
  setTimeout(() => {
    ensureMongoReady()
      .then(() => hydrateBlacklistFromMongo())
      .catch(() => {})
  }, 2500)
}
