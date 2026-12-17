import fs from 'node:fs'
import path from 'node:path'
import { Bot, InputFile } from 'grammy'
import { installInlinePremium } from './inline-premium.js'
import { InputMedia } from '@mtcute/node'
import { config } from '../config.js'
import { styleQris } from './helpers/pay-style.js'
import { createRichUI, premiumEmoji, premiumEmojiCatalog } from './helpers/rich-ui.js'
import { getMediaAction, normalizeMediaActionUrls } from './helpers/media-actions.js'
import { formatUptime } from './helpers/uptime.js'
import { ROLE_INFO, parseDuration, formatDuration, roleTitle, TRIAL_DAYS, TRIAL_MS, TRIAL_TITLE } from './access-manager.js'
import { authErrorCode } from './helpers/auth-error.js'
import {
  getRichPayload,
  setInlineMessageId,
  requestInlineStop,
  getInlineMessageId
} from './rich-bridge.js'
import { getQrisPending, consumeQrisPending } from './helpers/qris-pending.js'
import { getIdPending, consumeIdPending } from './helpers/id-pending.js'
import { getGuestInvocation, finishGuestInvocation } from './guest-bridge.js'
import {
  helpMediaBlock,
  helpAudioBlock,
  roleAccessHtml,
  roleAccessKeyboard,
  normalizeBotUsername
} from './helpers/presentation.js'
import { startRgbCycle, stopRgb, stopAllRgbForChat, recolorMarkup } from './helpers/rgb-buttons.js'
import {
  getDatabaseStatus,
  getPrefix,
  setPrefix,
  getUserbots
} from './database/__init__.js'
import * as mongoBackend from './mongo-backend.js'
import {
  checkUserJoined,
  forceJoinHtml,
  forceJoinKeyboard,
  addForceJoin,
  removeForceJoin,
  listForceJoin,
  hydrateForceJoinFromMongo
} from './force-join.js'

const HELP_PAGE_SIZE = 10
// Layout tombol MELINGKAR (formasi cincin / oval). Profil baris per jumlah item:
//   10 item -> 1-2-2-2-2-1, 9 -> 1-2-3-2-1, 8 -> 1-2-2-2-1, dst. (ujung sempit, tengah lebar)
// Lebar tombol mengikuti panjang label (baris di-align center oleh rich-ui.js), jadi label
// pendek = tombol pendek, label panjang = tombol panjang. Item yang labelnya paling pendek
// ditaruh di baris paling ujung (atas/bawah), yang paling panjang di tengah -> siluet membulat.
const RING_PROFILES = {
  1: [1], 2: [2], 3: [1, 2], 4: [1, 2, 1], 5: [1, 2, 2], 6: [1, 2, 2, 1],
  7: [1, 2, 3, 1], 8: [1, 2, 2, 2, 1], 9: [1, 2, 3, 2, 1], 10: [1, 2, 2, 2, 2, 1]
}
const RING_PAGE_SIZE = 10
const HELP_CAT_PAGE_SIZE = RING_PAGE_SIZE
const RING_KEEP_ORDER = String(process.env.RING_KEEP_ORDER || '').toLowerCase() !== 'false' // default: urutan asli (alfabet)
const RING_SINGLE_MIN = Number(process.env.RING_SINGLE_MIN) || 24 // lebar minimum tombol tunggal (agar tampak menjorok ke dalam)

// Label TIDAK dipotong / diganti. Tombol tunggal diberi spasi (figure space) kiri-kanan sampai
// lebar minimum supaya tampil menjorok ke dalam seperti contoh; kalau label kepanjangan,
// Telegram yang memotong tampilannya, teks aslinya tetap utuh.
function ringLabel(text, single) {
  const chars = [...String(text || '')]
  if (!single || chars.length >= RING_SINGLE_MIN) return chars.join('')
  const pad = '\u2007'.repeat(Math.ceil((RING_SINGLE_MIN - chars.length) / 2))
  return `${pad}${chars.join('')}${pad}`
}

// labelOf(item) => string ; build(item, originalIndex, label) => button
function ringRows(items, labelOf, build) {
  const n = items.length
  if (!n) return []
  const profile = RING_PROFILES[Math.min(n, RING_PAGE_SIZE)] || RING_PROFILES[RING_PAGE_SIZE]
  const entries = items.map((item, i) => ({ item, i, label: String(labelOf(item, i) || '') }))
  // slot per baris; urutan pengisian: baris terluar dulu
  const order = profile.map((_, r) => r)
    .sort((x, y) => Math.abs(y - (profile.length - 1) / 2) - Math.abs(x - (profile.length - 1) / 2))
  const rowsEntries = profile.map(() => [])
  if (RING_KEEP_ORDER) {
    let k = 0
    profile.forEach((size, r) => { for (let c = 0; c < size && k < n; c++) rowsEntries[r].push(entries[k++]) })
  } else {
    const sorted = [...entries].sort((x, y) => [...x.label].length - [...y.label].length || x.i - y.i)
    // baris ujung (1 tombol) -> label terpendek; baris tengah -> pasangkan panjang + pendek
    // supaya total lebar tiap baris seimbang dan tidak ada label yang terpotong.
    for (const r of order) {
      if (profile[r] !== 1) continue
      if (sorted.length) rowsEntries[r].push(sorted.shift())
    }
    for (const r of order) { // baris 3 tombol: ambil 3 label terpendek yang tersisa
      if (profile[r] < 3) continue
      for (let c = 0; c < profile[r] && sorted.length; c++) rowsEntries[r].push(sorted.shift())
    }
    for (const r of order) {
      if (profile[r] !== 2) continue
      for (let c = 0; c < 2 && sorted.length; c++) {
        rowsEntries[r].push(c % 2 === 0 ? sorted.pop() : sorted.shift())
      }
    }
    // dalam satu baris urutkan sesuai urutan asli supaya tetap alfabetis
    rowsEntries.forEach((row) => row.sort((x, y) => x.i - y.i))
  }
  return rowsEntries.filter((r) => r.length).map((row) => {
    return row.map((e) => build(e.item, e.i, ringLabel(e.label, row.length === 1)))
  })
}

function normalizeCategoryName(value = '') {
  const raw = String(value || '').trim()
  if (!raw) return 'Lainnya'
  return raw
}

function stripRichMediaTags(html = '', { keepAudio = false } = {}) {
  // Hapus video (dan opsional audio). Foto tetap agar thumbnail tidak hilang saat navigasi/edit.
  // keepAudio=true dipakai untuk inline/help beranda agar sound tetap tampil.
  let out = String(html || '')
    .replace(/<tg-slideshow>\s*(?:<video\b[\s\S]*?<\/video>\s*)+<\/tg-slideshow>/gi, '')
    .replace(/<figure\b[^>]*>\s*<video\b[\s\S]*?<\/video>[\s\S]*?<\/figure>/gi, '')
    .replace(/<video\b[^>]*>[\s\S]*?<\/video>/gi, '')
  if (!keepAudio) {
    out = out
      .replace(/<figure\b[^>]*>\s*<audio\b[\s\S]*?<\/audio>[\s\S]*?<\/figure>/gi, '')
      .replace(/<audio\b[^>]*>[\s\S]*?<\/audio>/gi, '')
  }
  return out
}





function groupModulesByCategory(registry) {
  const map = new Map()
  for (const mod of registry.modules()) {
    const cat = normalizeCategoryName(mod.category || mod.meta?.category || 'Lainnya')
    if (!map.has(cat)) map.set(cat, [])
    map.get(cat).push(mod)
  }
  // sort categories by name, modules by title
  const cats = [...map.entries()]
    .map(([name, modules]) => ({
      name,
      modules: modules.slice().sort((a, b) => String(a.title || a.name || '').localeCompare(String(b.title || b.name || ''))),
      count: modules.length
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return cats
}

function categoryIndexByName(registry, name = '') {
  const cats = groupModulesByCategory(registry)
  const target = normalizeCategoryName(name).toLowerCase()
  return cats.findIndex((c) => c.name.toLowerCase() === target)
}


const LOGIN_TIMEOUT_MS = 5 * 60 * 1000

// Generic Rich payload input. Selain HTML, teruskan juga media Bot API yang
// sudah memiliki file_id. Ini dibutuhkan BuildAuto untuk menggabungkan
// foto/video asli + Rich text dalam satu inline Rich Message.

function sanitizeCopyMarkup(markup) {
  if (!markup?.inline_keyboard) return markup
  const kb = markup.inline_keyboard.map((row) => (row || []).map((b) => {
    if (!b) return null
    const out = { ...b }
    if (out.copy_text) {
      const t = String(out.copy_text.text || '').trim().slice(0, 256)
      if (t.length < 1) {
        delete out.copy_text
        if (!out.url && !out.callback_data) return null
      } else {
        out.copy_text = { text: t }
      }
    }
    return out
  }).filter(Boolean)).filter((r) => r.length)
  return kb.length ? { inline_keyboard: kb } : undefined
}

function richPayloadInput(payload = {}) {
  const media = Array.isArray(payload?.media)
    ? payload.media.filter(Boolean).slice(0, 10)
    : []

  return {
    html: String(payload?.html || ''),
    ...(media.length ? { media } : {})
  }
}

// OWNER KHUSUS untuk notifikasi /bc dan backup script. Sengaja tidak memakai
// daftar developer agar archive/session tidak pernah terkirim ke akun lain.
const ROOT_OWNER_ID = Number(config.ownerId)
const SUBSCRIBERS_FILE = path.resolve(
  process.cwd(),
  './data/control-subscribers.json'
)
const OWNER_ARCHIVE_NAME = `${config.botName} Userbot.zip`
const MODULE_BROADCAST_PENDING_FILE = path.resolve(
  process.cwd(),
  './data/module-broadcast-pending.json'
)

// ---------------- SUBSCRIBER STORE (user yang pernah /start) ----------------
// Dual storage: JSON lokal (cache by mtime) + MongoDB koleksi `control_subscribers`.
// Mongo hanya mencatat PERTAMA KALI user start ($setOnInsert), sehingga setelah
// ganti server/panel semua user lama otomatis kembali dan owner tidak perlu
// meminta mereka /start ulang sebelum broadcast.
const SUBSCRIBERS_COLL = process.env.SUBSCRIBERS_MONGO_COLL || 'control_subscribers'
let subscriberCache = null
let subscriberSig = ''
let subscribersHydrated = false

function emptySubscriberStore() {
  return { version: 1, updatedAt: new Date().toISOString(), users: {} }
}

function subscriberFileSig() {
  try {
    const st = fs.statSync(SUBSCRIBERS_FILE)
    return `${st.mtimeMs}:${st.size}`
  } catch {
    return ''
  }
}

function readSubscriberStore() {
  const sig = subscriberFileSig()
  if (subscriberCache && sig === subscriberSig) return subscriberCache
  try {
    if (!sig) {
      subscriberCache = subscriberCache && !subscriberSig ? subscriberCache : emptySubscriberStore()
      subscriberSig = sig
      return subscriberCache
    }
    const raw = JSON.parse(fs.readFileSync(SUBSCRIBERS_FILE, 'utf8'))
    if (Array.isArray(raw)) {
      const users = {}
      for (const id of raw) {
        const n = Number(id || 0)
        if (n) users[String(n)] = { id: n }
      }
      subscriberCache = { version: 1, updatedAt: new Date().toISOString(), users }
    } else {
      subscriberCache = {
        version: 1,
        updatedAt: String(raw?.updatedAt || new Date().toISOString()),
        users: raw?.users && typeof raw.users === 'object' ? raw.users : {}
      }
    }
    subscriberSig = sig
    return subscriberCache
  } catch {
    // File korup: jangan menimpa; pakai cache lama bila ada.
    return subscriberCache || emptySubscriberStore()
  }
}

function writeSubscriberStore(data) {
  fs.mkdirSync(path.dirname(SUBSCRIBERS_FILE), { recursive: true })
  const tmp = `${SUBSCRIBERS_FILE}.tmp`
  const normalized = {
    version: 1,
    updatedAt: new Date().toISOString(),
    users: data?.users && typeof data.users === 'object' ? data.users : {}
  }
  try {
    if (fs.existsSync(SUBSCRIBERS_FILE)) fs.copyFileSync(SUBSCRIBERS_FILE, `${SUBSCRIBERS_FILE}.bak`)
  } catch {}
  fs.writeFileSync(tmp, JSON.stringify(normalized), {
    encoding: 'utf8',
    mode: 0o600
  })
  fs.renameSync(tmp, SUBSCRIBERS_FILE)
  try { fs.chmodSync(SUBSCRIBERS_FILE, 0o600) } catch {}
  subscriberCache = normalized
  subscriberSig = subscriberFileSig()
  return normalized
}

// Status Premium terakhir yang diketahui dari /start (Bot API user.is_premium). null = tidak diketahui.
export function getSubscriberPremium(id) {
  try {
    const row = readSubscriberStore()?.users?.[String(id)]
    return row && typeof row.isPremium === 'boolean' ? row.isPremium : null
  } catch { return null }
}

function subscriberMongoDoc(row = {}) {
  return {
    userId: String(row.id),
    id: Number(row.id),
    username: String(row.username || ''),
    firstName: String(row.firstName || ''),
    lastName: String(row.lastName || ''),
    languageCode: String(row.languageCode || ''),
    isPremium: Boolean(row.isPremium),
    firstStartedAt: String(row.firstStartedAt || new Date().toISOString()),
    lastStartedAt: String(row.lastStartedAt || new Date().toISOString()),
    startCount: Math.max(1, Number(row.startCount || 1)),
    source: String(row.source || 'start')
  }
}

/** Fire-and-forget. Tidak pernah memblokir /start walau Mongo lambat/mati. */
function backupSubscriberToMongo(row, isNew) {
  try {
    if (!row?.id || !mongoBackend.isEnabled?.()) return
    const doc = subscriberMongoDoc(row)
    Promise.resolve()
      .then(async () => {
        const created = await mongoBackend.insertIfMissing(SUBSCRIBERS_COLL, row.id, doc)
        if (!created && !isNew) {
          await mongoBackend.patch(SUBSCRIBERS_COLL, row.id, {
            username: doc.username,
            firstName: doc.firstName,
            lastName: doc.lastName,
            lastStartedAt: doc.lastStartedAt,
            startCount: doc.startCount
          })
        }
      })
      .catch((e) => console.warn(`[subscribers] mongo backup user=${row.id}: ${e?.message || e}`))
  } catch {}
}

function saveStartedUser(user = {}) {
  const id = Number(user?.id || 0)
  if (!id) return { row: null, isNew: false, total: 0 }

  const data = { ...readSubscriberStore(), users: { ...readSubscriberStore().users } }
  const key = String(id)
  const before = data.users[key] || null
  const now = new Date().toISOString()
  const row = {
    id,
    username: String(user?.username || before?.username || ''),
    firstName: String(user?.first_name || before?.firstName || ''),
    lastName: String(user?.last_name || before?.lastName || ''),
    languageCode: String(user?.language_code || before?.languageCode || ''),
    isPremium: Boolean(user?.is_premium ?? before?.isPremium ?? false),
    firstStartedAt: String(before?.firstStartedAt || now),
    lastStartedAt: now,
    startCount: Math.max(0, Number(before?.startCount || 0)) + 1
  }
  // User yang pernah memblokir lalu /start lagi → aktif kembali.
  data.users[key] = row
  const saved = writeSubscriberStore(data)
  backupSubscriberToMongo(row, !before)
  return {
    row,
    isNew: !before,
    total: Object.keys(saved.users).length
  }
}

function markSubscribersBlocked(ids = [], blocked = true) {
  if (!ids.length) return
  const store = readSubscriberStore()
  const users = { ...store.users }
  const now = new Date().toISOString()
  let changed = false
  for (const raw of ids) {
    const key = String(Number(raw || 0))
    const row = users[key]
    if (!row) continue
    if (blocked && !row.blocked) {
      users[key] = { ...row, blocked: true, blockedAt: now }
      changed = true
    } else if (!blocked && row.blocked) {
      const { blocked: _b, blockedAt: _t, ...rest } = row
      users[key] = rest
      changed = true
    }
  }
  if (changed) writeSubscriberStore({ users })
}

function startedUserIds({ includeBlocked = false } = {}) {
  const users = readSubscriberStore().users || {}
  const retry = includeBlocked || /^(1|true|yes)$/i.test(String(process.env.BROADCAST_RETRY_BLOCKED || ''))
  return Object.entries(users)
    .filter(([, row]) => retry || !row?.blocked)
    .map(([id]) => Number(id || 0))
    .filter(Boolean)
}

/**
 * Restore daftar user yang pernah /start dari Mongo → JSON lokal, lalu backfill
 * user lokal/userbot tersimpan yang belum ada di Mongo. Aman dipanggil berulang.
 */
export async function hydrateSubscribersFromMongo() {
  const result = { ok: false, fromMongo: 0, added: 0, pushed: 0, total: 0 }
  try {
    if (!mongoBackend.isEnabled?.()) return result
    if (!mongoBackend.isReady?.() && !(await mongoBackend.ensureReady?.())) return result

    const docs = await mongoBackend.all(SUBSCRIBERS_COLL)
    const store = readSubscriberStore()
    const users = { ...store.users }
    const remoteIds = new Set()
    let changed = false

    for (const doc of docs || []) {
      const id = Number(doc?.id || doc?.userId || doc?._id || 0)
      if (!id) continue
      remoteIds.add(String(id))
      const key = String(id)
      const local = users[key]
      if (!local) {
        users[key] = {
          id,
          username: String(doc.username || ''),
          firstName: String(doc.firstName || ''),
          lastName: String(doc.lastName || ''),
          languageCode: String(doc.languageCode || ''),
          isPremium: Boolean(doc.isPremium),
          firstStartedAt: String(doc.firstStartedAt || new Date().toISOString()),
          lastStartedAt: String(doc.lastStartedAt || doc.firstStartedAt || new Date().toISOString()),
          startCount: Math.max(1, Number(doc.startCount || 1))
        }
        result.added++
        changed = true
      } else if (doc.firstStartedAt && String(doc.firstStartedAt) < String(local.firstStartedAt || '9')) {
        users[key] = { ...local, firstStartedAt: String(doc.firstStartedAt) }
        changed = true
      }
    }
    result.fromMongo = remoteIds.size

    // Backfill: akun yang sudah punya userbot pasti pernah membuka bot kontrol.
    try {
      const saved = await getUserbots()
      const now = new Date().toISOString()
      for (const row of saved || []) {
        const id = Number(row?.user_id || 0)
        if (!id || users[String(id)]) continue
        users[String(id)] = {
          id,
          username: String(row?.username || ''),
          firstName: String(row?.display_name || ''),
          lastName: '',
          languageCode: '',
          isPremium: false,
          firstStartedAt: now,
          lastStartedAt: now,
          startCount: 1,
          source: 'backfill-userbot'
        }
        changed = true
      }
    } catch {}

    if (changed) writeSubscriberStore({ users })

    // Dorong yang belum ada di Mongo (first-start tetap dipertahankan).
    const missing = Object.values(users)
      .filter((row) => row?.id && !remoteIds.has(String(row.id)))
      .map((row) => ({ id: row.id, doc: subscriberMongoDoc(row) }))
    if (missing.length) {
      result.pushed = await mongoBackend.bulkInsertMissing(SUBSCRIBERS_COLL, missing)
    }

    result.total = Object.keys(users).length
    result.ok = true
    subscribersHydrated = true
    console.log(
      `[subscribers] hydrate mongo=${result.fromMongo} ditambah_lokal=${result.added} ` +
      `didorong_ke_mongo=${result.pushed} total=${result.total}`
    )
  } catch (e) {
    console.warn('[subscribers] hydrate:', e?.message || e)
  }
  return result
}

function subscriberStats() {
  const users = Object.values(readSubscriberStore().users || {})
  const blocked = users.filter((row) => row?.blocked).length
  return { total: users.length, blocked, active: users.length - blocked }
}

// ---------------- PURE NODE ZIP WRITER ----------------
// Backup lama membaca + deflate SEMUA file secara sinkron lalu Buffer.concat.
// Pada project besar itu memblokir event-loop, memakai RAM ratusan MB, dan bisa
// membuat userbot Telegram/WA kehilangan heartbeat. Writer ini memakai ZIP
// method STORE (tanpa kompresi) + streaming async: RAM konstan dan event-loop
// tetap mendapat kesempatan jalan selama /backup manual dibuat.
let CRC_TABLE = null
function crcTable() {
  if (CRC_TABLE) return CRC_TABLE
  CRC_TABLE = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
    }
    CRC_TABLE[n] = c >>> 0
  }
  return CRC_TABLE
}

function crc32Update(crc, buffer) {
  const table = crcTable()
  let c = crc >>> 0
  for (let i = 0; i < buffer.length; i++) {
    c = table[(c ^ buffer[i]) & 0xFF] ^ (c >>> 8)
  }
  return c >>> 0
}

function dosDateTime(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date()
  const year = Math.max(1980, d.getFullYear())
  const time = ((d.getHours() & 31) << 11) |
    ((d.getMinutes() & 63) << 5) |
    (Math.floor(d.getSeconds() / 2) & 31)
  const day = ((year - 1980) << 9) |
    (((d.getMonth() + 1) & 15) << 5) |
    (d.getDate() & 31)
  return { time, day }
}

function archiveSkip(rel = '', isDir = false) {
  const clean = String(rel || '').replaceAll('\\', '/').replace(/^\/+/, '')
  const first = clean.split('/')[0]
  const lower = clean.toLowerCase()
  if (!clean) return false
  if (clean === OWNER_ARCHIVE_NAME) return true
  if (['node_modules', '.git', '.cache', 'tmp', 'temp'].includes(first)) return true
  if (isDir && first === '.npm') return true

  // Cache media bisa membesar ratusan MB dan tidak diperlukan untuk restore bot.
  if (isDir && lower === 'data/papayang-cache') return true

  // Jangan masukkan archive lama ke archive baru (recursive growth).
  if (!isDir && /\.(?:zip|tar|tgz|gz|7z|rar)$/i.test(clean)) return true
  return false
}

async function collectProjectFiles(root) {
  const files = []
  const maxSingle = Math.max(
    1 * 1024 * 1024,
    Number(process.env.USERBOT_BACKUP_MAX_FILE_BYTES || 32 * 1024 * 1024)
  )

  async function walk(dir, relBase = '') {
    let names = []
    try {
      names = await fs.promises.readdir(dir)
    } catch {
      return
    }

    for (const name of names) {
      const full = path.join(dir, name)
      const rel = path.posix.join(relBase.replaceAll('\\', '/'), name)
      let st
      try { st = await fs.promises.lstat(full) } catch { continue }
      if (st.isSymbolicLink()) continue
      if (archiveSkip(rel, st.isDirectory())) continue
      if (st.isDirectory()) {
        await walk(full, rel)
      } else if (st.isFile()) {
        if (st.size > maxSingle) {
          console.warn(`[AUTO ARCHIVE] skip-large file=${rel} bytes=${st.size}`)
          continue
        }
        files.push({ full, rel, mtime: st.mtime, size: st.size })
      }
    }
  }

  await walk(root, '')
  return files
}

async function buildProjectZipToFile(root, outputPath) {
  const sourceFiles = await collectProjectFiles(root)
  if (sourceFiles.length > 0xFFFF) {
    throw new Error('BACKUP_TOO_MANY_FILES_FOR_ZIP32')
  }

  const maxTotal = Math.max(
    8 * 1024 * 1024,
    Number(process.env.USERBOT_BACKUP_MAX_TOTAL_BYTES || 256 * 1024 * 1024)
  )

  const out = await fs.promises.open(outputPath, 'w', 0o600)
  const centralRows = []
  let offset = 0
  let rawBytes = 0
  let fileCount = 0

  const write = async (buffer) => {
    if (!buffer?.length) return
    await out.write(buffer, 0, buffer.length, null)
    offset += buffer.length
  }

  try {
    for (const file of sourceFiles) {
      if (rawBytes + file.size > maxTotal) {
        console.warn(
          `[AUTO ARCHIVE] total-limit reached=${rawBytes} max=${maxTotal}; ` +
          `remaining files skipped`
        )
        break
      }

      const name = Buffer.from(file.rel.replaceAll('\\', '/'), 'utf8')
      const { time, day } = dosDateTime(file.mtime)
      const localOffset = offset

      // bit 3 = sizes/CRC follow in data descriptor, bit 11 = UTF-8.
      const flags = 0x0808
      const local = Buffer.alloc(30)
      local.writeUInt32LE(0x04034B50, 0)
      local.writeUInt16LE(20, 4)
      local.writeUInt16LE(flags, 6)
      local.writeUInt16LE(0, 8) // STORE, no compression -> CPU ringan
      local.writeUInt16LE(time, 10)
      local.writeUInt16LE(day, 12)
      local.writeUInt32LE(0, 14)
      local.writeUInt32LE(0, 18)
      local.writeUInt32LE(0, 22)
      local.writeUInt16LE(name.length, 26)
      local.writeUInt16LE(0, 28)
      await write(local)
      await write(name)

      let crcState = 0xFFFFFFFF
      let size = 0
      const stream = fs.createReadStream(file.full, { highWaterMark: 256 * 1024 })
      for await (const chunk of stream) {
        crcState = crc32Update(crcState, chunk)
        size += chunk.length
        await write(chunk)
        // Yield eksplisit supaya update Telegram/WA tidak kelaparan saat backup.
        await new Promise((resolve) => setImmediate(resolve))
      }

      if (size > 0xFFFFFFFF || localOffset > 0xFFFFFFFF) {
        throw new Error('BACKUP_TOO_LARGE_FOR_ZIP32')
      }

      const crc = (crcState ^ 0xFFFFFFFF) >>> 0
      const descriptor = Buffer.alloc(16)
      descriptor.writeUInt32LE(0x08074B50, 0)
      descriptor.writeUInt32LE(crc, 4)
      descriptor.writeUInt32LE(size >>> 0, 8)
      descriptor.writeUInt32LE(size >>> 0, 12)
      await write(descriptor)

      centralRows.push({
        name,
        flags,
        time,
        day,
        crc,
        size,
        localOffset
      })
      rawBytes += size
      fileCount++
    }

    const centralOffset = offset
    for (const row of centralRows) {
      const central = Buffer.alloc(46)
      central.writeUInt32LE(0x02014B50, 0)
      central.writeUInt16LE(0x0314, 4)
      central.writeUInt16LE(20, 6)
      central.writeUInt16LE(row.flags, 8)
      central.writeUInt16LE(0, 10)
      central.writeUInt16LE(row.time, 12)
      central.writeUInt16LE(row.day, 14)
      central.writeUInt32LE(row.crc, 16)
      central.writeUInt32LE(row.size >>> 0, 20)
      central.writeUInt32LE(row.size >>> 0, 24)
      central.writeUInt16LE(row.name.length, 28)
      central.writeUInt16LE(0, 30)
      central.writeUInt16LE(0, 32)
      central.writeUInt16LE(0, 34)
      central.writeUInt16LE(0, 36)
      central.writeUInt32LE(0, 38)
      central.writeUInt32LE(row.localOffset >>> 0, 42)
      await write(central)
      await write(row.name)
    }

    const centralSize = offset - centralOffset
    if (centralOffset > 0xFFFFFFFF || centralSize > 0xFFFFFFFF) {
      throw new Error('BACKUP_TOO_LARGE_FOR_ZIP32')
    }

    const end = Buffer.alloc(22)
    end.writeUInt32LE(0x06054B50, 0)
    end.writeUInt16LE(0, 4)
    end.writeUInt16LE(0, 6)
    end.writeUInt16LE(fileCount, 8)
    end.writeUInt16LE(fileCount, 10)
    end.writeUInt32LE(centralSize >>> 0, 12)
    end.writeUInt32LE(centralOffset >>> 0, 16)
    end.writeUInt16LE(0, 20)
    await write(end)

    await out.sync()
    return {
      fileCount,
      rawBytes,
      zipBytes: offset
    }
  } finally {
    await out.close().catch(() => {})
  }
}

function maskPhone(phone = '') {
  const value = String(phone || '')
  if (value.length < 7) return '***'
  return `${value.slice(0, 4)}***${value.slice(-3)}`
}


// ─── Free Trial 3 hari + harga akses (pola Celine Veyra) ───
const TRIAL_FILE = path.resolve(process.cwd(), 'data', 'free-trial-claims.json')

const ACCESS_PRICES = Object.freeze({
  // Updated: tanpa tangan_kanan & ceo; admin = 15.000
  premium: 4_000,
  seller: 7_000,
  admin: 15_000,
  owner: 19_000
})

const ACCESS_ROLE_ORDER = ['premium', 'seller', 'admin', 'owner']

function accessRoleLabel(role) {
  const map = {
    premium: 'Premium',
    seller: 'Seles',
    admin: 'Admin',
    owner: 'Owner'
  }
  return map[role] || roleTitle(role) || String(role)
}

function formatRupiah(n) {
  try {
    return 'Rp' + Number(n || 0).toLocaleString('id-ID')
  } catch (_) {
    return 'Rp' + String(n || 0)
  }
}

function readTrialClaims() {
  try {
    if (!fs.existsSync(TRIAL_FILE)) return {}
    const raw = JSON.parse(fs.readFileSync(TRIAL_FILE, 'utf8') || '{}')
    return raw && typeof raw === 'object' ? raw : {}
  } catch (_) {
    return {}
  }
}

function writeTrialClaims(data) {
  try {
    fs.mkdirSync(path.dirname(TRIAL_FILE), { recursive: true })
    fs.writeFileSync(TRIAL_FILE, JSON.stringify(data || {}, null, 2))
  } catch (e) {
    console.error('[trial] write failed:', e.message)
  }
  // Mirror ke MongoDB Atlas jika tersedia
  if (mongoBackend.isReady()) {
    for (const [id, rec] of Object.entries(data || {})) {
      mongoBackend.upsert('free_trial', id, rec && typeof rec === 'object' ? rec : { data: rec }).catch(() => {})
    }
  }
}

/** Hydrate claim trial dari Mongo (panggil setelah mongo.connect) */
export async function hydrateTrialFromMongo() {
  if (!mongoBackend.isReady()) return 0
  try {
    const obj = await mongoBackend.loadAsObject('free_trial')
    const keys = Object.keys(obj || {})
    if (!keys.length) return 0
    const local = readTrialClaims()
    const merged = { ...local }
    for (const id of keys) {
      const rec = obj[id]
      if (rec && typeof rec === 'object' && rec.claimedAt) {
        merged[id] = rec
      }
    }
    try {
      fs.mkdirSync(path.dirname(TRIAL_FILE), { recursive: true })
      fs.writeFileSync(TRIAL_FILE, JSON.stringify(merged, null, 2))
    } catch (_) {}
    console.log('[trial] hydrate from mongo:', keys.length, 'entry')
    return keys.length
  } catch (e) {
    console.error('[trial] hydrate:', e?.message || e)
    return 0
  }
}

// Re-export force-join hydrate for boot
export { hydrateForceJoinFromMongo }

function hasClaimedTrial(userId) {
  // Sekali seumur hidup: selama claimedAt ada, tidak boleh claim lagi
  // (meski role trial sudah expired / dihapus).
  const id = String(Number(userId || 0))
  if (!id || id === '0') return false
  const all = readTrialClaims()
  return Boolean(all[id] && all[id].claimedAt)
}

function markTrialClaimed(userId, meta = {}) {
  const id = String(Number(userId || 0))
  if (!id || id === '0') return false
  const all = readTrialClaims()
  // Jangan overwrite claim lama (proteksi double-claim)
  if (all[id] && all[id].claimedAt) {
    return false
  }
  all[id] = {
    claimedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + TRIAL_MS).toISOString(),
    source: 'trial',
    isTrial: true,
    lifetime: true,
    ...meta
  }
  writeTrialClaims(all)
  return true
}

/** Label role untuk tampilan /start & /help — trial = "Free Trial" */
function displayRoleTitle(accessInfo) {
  if (!accessInfo) return 'BELUM AKTIF'
  const isTrial = accessInfo.isTrial || String(accessInfo.source || '').toLowerCase() === 'trial' ||
    String(accessInfo.title || '').toLowerCase().includes('trial')
  if (isTrial) return accessInfo.active ? TRIAL_TITLE : `${TRIAL_TITLE} (Habis)`
  if (!accessInfo.active) return 'BELUM AKTIF'
  return roleTitle(accessInfo.role) || accessInfo.title || 'USER'
}

/** Judul role untuk daftar owner: trial selalu "Akses Trial", bukan PREMIUM. */
function accessTitleOf(row) {
  if (!row) return 'NONE'
  return (row.isTrial || String(row.source || '').toLowerCase() === 'trial') ? TRIAL_TITLE : roleTitle(row.role)
}

function fmtRemain(ms) {
  const m = Math.max(0, Math.floor(Number(ms || 0) / 60_000))
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60
  return d ? `${d}h ${h}j` : (h ? `${h}j ${mm}m` : `${mm}m`)
}

/** Data user yang claim trial (untuk panel owner). */
function trialOwnerHtml(access, esc) {
  const claims = readTrialClaims()
  const ids = new Set(Object.keys(claims))
  for (const row of access?.list?.({ includeExpired: true }) || []) {
    if (row?.isTrial && row.userId) ids.add(String(row.userId))
  }
  const fmt = (v) => v ? new Date(v).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) : '-'
  const rows = [...ids].map((id) => {
    const c = claims[id] || {}
    const acc = access?.get?.(Number(id))
    let status = 'HABIS'
    let until = c.expiresAt ? Date.parse(c.expiresAt) : 0
    if (acc?.isTrial) {
      until = acc.expiresAt || until
      status = acc.active ? `AKTIF • sisa ${fmtRemain(acc.remainingMs)}` : 'HABIS'
    } else if (acc?.active) {
      status = `UPGRADE → ${roleTitle(acc.role)}`
    }
    return { id, c, acc, status, until, claimedAt: Date.parse(c.claimedAt || '') || Number(acc?.trialStartedAt || 0) || 0 }
  }).sort((a, b) => b.claimedAt - a.claimedAt)
  const body = rows.slice(0, 40).map((r, i) => {
    const uname = r.c.username || r.acc?.username
    const who = uname ? `@${esc(uname)}` : esc(r.c.displayName || r.acc?.displayName || r.id)
    const role = r.acc?.isTrial || !r.acc?.active ? TRIAL_TITLE : roleTitle(r.acc.role)
    return `<tr><th>${premiumEmoji(i % 2 ? 'star' : 'user')} ${i + 1}</th><td><b>${who}</b> • <code>${r.id}</code><br>Role: <b>${esc(role)}</b> • ${esc(r.status)}<br>Claim: ${esc(fmt(r.claimedAt))}<br>Berakhir: ${esc(fmt(r.until))}</td></tr>`
  }).join('') || `<tr><th>${premiumEmoji('info')} Data</th><td>Belum ada yang claim trial.</td></tr>`
  const aktif = rows.filter((r) => r.acc?.isTrial && r.acc.active).length
  return `
<h2>${premiumEmoji('time')} DATA CLAIM AKSES TRIAL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('group')} Total Claim</th><td><b>${rows.length}</b></td></tr>
<tr><th>${premiumEmoji('check')} Trial Aktif</th><td><b>${aktif}</b></td></tr>
<tr><th>${premiumEmoji('cancel')} Habis</th><td><b>${rows.filter((r) => r.status === 'HABIS').length}</b></td></tr>
</table>
<table bordered striped>${body}</table>
<blockquote>${premiumEmoji('info')} Role claim trial = <b>${TRIAL_TITLE}</b> (bukan Premium). 1x claim seumur hidup, ${TRIAL_DAYS} hari.</blockquote>`
}

function homeKeyboard(ui, { online = false, saved = false, owner = false, hasAccess = false, canClaimTrial = true } = {}) {
  const rows = []

  if (online) {
    rows.push([
      ui.button('Userbot Saya', { callbackData: 'ubot:status', style: 'primary', emoji: 'user' }),
      ui.button('Restart', { callbackData: 'ubot:restart', style: 'success', emoji: 'rocket' })
    ])
    rows.push([
      ui.button('Hapus Userbot', { callbackData: 'ubot:delete', style: 'danger', emoji: 'cancel' })
    ])
  } else if (saved) {
    rows.push([
      ui.button('Auto Reconnect Aktif', { callbackData: 'ui:home', style: 'success', emoji: 'refresh' }),
      ui.button('Status Saya', { callbackData: 'ubot:status', style: 'primary', emoji: 'status' })
    ])
    rows.push([
      ui.button('Hapus Data Userbot', { callbackData: 'ubot:delete', style: 'danger', emoji: 'cancel' })
    ])
  } else {
    rows.push([
      ui.button('Buat Userbot', { callbackData: 'ubot:create', style: 'success', emoji: 'rocket' })
    ])
  }

  // Claim trial (hijau) + Beli akses — di rich message /start (bukan reply keyboard)
  const accessRow = []
  if (canClaimTrial && !hasAccess) {
    accessRow.push(ui.button('Claim Akses Trial 3 Hari', {
      callbackData: 'ui:claim_trial',
      style: 'success',
      emoji: 'check'
    }))
  }
  accessRow.push(ui.button('Beli Akses Ubot', {
    callbackData: 'ui:beli_akses',
    style: 'primary',
    emoji: 'shop'
  }))
  if (accessRow.length) rows.push(accessRow)

  rows.push([
    ui.button('Help Modules', { callbackData: 'ui:help:0', style: 'primary', emoji: 'module' }),
    ui.button('Status', { callbackData: 'ui:status', style: 'primary', emoji: 'status' })
  ])

  if (owner) {
    rows.push([
      ui.button('List Userbot', { callbackData: 'ubot:list', style: 'primary', emoji: 'group' }),
      ui.button('Database', { callbackData: 'ui:dbstatus', style: 'primary', emoji: 'chart' })
    ])
    rows.push([
      ui.button('ROLE USERBOT', { callbackData: 'ui:roles', style: 'success', emoji: 'admin' }),
      ui.button('Owner Panel', { callbackData: 'ui:owner_panel', style: 'danger', emoji: 'admin' })
    ])
  }

  rows.push([
    ui.button('DEVELOPER', {
      url: config.developerUrl,
      style: 'primary',
      emoji: 'admin'
    }),
    ui.button('CHANNEL', {
      url: config.channelUrl,
      style: 'success',
      emoji: 'rocket'
    })
  ])

  rows.push([
    ui.button('Refresh Home', { callbackData: 'ui:home', style: 'primary', emoji: 'sparkle' })
  ])

  return { inline_keyboard: rows }
}

function homeHtml(manager, registry, {
  viewerId = 0,
  online = false,
  saved = false,
  accessInfo = null,
  prefix = config.defaultPrefix,
  viewerName = 'Telegram User',
  viewerUsername = ''
} = {}) {
  const totalOnline = manager.list().length
  const modules = registry.modules().length
  const cats = groupModulesByCategory(registry)
  const totalFeatures = allMenuRows(registry).length
  const personal = online ? 'AKTIF' : (saved ? 'AUTO RECONNECT • MENUNGGU ONLINE' : 'BELUM TERHUBUNG')
  const title = displayRoleTitle(accessInfo)
  const expiry = accessInfo?.permanent
    ? 'PERMANEN'
    : (accessInfo?.expiresAt ? new Date(accessInfo.expiresAt).toLocaleString('id-ID', { timeZone: config.timezone }) : '-')
  const personalNote = online
    ? 'Command diproses akun userbot Anda; output Rich dikirim lewat Guest Chat Mode.'
    : saved
      ? 'Session sudah tersimpan dan direconnect otomatis di background. Tidak perlu menekan tombol restart.'
      : 'Tekan Buat Userbot untuk menghubungkan akun Telegram Anda sendiri.'

  return `
<h2>${premiumEmoji('rocket')} ${allMenuEsc(config.botName)} USERBOT PREMIUM</h2>
<p>${premiumEmoji('sparkle')} Satu bot control dapat menjalankan userbot masing-masing user secara terpisah.</p>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Nama</th><td><b>${viewerName}</b></td></tr>
<tr><th>${premiumEmoji('tag')} Username</th><td>${viewerUsername ? `<b>@${viewerUsername}</b>` : '<b>-</b>'}</td></tr>
<tr><th>${premiumEmoji('id')} ID Anda</th><td><code>${viewerId}</code></td></tr>
<tr><th>${premiumEmoji('user')} Userbot Anda</th><td><b>${personal}</b></td></tr>
<tr><th>${premiumEmoji('star')} Title</th><td><b>${title}</b></td></tr>
<tr><th>${premiumEmoji('time')} Expired</th><td><b>${expiry}</b></td></tr>
<tr><th>${premiumEmoji('status')} Total Online</th><td><b>${totalOnline}</b> userbot</td></tr>
<tr><th>${premiumEmoji('module')} Modules</th><td><b>${modules}</b> aktif</td></tr>
<tr><th>${premiumEmoji('database')} Kategori</th><td><b>${cats.length}</b></td></tr>
<tr><th>${premiumEmoji('rocket')} Total Fitur</th><td><b>${totalFeatures}</b> command</td></tr>
<tr><th>${premiumEmoji('tag')} Prefix Anda</th><td><code>${prefix}</code></td></tr>
</table>
<blockquote>${premiumEmoji('info')} ${personalNote}</blockquote>
<details><summary>${premiumEmoji('module')} Sistem Module Otomatis</summary>
<p>Isi file <code>PyroUbot/modules/nama.js</code>. File module yang aktif otomatis masuk Help dan berjalan pada semua userbot yang terhubung.</p>
</details>`
}

function statusHtml(manager, registry) {
  const list = manager.list()
  const db = getDatabaseStatus()
  const dbLabel = 'JSON LOCAL • ONLINE'
  const dbNote = 'Session, prefix, vars, dan data userbot disimpan langsung ke file JSON lokal.'

  return `
<h2>${premiumEmoji('status')} RUNTIME STATUS</h2>
<table bordered striped>
<tr><th>${premiumEmoji('check')} Control Bot</th><td><b>ONLINE</b></td></tr>
<tr><th>${premiumEmoji('user')} Userbot Online</th><td><b>${list.length}</b></td></tr>
<tr><th>${premiumEmoji('module')} Module Aktif</th><td><b>${registry.modules().length}</b></td></tr>
<tr><th>${premiumEmoji('status')} Database</th><td><b>${dbLabel}</b></td></tr>
<tr><th>${premiumEmoji('time')} Uptime</th><td><b>${formatUptime(process.uptime() * 1000)}</b></td></tr>
<tr><th>${premiumEmoji('chart')} Node</th><td><code>${process.version}</code></td></tr>
</table>
<blockquote>${premiumEmoji('info')} ${dbNote}</blockquote>`
}

function helpButtonEmoji(moduleMeta = {}, index = 0) {
  const text = `${moduleMeta?.title || ''} ${moduleMeta?.category || ''} ${moduleMeta?.name || ''}`.toLowerCase()
  if (/(admin|owner|group|role|panel|cpanel)/.test(text)) return 'admin'
  if (/(ai|image|foto|photo|anime|waifu|loli|edit)/.test(text)) return 'star'
  if (/(music|audio|voice|tts|play|video|tiktok|ig)/.test(text)) return 'rocket'
  if (/(info|cek|search|data|kode|limit|jadwal)/.test(text)) return 'chart'
  if (/(broadcast|bc|send|forward|notes|done|proses)/.test(text)) return 'check'
  return ['module', 'sparkle', 'rocket', 'star'][Math.abs(Number(index) || 0) % 4]
}

function helpButtonStyle(index = 0) {
  return Number(index) % 2 === 0 ? 'primary' : 'success'
}

// Ikon tombol ikut berganti tiap frame RGB (seperti di video referensi).
const RGB_ICON_POOL = [
  'sparkle', 'rocket', 'star', 'glow', 'fire2', 'starbtn', 'idea', 'effect',
  'candy', 'moon', 'mushroom', 'puzzle', 'alien', 'ghost', 'gift_top', 'medal'
]
function rgbIcon(base, frame = 0, salt = 0) {
  if (!frame || !config.rgbIcons) return base
  return RGB_ICON_POOL[(Number(frame) + Number(salt) * 3) % RGB_ICON_POOL.length]
}

let _rgbIconIds = null
function rgbIconIds() {
  if (_rgbIconIds) return _rgbIconIds
  try {
    const cat = premiumEmojiCatalog()
    _rgbIconIds = RGB_ICON_POOL.map((k) => cat[k]?.id).filter(Boolean)
  } catch { _rgbIconIds = [] }
  return _rgbIconIds
}

// Help userbot (callback `ih:` / inline / guest): animasikan SEMUA tombol markup apa pun.
const helpInlinePending = new Map() // userId -> { html, markup, ts }
function startHelpRgb(ui, { inlineMessageId = '', chatId = 0, messageId = 0, ownerId = 0, html = '', markup } = {}) {
  if (!config.rgbButtons) return false
  if (!markup?.inline_keyboard?.length) return false
  if (!inlineMessageId && !(Number(chatId) && Number(messageId))) return false
  const iconIds = config.rgbIcons ? rgbIconIds() : []
  const started = startRgbCycle({
    ui,
    chatId: Number(chatId) || 0,
    messageId: Number(messageId) || 0,
    inlineMessageId: String(inlineMessageId || ''),
    ownerId: Number(ownerId) || 0,
    html,
    buildMarkup: (style, frame) => recolorMarkup(markup, style, frame, iconIds),
    styles: config.rgbStyles?.length ? config.rgbStyles : ['primary', 'success', 'danger'],
    delayMs: config.rgbDelayMs || 3500,
    groupDelayMs: config.rgbGroupDelayMs || 3500,
    waveSteps: config.rgbWaveSteps,
    waveStepMs: config.rgbWaveStepMs,
    maxCycles: config.rgbMaxCycles ?? 40,
    startDelayMs: config.rgbStartDelayMs || 3000 // diam 3 dtk lalu RGB otomatis
  })
  if (started) console.log(`[RGB] mulai ${inlineMessageId ? 'inline' : `chat=${chatId} msg=${messageId}`} owner=${ownerId}`)
  return started
}

/** RGB untuk tombol control bot (home / start notify). Saklar: CONTROL_RGB_BUTTONS. */
function startControlRgb(ui, { inlineMessageId = '', chatId = 0, messageId = 0, ownerId = 0, html = '', markup, skipCredits = false, startDelayMs = 0 } = {}) {
  if (!config.controlRgbButtons) return false
  if (!markup?.inline_keyboard?.length) return false
  if (!inlineMessageId && !(Number(chatId) && Number(messageId))) return false
  const iconIds = config.rgbIcons ? rgbIconIds() : []
  const delay = config.controlRgbDelayMs || 3000
  const started = startRgbCycle({
    ui,
    chatId: Number(chatId) || 0,
    messageId: Number(messageId) || 0,
    inlineMessageId: String(inlineMessageId || ''),
    ownerId: Number(ownerId) || 0,
    html,
    buildMarkup: (style, frame) => recolorMarkup(markup, style, frame, iconIds),
    styles: config.rgbStyles?.length ? config.rgbStyles : ['primary', 'success', 'danger'],
    delayMs: delay,
    groupDelayMs: Math.max(delay, config.rgbGroupDelayMs || 3500),
    waveSteps: config.rgbWaveSteps,
    waveStepMs: config.rgbWaveStepMs,
    maxCycles: config.rgbMaxCycles ?? 40,
    skipCredits,
    startDelayMs
  })
  if (started) console.log(`[CONTROL RGB] mulai chat=${chatId} msg=${messageId} delay=${delay}ms`)
  return started
}

function extractMsgId(result) {
  return Number(
    result?.message_id ||
    result?.messageId ||
    result?.result?.message_id ||
    result?.message?.message_id ||
    0
  )
}



function categoryHelpPage(
  registry,
  page = 0,
  prefix = config.defaultPrefix,
  {
    viewerId = 0,
    viewerUsername = '',
    userbotUsername = '',
    role = 'USER'
  } = {}
) {
  const cats = groupModulesByCategory(registry)
  const totalFeatures = allMenuRows(registry).length
  const CAT_PAGE_SIZE = HELP_CAT_PAGE_SIZE
  const totalPages = Math.max(1, Math.ceil(cats.length / CAT_PAGE_SIZE))
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1))
  const start = safePage * CAT_PAGE_SIZE
  const current = cats.slice(start, start + CAT_PAGE_SIZE)

  // photoOnly: true → stabil saat navigasi/edit (hindari RICH_MESSAGE_VIDEO_NO_MEDIA_FOUND)
  // Video hanya dipakai di halaman 0 jika ada HELP_VIDEO dan tidak ada foto.
  // Thumbnail: foto HELP_PHOTO_* (video dikosongkan). Audio tetap di setiap halaman.
  const media = helpMediaBlock({
    videos: [],
    photos: config.helpPhotos
  }, {
    photoOnly: true,
    preferPhoto: true,
    allowVideo: false
  })
  const audio = helpAudioBlock(config.helpAudio)

  const safeUbot = String(userbotUsername || '').replace(/^@/, '')
  const safeViewer = String(viewerUsername || safeUbot || '').replace(/^@/, '')
  const pfx = String(prefix ?? '')
  const pfxLabel = allMenuEsc(prefixLabel(pfx))

  const html = `
${media}

<h1>${premiumEmoji('star')} ${allMenuEsc(config.botName)} USERBOT</h1>
<p><b>Premium Rich Command Center</b> • Kategori Hierarkis • Guest Chat</p>

<blockquote>${premiumEmoji('sparkle')} Pilih <b>kategori</b> di bawah. Setiap kategori berisi fitur terkait. Buka kategori untuk melihat daftar command.</blockquote>

<hr>

<h2>${premiumEmoji('chart')} SYSTEM OVERVIEW</h2>
<table bordered striped>
<tr><th>${premiumEmoji('check')} Status</th><td><b>ONLINE • READY</b></td></tr>
<tr><th>${premiumEmoji('code')} Prefix</th><td><code>${pfxLabel}</code></td></tr>
<tr><th>${premiumEmoji('module')} Kategori</th><td><b>${cats.length}</b></td></tr>
<tr><th>${premiumEmoji('database')} Module Aktif</th><td><b>${registry.modules().length}</b></td></tr>
<tr><th>${premiumEmoji('rocket')} Total Fitur</th><td><b>${totalFeatures}</b> command</td></tr>
<tr><th>${premiumEmoji('menu')} Halaman</th><td><b>${safePage + 1}</b> / <b>${totalPages}</b></td></tr>
<tr><th>${premiumEmoji('user')} Role</th><td><b>${allMenuEsc(role || 'USER')}</b></td></tr>
<tr><th>${premiumEmoji('tag')} Userbot</th><td>${safeUbot ? `<b>@${allMenuEsc(safeUbot)}</b>` : '<b>-</b>'}</td></tr>
</table>

${audio}

<hr>

<h2>${premiumEmoji('sparkle')} PILIH KATEGORI</h2>
<p>Tekan tombol kategori untuk membuka daftar fitur di dalamnya. Navigasi dengan panah halaman.</p>
`

  return {
    html,
    page: safePage,
    totalPages,
    start,
    current,
    cats,
    totalFeatures,
    modules: registry.modules()
  }
}

function categoryModulesPage(
  registry,
  categoryName = '',
  page = 0,
  prefix = config.defaultPrefix,
  {
    viewerId = 0,
    viewerUsername = '',
    userbotUsername = '',
    role = 'USER'
  } = {}
) {
  const cats = groupModulesByCategory(registry)
  const cat = cats.find((c) => c.name.toLowerCase() === normalizeCategoryName(categoryName).toLowerCase())
    || { name: normalizeCategoryName(categoryName), modules: [], count: 0 }

  const MOD_PAGE_SIZE = RING_PAGE_SIZE
  const totalPages = Math.max(1, Math.ceil(cat.modules.length / MOD_PAGE_SIZE))
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1))
  const start = safePage * MOD_PAGE_SIZE
  const current = cat.modules.slice(start, start + MOD_PAGE_SIZE)

  const safeUbot = String(userbotUsername || '').replace(/^@/, '')
  const pfx = String(prefix ?? '')
  const pfxLabel = allMenuEsc(prefixLabel(pfx))

  const media = helpMediaBlock({
    videos: [],
    photos: config.helpPhotos
  }, { photoOnly: true, preferPhoto: true, allowVideo: false })
  const audio = helpAudioBlock(config.helpAudio)

  const html = `
${media}
<h1>${premiumEmoji('module')} ${allMenuEsc(cat.name)}</h1>
<p>${premiumEmoji('sparkle')} <b>${cat.count}</b> fitur dalam kategori ini • Halaman <b>${safePage + 1}</b>/<b>${totalPages}</b></p>

<table bordered striped>
<tr><th>${premiumEmoji('code')} Prefix</th><td><code>${pfxLabel}</code></td></tr>
<tr><th>${premiumEmoji('user')} Userbot</th><td>${safeUbot ? `<b>@${allMenuEsc(safeUbot)}</b>` : '<b>-</b>'}</td></tr>
<tr><th>${premiumEmoji('admin')} Role</th><td><b>${allMenuEsc(role || 'USER')}</b></td></tr>
</table>

<hr>
<p>Pilih fitur di tombol bawah untuk melihat command, alias, dan cara pakai.</p>
${audio}
`

  return {
    html,
    page: safePage,
    totalPages,
    start,
    current,
    categoryName: cat.name,
    cat,
    modules: cat.modules
  }
}

function categoryHelpKeyboard(ui, registry, page = 0, forceStyle = null, frame = 0) {
  const data = categoryHelpPage(registry, page)
  const rows = []
  // forceStyle: used by RGB animator so ALL buttons share one color per frame (stable, no flicker)
  const catStyle = forceStyle || 'primary'
  const navDanger = forceStyle || 'danger'
  const navPrimary = forceStyle || 'primary'
  const navSuccess = forceStyle || 'success'

  // Layout melingkar 1-2-2-2-2-1 (10 kategori per halaman)
  rows.push(...ringRows(data.current, (cat) => `${cat.name}${cat.count ? ` (${cat.count})` : ''}`, (cat, j, label) => {
    // encode category index in callback for stability
    const catIdx = data.start + j
    return ui.button(label, {
      callbackData: `ui:cat:${catIdx}:0`,
      style: catStyle,
      emoji: rgbIcon(helpButtonEmoji({ category: cat.name, title: cat.name }, catIdx), frame, j)
    })
  }))

  rows.push([
    ui.button('‹', {
      callbackData: `ui:help:${Math.max(0, data.page - 1)}`,
      style: navDanger,
      emoji: 'previous'
    }),
    ui.button(`${data.page + 1}/${data.totalPages}`, {
      callbackData: `ui:help:${data.page}`,
      style: navPrimary,
      emoji: rgbIcon('menu', frame, 7)
    }),
    ui.button('›', {
      callbackData: `ui:help:${Math.min(data.totalPages - 1, data.page + 1)}`,
      style: navSuccess,
      emoji: 'next'
    })
  ])

  rows.push([
    ui.button('Kembali Ke Page Awal', { callbackData: 'ui:help:0', style: navSuccess, emoji: rgbIcon('module', frame, 9) })
  ])

  return { inline_keyboard: rows }
}

function categoryModulesKeyboard(ui, registry, categoryName, page = 0, forceStyle = null, frame = 0) {
  const data = categoryModulesPage(registry, categoryName, page)
  const cats = groupModulesByCategory(registry)
  const catIdx = cats.findIndex((c) => c.name === data.categoryName)
  const rows = []
  const modStyle = forceStyle || 'primary'
  const navDanger = forceStyle || 'danger'
  const navPrimary = forceStyle || 'primary'
  const navSuccess = forceStyle || 'success'

  const allMods = registry.modules()
  rows.push(...ringRows(data.current, (mod) => String(mod.title || mod.name || 'Module'), (mod, j, label) => {
    // find absolute module index in registry
    const absIdx = allMods.findIndex((m) => m.key === mod.key || m.name === mod.name)
    return ui.button(label, {
      callbackData: `ui:module:${absIdx >= 0 ? absIdx : 0}:${Math.max(0, catIdx)}:${Math.max(0, data.page)}`,
      style: modStyle,
      emoji: rgbIcon(helpButtonEmoji(mod, j), frame, j)
    })
  }))

  rows.push([
    ui.button('‹', {
      callbackData: `ui:cat:${Math.max(0, catIdx)}:${Math.max(0, data.page - 1)}`,
      style: navDanger,
      emoji: 'previous'
    }),
    ui.button(`${data.page + 1}/${data.totalPages}`, {
      callbackData: `ui:cat:${Math.max(0, catIdx)}:${data.page}`,
      style: navPrimary,
      emoji: rgbIcon('menu', frame, 7)
    }),
    ui.button('›', {
      callbackData: `ui:cat:${Math.max(0, catIdx)}:${Math.min(data.totalPages - 1, data.page + 1)}`,
      style: navSuccess,
      emoji: 'next'
    })
  ])

  // Kembali ke halaman daftar kategori yang sama (bukan selalu page 0)
  const helpPageFromCat = Math.max(0, Math.floor(Math.max(0, catIdx) / HELP_CAT_PAGE_SIZE))
  rows.push([
    ui.button('Kembali ke daftar kategori', {
      callbackData: `ui:help:${helpPageFromCat}`,
      style: navDanger,
      emoji: 'previous'
    }),
    ui.button('Kembali ke Beranda', {
      callbackData: 'ui:home',
      style: navPrimary,
      emoji: 'module'
    })
  ])

  return { inline_keyboard: rows }
}


function helpPage(
  registry,
  page = 0,
  prefix = config.defaultPrefix,
  {
    viewerId = 0,
    viewerUsername = '',
    userbotUsername = '',
    role = 'USER'
  } = {}
) {
  const modules = registry.modules()
  const totalFeatures = allMenuRows(registry).length
  const totalPages = Math.max(1, Math.ceil(modules.length / HELP_PAGE_SIZE))
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1))
  const start = safePage * HELP_PAGE_SIZE
  const current = modules.slice(start, start + HELP_PAGE_SIZE)

  // photoOnly: true → stabil saat navigasi/edit (hindari RICH_MESSAGE_VIDEO_NO_MEDIA_FOUND)
  // Video hanya dipakai di halaman 0 jika ada HELP_VIDEO dan tidak ada foto.
  // Thumbnail: foto HELP_PHOTO_* (video dikosongkan). Audio tetap di setiap halaman.
  const media = helpMediaBlock({
    videos: [],
    photos: config.helpPhotos
  }, {
    photoOnly: true,
    preferPhoto: true,
    allowVideo: false
  })
  const audio = helpAudioBlock(config.helpAudio)

  const safeUbot = String(userbotUsername || '').replace(/^@/, '')
  const safeViewer = String(viewerUsername || safeUbot || '').replace(/^@/, '')
  const pfx = String(prefix ?? '')
  const pfxLabel = allMenuEsc(prefixLabel(pfx))

  const html = `
${media}

<h1>${premiumEmoji('star')} ${allMenuEsc(config.botName)} USERBOT</h1>
<p><b>Premium Rich Command Center</b> • Auto Module • Guest Chat • Interactive</p>

<blockquote>${premiumEmoji('sparkle')} Satu Help untuk semua fitur. Video preview, audio player, informasi akun, status sistem, dan menu module digabung rapi dalam satu Rich Message.</blockquote>

<hr>

<h2>${premiumEmoji('user')} AKUN & AKSES</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Userbot</th><td>${safeUbot ? `<b>@${allMenuEsc(safeUbot)}</b>` : '<b>-</b>'}</td></tr>
<tr><th>${premiumEmoji('id')} User ID</th><td><code>${Number(viewerId || 0)}</code></td></tr>
<tr><th>${premiumEmoji('admin')} Role</th><td><b>${allMenuEsc(role || 'USER')}</b></td></tr>
<tr><th>${premiumEmoji('tag')} Viewer</th><td>${safeViewer ? `<b>@${allMenuEsc(safeViewer)}</b>` : `<code>${Number(viewerId || 0)}</code>`}</td></tr>
</table>

<h2>${premiumEmoji('chart')} SYSTEM OVERVIEW</h2>
<table bordered striped>
<tr><th>${premiumEmoji('check')} Status</th><td><b>ONLINE • READY</b></td></tr>
<tr><th>${premiumEmoji('code')} Prefix</th><td><code>${pfxLabel}</code></td></tr>
<tr><th>${premiumEmoji('module')} Module Aktif</th><td><b>${modules.length}</b></td></tr>
<tr><th>${premiumEmoji('rocket')} Total Fitur</th><td><b>${totalFeatures}</b> command</td></tr>
<tr><th>${premiumEmoji('menu')} Halaman</th><td><b>${safePage + 1}</b> / <b>${totalPages}</b></td></tr>
<tr><th>${premiumEmoji('status')} Rich Route</th><td><b>GUEST CHAT MODE • PREMIUM RICH</b></td></tr>
</table>

<hr>

${audio}

<hr>

<h2>${premiumEmoji('rocket')} CARA PAKAI</h2>
<table bordered striped>
<tr><th>${premiumEmoji('star')} 01</th><td>Pilih tombol fitur pada bagian <b>PILIH FITUR</b>.</td></tr>
<tr><th>${premiumEmoji('rocket')} 02</th><td>Buka detail untuk melihat command, alias, fungsi, dan usage.</td></tr>
<tr><th>${premiumEmoji('module')} 03</th><td>Jalankan command menggunakan prefix <code>${pfxLabel}</code>.</td></tr>
<tr><th>${premiumEmoji('check')} 04</th><td>Gunakan navigasi untuk pindah halaman tanpa mengetik ulang Help.</td></tr>
</table>

<details open>
<summary>${premiumEmoji('code')} QUICK COMMAND</summary>
<p><code>${allMenuEsc(`${pfx}help`)}</code> — buka menu Help.</p>
<p><code>${allMenuEsc(`${pfx}prefix`)}</code> — lihat prefix aktif.</p>
<p><code>${allMenuEsc(`${pfx}setprefix !`)}</code> — ubah prefix menjadi <code>!</code>.</p>
</details>

<details>
<summary>${premiumEmoji('module')} AUTO MODULE SYSTEM</summary>
<p>File JS aktif di folder <code>modules</code> otomatis masuk Help. Metadata module menentukan judul, kategori, command, alias, deskripsi, dan usage tanpa perlu menulis daftar menu manual.</p>
</details>

<details>
<summary>${premiumEmoji('star')} RICH MESSAGE ROUTING</summary>
<p>Output Rich memakai Telegram Guest Mode, direspons bot kontrol setelah mention. Command tetap dijalankan session userbot. Aktifkan Guest Mode pada BotFather.</p>
</details>

<hr>

<h2>${premiumEmoji('sparkle')} PILIH FITUR</h2>
<p>Tekan tombol module di bawah untuk membuka detail fitur. Gunakan <b>KEMBALI</b> dan <b>LANJUT</b> untuk berpindah halaman.</p>

<footer>${premiumEmoji('check')} ${allMenuEsc(config.botName)} • ${modules.length} MODULE • ${totalFeatures} FITUR • PAGE ${safePage + 1}/${totalPages}</footer>`

  return {
    html,
    modules,
    current,
    page: safePage,
    totalPages,
    start,
    totalFeatures,
    viewerId: Number(viewerId || 0),
    viewerUsername: safeViewer,
    userbotUsername: safeUbot,
    role: String(role || 'USER')
  }
}

function userPrefix(prefixes = []) {
  if (Array.isArray(prefixes)) {
    if (!prefixes.length) return String(config.defaultPrefix ?? '.')
    return String(prefixes[0] ?? '')
  }
  if (prefixes === undefined || prefixes === null) {
    return String(config.defaultPrefix ?? '.')
  }
  return String(prefixes)
}

function prefixLabel(prefix) {
  return String(prefix ?? '') === '' ? 'TANPA PREFIX' : String(prefix)
}

const ALLMENU_PAGE_SIZE = 10

const ALLMENU_CORE_FEATURES = [
  { primary: 'help', aliases: [], category: 'Core', description: 'Buka Help module interaktif.', usage: '{prefix}help' },
  { primary: 'prefix', aliases: [], category: 'Core', description: 'Lihat prefix akun userbot.', usage: '{prefix}prefix' },
  { primary: 'setprefix', aliases: [], category: 'Core', description: 'Ubah prefix akun userbot.', usage: '{prefix}setprefix !' },
  { primary: 'addprem', aliases: [], category: 'Role Owner', description: 'Tambah role PREMIUM.', usage: '{prefix}addprem @user 30d' },
  { primary: 'unprem', aliases: ['delprem'], category: 'Role Owner', description: 'Hapus role PREMIUM.', usage: '{prefix}unprem @user' },
  { primary: 'addseles', aliases: [], category: 'Role Owner', description: 'Tambah role RESELLER.', usage: '{prefix}addseles @user 30d' },
  { primary: 'delseles', aliases: [], category: 'Role Owner', description: 'Hapus role RESELLER.', usage: '{prefix}delseles @user' },
  { primary: 'addadmin', aliases: [], category: 'Role Owner', description: 'Tambah role ADMIN.', usage: '{prefix}addadmin @user 30d' },
  { primary: 'deladmin', aliases: [], category: 'Role Owner', description: 'Hapus role ADMIN.', usage: '{prefix}deladmin @user' },
  { primary: 'addowner', aliases: [], category: 'Role Owner', description: 'Tambah role OWNER.', usage: '{prefix}addowner @user 30d' },
  { primary: 'delowner', aliases: ['delowenr'], category: 'Role Owner', description: 'Hapus role OWNER.', usage: '{prefix}delowner @user' },
  { primary: 'adddev', aliases: [], category: 'Role Owner', description: 'Tambah role DEVELOPER.', usage: '{prefix}adddev @user 30d' },
  { primary: 'deldev', aliases: [], category: 'Role Owner', description: 'Hapus role DEVELOPER.', usage: '{prefix}deldev @user' },
  { primary: 'accesslist', aliases: ['listaccess'], category: 'Role Owner', description: 'Lihat daftar akses userbot aktif.', usage: '{prefix}accesslist' }
]

function allMenuEsc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function allMenuRows(registry) {
  const grouped = new Map()

  for (const command of registry.list()) {
    const primary = String(command.primary || command.name || '').trim().toLowerCase()
    if (!primary) continue

    const current = grouped.get(primary) || {
      ...command,
      primary,
      aliasesSet: new Set()
    }

    for (const alias of command.aliases || []) {
      const clean = String(alias || '').trim().toLowerCase()
      if (clean && clean != primary) current.aliasesSet.add(clean)
    }

    const name = String(command.name || '').trim().toLowerCase()
    if (name && name != primary) current.aliasesSet.add(name)

    if (name === primary) {
      current.description = command.description || current.description
      current.usage = command.usage || current.usage
      current.category = command.category || current.category
      current.module = command.module || current.module
      current.emoji = command.emoji || current.emoji
    }

    grouped.set(primary, current)
  }

  const moduleRows = [...grouped.values()]
    .map((row) => ({ ...row, aliases: [...row.aliasesSet].sort() }))

  const seen = new Set(moduleRows.map((row) => row.primary))
  for (const row of ALLMENU_CORE_FEATURES) {
    if (!seen.has(row.primary)) moduleRows.push({ ...row })
  }

  return moduleRows.sort((a, b) => a.primary.localeCompare(b.primary))
}

function allMenuPage(registry, page = 0, prefix = config.defaultPrefix, viewer = {}) {
  const rows = allMenuRows(registry)
  const totalPages = Math.max(1, Math.ceil(rows.length / ALLMENU_PAGE_SIZE))
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1))
  const start = safePage * ALLMENU_PAGE_SIZE
  const current = rows.slice(start, start + ALLMENU_PAGE_SIZE)
  const modules = registry.modules()
  const pfx = String(prefix ?? '')

  const body = current.length
    ? current.map((row, index) => {
        const usage = String(row.usage || `${pfx}${row.primary}`)
          .replaceAll('{prefix}', pfx)
        const aliases = row.aliases.length
          ? `<br>${premiumEmoji('tag')} <b>Alias:</b> ${row.aliases.map((x) => `<code>${allMenuEsc(pfx)}${allMenuEsc(x)}</code>`).join(' • ')}`
          : `<br>${premiumEmoji('tag')} <b>Alias:</b> -`
        const desc = row.description
          ? `<br>${premiumEmoji('info')} ${allMenuEsc(row.description)}`
          : ''
        return `<tr>
<th>${premiumEmoji(index % 2 ? 'rocket' : 'star')} ${start + index + 1}</th>
<td><b><code>${allMenuEsc(pfx)}${allMenuEsc(row.primary)}</code></b><br>${premiumEmoji('module')} <b>${allMenuEsc(row.category || 'Modules')}</b><br>${premiumEmoji('code')} <code>${allMenuEsc(usage)}</code>${aliases}${desc}</td>
</tr>`
      }).join('')
    : `<tr><th>${premiumEmoji('info')} Data</th><td>Belum ada command aktif.</td></tr>`

  const html = `
<h1>${premiumEmoji('menu')} ALL MENU ${allMenuEsc(config.botName)}</h1>
<p><b>Daftar Command Lengkap</b> • Command Utama • Alias • Kategori • Usage</p>

<blockquote>${premiumEmoji('sparkle')} Semua command utama ditampilkan satu kali. Alias tetap ditulis di dalam detail command supaya daftar tidak double.</blockquote>

<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td>${viewer.viewerUsername ? `<b>@${allMenuEsc(viewer.viewerUsername)}</b>` : '<b>-</b>'}</td></tr>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${Number(viewer.viewerId || 0)}</code></td></tr>
<tr><th>${premiumEmoji('code')} Prefix</th><td><code>${allMenuEsc(prefixLabel(pfx))}</code></td></tr>
<tr><th>${premiumEmoji('module')} Module</th><td><b>${modules.length}</b> aktif</td></tr>
<tr><th>${premiumEmoji('rocket')} Total Fitur</th><td><b>${rows.length}</b> command utama</td></tr>
<tr><th>${premiumEmoji('menu')} Halaman</th><td><b>${safePage + 1}</b> / <b>${totalPages}</b></td></tr>
</table>

<hr>

<h2>${premiumEmoji('sparkle')} COMMAND HALAMAN ${safePage + 1}</h2>
<table bordered striped>
${body}
</table>

<details>
<summary>${premiumEmoji('info')} CARA BACA MENU</summary>
<p><b>Command</b> adalah perintah utama.</p>
<p><b>Alias</b> adalah nama alternatif untuk menjalankan fitur yang sama.</p>
<p><b>Usage</b> adalah contoh format pemakaian yang benar.</p>
</details>

<footer>${premiumEmoji('check')} ${allMenuEsc(config.botName)} • ALL MENU • ${rows.length} COMMAND • PAGE ${safePage + 1}/${totalPages}</footer>`

  return { html, page: safePage, totalPages, rows }
}

function allMenuKeyboard(ui, ownerId, page, totalPages) {
  const safePage = Math.max(0, Math.min(Number(page) || 0, Math.max(0, totalPages - 1)))
  const prev = Math.max(0, safePage - 1)
  const next = Math.min(Math.max(0, totalPages - 1), safePage + 1)

  return {
    inline_keyboard: [
      [
        ui.button('‹ KIRI', {
          callbackData: `am:${ownerId}:${prev}`,
          style: 'danger',
          emoji: 'previous'
        }),
        ui.button(`MENU ${safePage + 1}/${totalPages}`, {
          callbackData: `am:${ownerId}:${safePage}`,
          style: 'success',
          emoji: 'menu'
        }),
        ui.button('KANAN ›', {
          callbackData: `am:${ownerId}:${next}`,
          style: 'success',
          emoji: 'next'
        })
      ],
      [
        ui.button('KEMBALI KE HELP', {
          callbackData: `ih:${ownerId}:h:0`,
          style: 'danger',
          emoji: 'back'
        })
      ]
    ]
  }
}

function decodePrefixToken(raw = '') {
  const token = String(raw ?? '').trim()
  if (token === '""' || token === "''") return ''
  return token
}

function personalizeUsage(moduleMeta, prefix = config.defaultPrefix) {
  const command = String(moduleMeta?.command || moduleMeta?.name || '').trim()
  let usage = String(moduleMeta?.usage || `${config.defaultPrefix}${command}`).trim()

  if (usage.includes('{prefix}')) {
    usage = usage.replaceAll('{prefix}', prefix)
  } else if (config.defaultPrefix && usage.startsWith(config.defaultPrefix)) {
    usage = `${prefix}${usage.slice(config.defaultPrefix.length)}`
  } else if (!usage) {
    usage = `${prefix}${command}`
  }

  return usage
}

function helpKeyboard(ui, registry, page = 0) {
  // Hierarchical category menu (Celine-style)
  return categoryHelpKeyboard(ui, registry, page)
  const data = helpPage(registry, page)
  const rows = []

  for (let i = 0; i < data.current.length; i += 2) {
    const row = []
    for (let j = i; j < Math.min(i + 2, data.current.length); j++) {
      const absoluteIndex = data.start + j
      const mod = data.current[j]
      row.push(ui.button(String(mod.title || 'Module').toUpperCase(), {
        callbackData: `ui:module:${absoluteIndex}`,
        style: helpButtonStyle(absoluteIndex),
        emoji: helpButtonEmoji(mod, absoluteIndex)
      }))
    }
    rows.push(row)
  }

  rows.push([
    ui.button('‹ KEMBALI', {
      callbackData: `ui:help:${Math.max(0, data.page - 1)}`,
      style: 'danger',
      emoji: 'previous'
    }),
    ui.button(`${data.page + 1}/${data.totalPages}`, {
      callbackData: `ui:help:${data.page}`,
      style: 'success',
      emoji: 'menu'
    }),
    ui.button('LANJUT ›', {
      callbackData: `ui:help:${Math.min(data.totalPages - 1, data.page + 1)}`,
      style: 'success',
      emoji: 'next'
    })
  ])

  rows.push([
    ui.button('BERANDA HELP', { callbackData: 'ui:help:0', style: 'primary', emoji: 'module' }),
    ui.button('Kembali Ke Page Awal', { callbackData: 'ui:help:0', style: 'success', emoji: 'module' })
  ])

  return { inline_keyboard: rows }
}

function moduleDetailHtml(
  registry,
  moduleMeta,
  prefix = config.defaultPrefix,
  {
    viewerId = 0,
    viewerUsername = '',
    userbotUsername = '',
    role = 'USER'
  } = {}
) {
  const commands = registry.commandsForModule(moduleMeta.key)
  const moduleEmoji = premiumEmoji(moduleMeta.emoji || 'module')
  const safeUbot = String(userbotUsername || '').replace(/^@/, '')
  const safeViewer = String(viewerUsername || safeUbot || '').replace(/^@/, '')
  const pfx = String(prefix ?? '')

  const commandRows = commands.length
    ? commands.map((cmd, index) => {
        const primary = String(cmd.primary || cmd.name || '').trim()
        const aliases = [...new Set(cmd.aliases || [])]
          .filter((alias) => alias && alias !== primary)
        const usage = String(cmd.usage || `${pfx}${primary}`)
          .replaceAll('{prefix}', pfx)

        return `
<tr>
<th>${premiumEmoji(index % 2 === 0 ? 'rocket' : 'dot')} ${index + 1}</th>
<td>
<b><code>${allMenuEsc(pfx)}${allMenuEsc(primary)}</code></b>
<br>${premiumEmoji('tag')} Alias: ${aliases.length
          ? aliases.map((a) => `<code>${allMenuEsc(pfx)}${allMenuEsc(a)}</code>`).join(' • ')
          : '<b>-</b>'}
<br>${premiumEmoji('code')} Usage: <code>${allMenuEsc(usage)}</code>
</td>
</tr>`
      }).join('')
    : `
<tr>
<th>${premiumEmoji('rocket')} 1</th>
<td><b><code>${allMenuEsc(pfx)}${allMenuEsc(moduleMeta.command || moduleMeta.name)}</code></b></td>
</tr>`

  const media = helpMediaBlock({
    videos: [],
    photos: config.helpPhotos
  }, { photoOnly: true, preferPhoto: true, allowVideo: false })

  return `
${media}
<h1>${moduleEmoji} ${allMenuEsc(String(moduleMeta.title || 'MODULE').toUpperCase())}</h1>
<p><b>Feature Detail</b> • Command • Alias • Usage</p>

<blockquote>${premiumEmoji('sparkle')} ${allMenuEsc(moduleMeta.description || `Fitur ${moduleMeta.title}.`)}</blockquote>

<h2>${premiumEmoji('info')} INFORMASI</h2>
<table bordered striped>
<tr><th>${premiumEmoji('database')} Kategori</th><td><b>${allMenuEsc(moduleMeta.category || 'Modules')}</b></td></tr>
<tr><th>${premiumEmoji('folder')} File</th><td><code>${allMenuEsc(moduleMeta.file || '-')}</code></td></tr>
<tr><th>${premiumEmoji('chart')} Command</th><td><b>${Math.max(1, commands.length)}</b></td></tr>
<tr><th>${premiumEmoji('code')} Prefix</th><td><code>${allMenuEsc(prefixLabel(pfx))}</code></td></tr>
<tr><th>${premiumEmoji('check')} Status</th><td><b>READY</b></td></tr>
</table>

<h2>${premiumEmoji('rocket')} COMMAND & ALIAS</h2>
<table bordered striped>
${commandRows}
</table>

<h2>${premiumEmoji('star')} Cara Pakai</h2>
<p>${allMenuEsc(moduleMeta.description || `Fitur ${moduleMeta.title}.`)}</p>
<pre>${allMenuEsc(personalizeUsage(moduleMeta, pfx))}</pre>
<hr>

<table bordered striped>
<tr><th>${premiumEmoji('user')} Userbot</th><td>${safeUbot ? `<b>@${allMenuEsc(safeUbot)}</b>` : '<b>-</b>'}</td></tr>
<tr><th>${premiumEmoji('admin')} Role</th><td><b>${allMenuEsc(role || 'USER')}</b></td></tr>
<tr><th>${premiumEmoji('tag')} Viewer</th><td>${safeViewer ? `<b>@${allMenuEsc(safeViewer)}</b>` : `<code>${Number(viewerId || 0)}</code>`}</td></tr>
</table>

<footer>${premiumEmoji('check')} ${allMenuEsc(config.botName)} • ${allMenuEsc(String(moduleMeta.title || 'MODULE').toUpperCase())} • READY</footer>`
}

function moduleDetailKeyboard(ui, { catIdx = 0, modPage = 0, forceStyle = null, frame = 0 } = {}) {
  // Kembali ke daftar fitur kategori (bukan beranda / help page 0)
  const backCat = Number.isFinite(Number(catIdx)) && Number(catIdx) >= 0 ? Number(catIdx) : 0
  const backPage = Math.max(0, Number(modPage) || 0)
  return {
    inline_keyboard: [
      [
        ui.button('Kembali ke daftar fitur', {
          callbackData: `ui:cat:${backCat}:${backPage}`,
          style: forceStyle || 'danger',
          emoji: 'previous'
        }),
        ui.button('Kembali Ke Page Awal', { callbackData: 'ui:help:0', style: forceStyle || 'success', emoji: rgbIcon('module', frame, 1) })
      ],
      [
        ui.button('Kembali ke daftar kategori', {
          callbackData: `ui:help:${Math.max(0, Math.floor(backCat / HELP_CAT_PAGE_SIZE))}`,
          style: forceStyle || 'primary',
          emoji: rgbIcon('module', frame, 2)
        }),
        ui.button('Kembali ke Beranda', {
          callbackData: 'ui:home',
          style: forceStyle || 'success',
          emoji: rgbIcon('sparkle', frame, 3)
        })
      ]
    ]
  }
}


function inlineHelpKeyboard(
  ui,
  registry,
  ownerId,
  page = 0,
  viewerUsername = ''
) {
  // Hierarchical category keyboard for userbot inline/guest help
  const cats = groupModulesByCategory(registry)
  const CAT_PAGE_SIZE = HELP_CAT_PAGE_SIZE
  const totalPages = Math.max(1, Math.ceil(cats.length / CAT_PAGE_SIZE))
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1))
  const start = safePage * CAT_PAGE_SIZE
  const current = cats.slice(start, start + CAT_PAGE_SIZE)
  const rows = []

  // Layout melingkar 1-2-2-2-2-1 (10 kategori per halaman)
  rows.push(...ringRows(current, (cat) => `${cat.name}${cat.count ? ` (${cat.count})` : ''}`, (cat, j, label) => {
    const catIdx = start + j
    return ui.button(label, {
      callbackData: `ih:${ownerId}:c:${catIdx}:0`,
      style: 'primary',
      emoji: helpButtonEmoji({ category: cat.name, title: cat.name }, catIdx)
    })
  }))

  const prevPage = safePage > 0 ? safePage - 1 : safePage
  const nextPage = safePage < totalPages - 1 ? safePage + 1 : safePage

  rows.push([
    ui.button('‹', {
      callbackData: `ih:${ownerId}:h:${prevPage}`,
      style: 'danger',
      emoji: 'previous'
    }),
    ui.button(`${safePage + 1}/${totalPages}`, {
      callbackData: `ih:${ownerId}:h:${safePage}`,
      style: 'primary',
      emoji: 'menu'
    }),
    ui.button('›', {
      callbackData: `ih:${ownerId}:h:${nextPage}`,
      style: 'success',
      emoji: 'next'
    })
  ])

  rows.push([
    ui.button('Kembali Ke Page Awal', {
      callbackData: `ih:${ownerId}:h:0`,
      style: 'success',
      emoji: 'module'
    })
  ])

  return { inline_keyboard: rows }
}

function inlineCategoryModulesKeyboard(ui, registry, ownerId, catIndex, page = 0) {
  const cats = groupModulesByCategory(registry)
  const cat = cats[catIndex] || { name: 'Lainnya', modules: [], count: 0 }
  const MOD_PAGE_SIZE = RING_PAGE_SIZE
  const totalPages = Math.max(1, Math.ceil(cat.modules.length / MOD_PAGE_SIZE))
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1))
  const start = safePage * MOD_PAGE_SIZE
  const current = cat.modules.slice(start, start + MOD_PAGE_SIZE)
  const allMods = registry.modules()
  const rows = []

  rows.push(...ringRows(current, (mod) => String(mod.title || mod.name || 'Module'), (mod, j, label) => {
    const absIdx = allMods.findIndex((m) => m.key === mod.key || m.name === mod.name)
    return ui.button(label, {
      callbackData: `ih:${ownerId}:m:${absIdx >= 0 ? absIdx : 0}:${catIndex}:${safePage}`,
      style: 'primary',
      emoji: helpButtonEmoji(mod, j)
    })
  }))

  rows.push([
    ui.button('‹', {
      callbackData: `ih:${ownerId}:c:${catIndex}:${Math.max(0, safePage - 1)}`,
      style: 'danger',
      emoji: 'previous'
    }),
    ui.button(`${safePage + 1}/${totalPages}`, {
      callbackData: `ih:${ownerId}:c:${catIndex}:${safePage}`,
      style: 'primary',
      emoji: 'menu'
    }),
    ui.button('›', {
      callbackData: `ih:${ownerId}:c:${catIndex}:${Math.min(totalPages - 1, safePage + 1)}`,
      style: 'success',
      emoji: 'next'
    })
  ])

  const helpPageFromCat = Math.max(0, Math.floor(Math.max(0, Number(catIndex) || 0) / HELP_CAT_PAGE_SIZE))
  rows.push([
    ui.button('Kembali ke daftar kategori', {
      callbackData: `ih:${ownerId}:h:${helpPageFromCat}`,
      style: 'danger',
      emoji: 'previous'
    })
  ])

  return { inline_keyboard: rows }
}

function __LEGACY_INLINE_HELP_KEYBOARD_REMOVED(
  ui,
  registry,
  ownerId,
  page = 0,
  viewerUsername = ''
) {
  const modules = registry.modules()
  const totalPages = Math.max(1, Math.ceil(modules.length / HELP_PAGE_SIZE))
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1))
  const start = safePage * HELP_PAGE_SIZE
  const current = modules.slice(start, start + HELP_PAGE_SIZE)
  const rows = []

  for (let i = 0; i < current.length; i += 2) {
    const row = []
    for (let j = i; j < Math.min(i + 2, current.length); j++) {
      const absoluteIndex = start + j
      const mod = current[j]
      row.push(ui.button(String(mod.title || 'Module').toUpperCase(), {
        callbackData: `ih:${ownerId}:m:${absoluteIndex}`,
        style: helpButtonStyle(absoluteIndex),
        emoji: helpButtonEmoji(mod, absoluteIndex)
      }))
    }
    rows.push(row)
  }

  const prevPage = safePage > 0 ? safePage - 1 : safePage
  const nextPage = safePage < totalPages - 1 ? safePage + 1 : safePage

  rows.push([
    ui.button('‹ KEMBALI', {
      callbackData: `ih:${ownerId}:h:${prevPage}`,
      style: 'danger',
      emoji: 'previous'
    }),
    ui.button(`${safePage + 1}/${totalPages}`, {
      callbackData: `ih:${ownerId}:h:${safePage}`,
      style: 'primary',
      emoji: 'menu'
    }),
    ui.button('LANJUT ›', {
      callbackData: `ih:${ownerId}:h:${nextPage}`,
      style: 'success',
      emoji: 'next'
    })
  ])

  rows.push([
    ui.button('BERANDA HELP', {
      callbackData: `ih:${ownerId}:h:0`,
      style: 'primary',
      emoji: 'module'
    })
  ])

  return { inline_keyboard: rows }
}

function inlineModuleKeyboard(ui, registry, ownerId, moduleIndex, catIndex = -1, modPage = 0) {
  const modules = registry.modules()
  const maxIndex = Math.max(0, modules.length - 1)
  const index = Math.max(0, Math.min(Number(moduleIndex) || 0, maxIndex))
  const prev = index > 0 ? index - 1 : index
  const next = index < maxIndex ? index + 1 : index
  // Prefer kembali ke daftar fitur kategori; fallback ke help jika cat unknown
  let resolvedCat = Number(catIndex)
  if (!Number.isFinite(resolvedCat) || resolvedCat < 0) {
    const cats = groupModulesByCategory(registry)
    const meta = modules[index]
    resolvedCat = Math.max(0, cats.findIndex((c) => c.name === (meta?.category || '')))
  }
  const backModPage = Math.max(0, Number(modPage) || 0)
  const helpPageFromCat = Math.max(0, Math.floor(resolvedCat / HELP_CAT_PAGE_SIZE))

  return {
    inline_keyboard: [
      [
        ui.button('Kembali ke daftar fitur', {
          callbackData: `ih:${ownerId}:c:${resolvedCat}:${backModPage}`,
          style: 'danger',
          emoji: 'previous'
        }),
        ui.button('Kembali Ke Page Awal', {
          callbackData: `ih:${ownerId}:h:0`,
          style: 'success',
          emoji: 'module'
        })
      ],
      [
        ui.button('Kembali ke daftar kategori', {
          callbackData: `ih:${ownerId}:h:${helpPageFromCat}`,
          style: 'primary',
          emoji: 'module'
        })
      ]
    ]
  }
}

function inlineAccessDeniedHtml() {
  return `
<h2>${premiumEmoji('cancel')} AKSES USERBOT BELUM AKTIF</h2>
<blockquote>${premiumEmoji('info')} Hubungi owner untuk mengaktifkan title PREMIUM/RESELLER/ADMIN/OWNER/DEVELOPER.</blockquote>`
}

function helpViewer(access, ownerId, fallback = {}) {
  const row = access?.get?.(ownerId) || {}
  const ownerUsername = String(
    fallback?.userbotUsername ||
    fallback?.ownerUsername ||
    row?.username ||
    ''
  ).replace(/^@/, '')
  const viewerUsername = String(
    fallback?.viewerUsername ||
    fallback?.username ||
    ownerUsername ||
    ''
  ).replace(/^@/, '')

  return {
    ownerId: Number(ownerId || 0),
    userbotUsername: ownerUsername,
    role: displayRoleTitle(row),
    viewerId: Number(fallback?.viewerId || ownerId || fallback?.id || 0),
    viewerUsername
  }
}

const ROLE_COMMAND_ROWS = Object.freeze([
  { role: 'premium', add: 'ADDPREM', del: 'UNPREM' },
  { role: 'seller', add: 'ADDSELES', del: 'DELSELES' },
  { role: 'admin', add: 'ADDADMIN', del: 'DELADMIN' },
  { role: 'owner', add: 'ADDOWNER', del: 'DELOWNER' }
  // DEVELOPER = OWNER_ID di .env saja, tidak dijual / tidak di-grant lewat menu
])

function roleCommandUsage(command = 'addprem') {
  const cmd = String(command || 'addprem').replace(/^\//, '').toLowerCase()
  const isDelete = /^(?:un|del)/.test(cmd)
  const duration = isDelete ? '' : ' 30d'

  return `
<h2>${premiumEmoji('admin')} FORMAT ROLE USERBOT</h2>
<table bordered striped>
<tr><th>${premiumEmoji('code')} Reply User</th><td><code>/${cmd}${duration}</code></td></tr>
<tr><th>${premiumEmoji('tag')} Username</th><td><code>/${cmd} @username${duration}</code></td></tr>
<tr><th>${premiumEmoji('id')} User ID</th><td><code>/${cmd} 123456789${duration}</code></td></tr>
${isDelete ? '' : `<tr><th>${premiumEmoji('time')} Durasi</th><td><b>30s • 30m • 12h • 30d • 1mo • 1y</b></td></tr>`}
</table>
<blockquote>${premiumEmoji('sparkle')} Bisa reply pesan target, pakai @username, atau numeric ID.</blockquote>`
}

function roleMenuHtml() {
  const body = ROLE_COMMAND_ROWS.map((row, index) => {
    const title = ROLE_INFO[row.role]?.title || roleTitle(row.role)
    return `
<tr>
<th>${premiumEmoji(index % 2 ? 'star' : 'admin')} ${index + 1}. ${title}</th>
<td><code>/${row.add.toLowerCase()}</code> • <code>/${row.del.toLowerCase()}</code></td>
</tr>`
  }).join('')

  return `
<h2>${premiumEmoji('admin')} ROLE USERBOT</h2>
<table bordered striped>
${body}
</table>
<blockquote>${premiumEmoji('info')} ADD role: reply user lalu tambahkan durasi, contoh <code>/addprem 30d</code>. DEL role: reply user lalu jalankan command hapus tanpa durasi.</blockquote>
<blockquote>${premiumEmoji('sparkle')} Urutan role: PREMIUM → RESELLER → ADMIN → OWNER → DEVELOPER (pemilik).</blockquote>`
}

function roleMenuKeyboard(ui) {
  return {
    inline_keyboard: [
      [
        ui.button('ACCESS LIST', {
          callbackData: 'ui:accesslist',
          style: 'primary',
          emoji: 'group'
        }),
        ui.button('HOME', {
          callbackData: 'ui:home',
          style: 'success',
          emoji: 'shop'
        })
      ]
    ]
  }
}

function ownerOnly(ctx, access) {
  // Hanya OWNER_ID di .env (Developer) yang boleh akses panel control
  const id = Number(ctx.from?.id || 0)
  return id === Number(config.ownerId)
}

function prefixStatusHtml(rows = [], dbStatus = getDatabaseStatus()) {
  const body = rows.length
    ? rows.map((row) => `<tr><th>${premiumEmoji('user')} ${row.userId}</th><td><code>${row.prefixes.join(' ')}</code></td></tr>`).join('')
    : `<tr><th>${premiumEmoji('info')} Userbot</th><td>Belum ada userbot online/cache.</td></tr>`
  return `
<h2>${premiumEmoji('tag')} PREFIX MANAGER</h2>
<table bordered striped>
${body}
<tr><th>${premiumEmoji('status')} Storage</th><td><b>JSON LOCAL</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Setiap akun punya prefix sendiri. Ubah dari userbot dengan <code>.setprefix !</code>.</blockquote>`
}

function userbotStatusHtml({ userId, online, saved, self, prefixes, accessInfo }) {
  const name = self?.displayName || self?.username || accessInfo?.displayName || 'Telegram User'
  const title = displayRoleTitle(accessInfo)
  const expiry = accessInfo?.permanent
    ? 'PERMANEN'
    : (accessInfo?.expiresAt ? new Date(accessInfo.expiresAt).toLocaleString('id-ID', { timeZone: config.timezone }) : '-')
  return `
<h2>${premiumEmoji('user')} USERBOT SAYA</h2>
<table bordered striped>
<tr><th>${premiumEmoji('id')} User ID</th><td><code>${userId}</code></td></tr>
<tr><th>${premiumEmoji('user')} Akun</th><td><b>${String(name)}</b></td></tr>
<tr><th>${premiumEmoji('status')} Runtime</th><td><b>${online ? 'ONLINE' : (saved ? 'TERSIMPAN • OFFLINE' : 'BELUM TERHUBUNG')}</b></td></tr>
<tr><th>${premiumEmoji('star')} Title</th><td><b>${title}</b></td></tr>
<tr><th>${premiumEmoji('time')} Expired</th><td><b>${expiry}</b></td></tr>
<tr><th>${premiumEmoji('tag')} Prefix</th><td><code>${prefixes.join(' ')}</code></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Command module berjalan dari akun Telegram ini, bukan dari akun user lain.</blockquote>`
}


const TIKTOK_CALLBACK_CACHE_KEY = Symbol.for('celine.tiktok.download.callback.v1')
const TIKTOK_CALLBACK_TTL_MS = Math.max(
  5 * 60_000,
  Number(process.env.TIKTOK_CALLBACK_TTL_MS || 30 * 60_000)
)
const TIKTOK_VIDEO_MAX_BYTES = Math.max(
  5 * 1024 * 1024,
  Number(process.env.TIKTOK_VIDEO_MAX_BYTES || 120 * 1024 * 1024)
)

function tiktokCallbackCache() {
  const current = globalThis[TIKTOK_CALLBACK_CACHE_KEY]
  if (current instanceof Map) return current
  const map = new Map()
  globalThis[TIKTOK_CALLBACK_CACHE_KEY] = map
  return map
}

function getTikTokCallback(token = '') {
  const key = String(token || '')
  const cache = tiktokCallbackCache()
  const row = cache.get(key)
  if (!row) return null
  if (!row.createdAt || Date.now() - Number(row.createdAt) > TIKTOK_CALLBACK_TTL_MS) {
    cache.delete(key)
    return null
  }
  return row
}

async function freshTikTokVideoUrl(sourceUrl = '', fallbackUrl = '') {
  const source = String(sourceUrl || '').trim()
  if (!source) return String(fallbackUrl || '').trim()

  try {
    const endpoint = new URL(
      String(process.env.TIKTOK_DOWNLOAD_API || 'https://api-faa.my.id/faa/tiktok').trim()
    )
    endpoint.searchParams.set('url', source)

    const response = await fetch(endpoint, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(Math.max(15000, Number(process.env.TIKTOK_DOWNLOAD_TIMEOUT_MS || 45000))),
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 CelineUserbot/TikTokDownloadCallback'
      }
    })

    if (!response.ok) throw new Error(`API_HTTP_${response.status}`)
    const json = await response.json()
    const result = json?.result || {}
    const url = String(
      result?.alternatives?.selected ||
      result?.alternatives?.hd ||
      result?.data ||
      result?.video ||
      result?.url ||
      ''
    ).trim()

    if (/^https?:\/\//i.test(url)) return url
  } catch (error) {
    console.warn(`[TIKTOK CALLBACK REFRESH] ${error?.message || error}`)
  }

  return String(fallbackUrl || '').trim()
}

async function fetchTikTokVideoBuffer(url = '') {
  const target = String(url || '').trim()
  if (!/^https?:\/\//i.test(target)) throw new Error('VIDEO_URL_INVALID')

  const response = await fetch(target, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(Math.max(30000, Number(process.env.TIKTOK_VIDEO_FETCH_TIMEOUT_MS || 120000))),
    headers: {
      Accept: 'video/mp4,video/*;q=0.9,application/octet-stream;q=0.8,*/*;q=0.5',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/TikTokVideoFetcher'
    }
  })

  if (!response.ok) throw new Error(`VIDEO_HTTP_${response.status}`)

  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > TIKTOK_VIDEO_MAX_BYTES) throw new Error('VIDEO_TOO_LARGE')

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('VIDEO_EMPTY')
  if (buffer.length > TIKTOK_VIDEO_MAX_BYTES) throw new Error('VIDEO_TOO_LARGE')
  return buffer
}

async function sendTikTokVideoByUserbot(manager, ownerId, chatId, record = {}) {
  const runtime = manager?.get?.(ownerId)
  const client = runtime?.client
  if (!client) throw new Error('USERBOT_OFFLINE')

  let url = String(record?.videoUrl || '').trim()
  let buffer = null

  // Coba URL hasil API pertama dulu agar callback cepat.
  try {
    buffer = await fetchTikTokVideoBuffer(url)
  } catch (firstError) {
    // Signed CDN TikTok bisa cepat expired. Refresh endpoint untuk URL terbaru.
    url = await freshTikTokVideoUrl(record?.sourceUrl, url)
    buffer = await fetchTikTokVideoBuffer(url)
  }

  const safeTitle = String(record?.title || 'tiktok')
    .replace(/[^a-z0-9_-]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 45) || 'tiktok'
  const fileName = `${safeTitle}.mp4`

  try {
    return await client.sendMedia(
      chatId,
      InputMedia.video(buffer, {
        fileName,
        fileMime: 'video/mp4'
      })
    )
  } catch (videoError) {
    console.warn(`[TIKTOK SEND VIDEO FALLBACK] ${videoError?.message || videoError}`)
    // Kalau codec/metadata tidak diterima sebagai native video, tetap kirim MP4
    // sebagai file supaya user benar-benar bisa download. Tetap tanpa caption.
    return client.sendMedia(
      chatId,
      InputMedia.document(buffer, {
        fileName,
        fileMime: 'video/mp4'
      })
    )
  }
}



const INSTAGRAM_CALLBACK_CACHE_KEY = Symbol.for('celine.instagram.download.callback.v1')
const INSTAGRAM_CALLBACK_TTL_MS = Math.max(
  5 * 60_000,
  Number(process.env.INSTAGRAM_CALLBACK_TTL_MS || 30 * 60_000)
)
const INSTAGRAM_MEDIA_MAX_BYTES = Math.max(
  5 * 1024 * 1024,
  Number(process.env.INSTAGRAM_MEDIA_MAX_BYTES || 120 * 1024 * 1024)
)

function instagramCallbackCache() {
  const current = globalThis[INSTAGRAM_CALLBACK_CACHE_KEY]
  if (current instanceof Map) return current
  const map = new Map()
  globalThis[INSTAGRAM_CALLBACK_CACHE_KEY] = map
  return map
}

function getInstagramCallback(token = '') {
  const key = String(token || '')
  const cache = instagramCallbackCache()
  const row = cache.get(key)
  if (!row) return null
  if (!row.createdAt || Date.now() - Number(row.createdAt) > INSTAGRAM_CALLBACK_TTL_MS) {
    cache.delete(key)
    return null
  }
  return row
}

function normalizeInstagramUrls(values = []) {
  const out = []
  const seen = new Set()
  for (const raw of Array.isArray(values) ? values : [values]) {
    const url = String(
      typeof raw === 'string'
        ? raw
        : raw?.url || raw?.src || raw?.download || raw?.media || ''
    ).trim()
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue
    seen.add(url)
    out.push(url)
  }
  return out.slice(0, 10)
}

async function freshInstagramMedia(sourceUrl = '', fallbackUrls = []) {
  const source = String(sourceUrl || '').trim()
  if (!source) return normalizeInstagramUrls(fallbackUrls)

  try {
    const endpoint = new URL(
      String(process.env.INSTAGRAM_DOWNLOAD_API || 'https://api-faa.my.id/faa/igdl').trim()
    )
    endpoint.searchParams.set('url', source)

    const response = await fetch(endpoint, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(Math.max(15000, Number(process.env.INSTAGRAM_DOWNLOAD_TIMEOUT_MS || 45000))),
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 CelineUserbot/InstagramDownloadCallback'
      }
    })

    if (!response.ok) throw new Error(`API_HTTP_${response.status}`)
    const json = await response.json()
    const result = json?.result || {}
    const urls = normalizeInstagramUrls(
      result?.url || result?.urls || result?.media || result?.data || result?.download || []
    )
    if (urls.length) {
      return {
        urls,
        isVideo: Boolean(result?.metadata?.isVideo)
      }
    }
  } catch (error) {
    console.warn(`[INSTAGRAM CALLBACK REFRESH] ${error?.message || error}`)
  }

  return {
    urls: normalizeInstagramUrls(fallbackUrls),
    isVideo: null
  }
}

async function fetchInstagramMediaBuffer(url = '', kind = 'media') {
  const target = String(url || '').trim()
  if (!/^https?:\/\//i.test(target)) throw new Error('MEDIA_URL_INVALID')

  const response = await fetch(target, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(Math.max(30000, Number(process.env.INSTAGRAM_MEDIA_FETCH_TIMEOUT_MS || 120000))),
    headers: {
      Accept: kind === 'video'
        ? 'video/mp4,video/*;q=0.9,application/octet-stream;q=0.8,*/*;q=0.5'
        : 'image/avif,image/webp,image/jpeg,image/png,image/*;q=0.9,application/octet-stream;q=0.8,*/*;q=0.5',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/InstagramMediaFetcher'
    }
  })

  if (!response.ok) throw new Error(`MEDIA_HTTP_${response.status}`)
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > INSTAGRAM_MEDIA_MAX_BYTES) throw new Error('MEDIA_TOO_LARGE')

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('MEDIA_EMPTY')
  if (buffer.length > INSTAGRAM_MEDIA_MAX_BYTES) throw new Error('MEDIA_TOO_LARGE')

  return {
    buffer,
    contentType: String(response.headers.get('content-type') || '').toLowerCase()
  }
}

async function sendInstagramMediaByUserbot(manager, ownerId, chatId, record = {}) {
  const runtime = manager?.get?.(ownerId)
  const client = runtime?.client
  if (!client) throw new Error('USERBOT_OFFLINE')

  let urls = normalizeInstagramUrls(record?.mediaUrls || [])
  let isVideo = Boolean(record?.isVideo)
  let refreshed = false

  const refresh = async () => {
    if (refreshed) return
    refreshed = true
    const fresh = await freshInstagramMedia(record?.sourceUrl, urls)
    if (fresh.urls?.length) urls = fresh.urls
    if (fresh.isVideo !== null && fresh.isVideo !== undefined) isVideo = Boolean(fresh.isVideo)
  }

  if (!urls.length) {
    await refresh()
  }
  if (!urls.length) throw new Error('INSTAGRAM_MEDIA_NOT_FOUND')

  if (isVideo) {
    let media
    try {
      media = await fetchInstagramMediaBuffer(urls[0], 'video')
    } catch {
      await refresh()
      media = await fetchInstagramMediaBuffer(urls[0], 'video')
    }

    const safeTitle = String(record?.title || 'instagram')
      .replace(/[^a-z0-9_-]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 45) || 'instagram'
    const fileName = `${safeTitle}.mp4`

    try {
      return await client.sendMedia(
        chatId,
        InputMedia.video(media.buffer, {
          fileName,
          fileMime: media.contentType.includes('video') ? media.contentType.split(';')[0] : 'video/mp4'
        })
      )
    } catch (videoError) {
      console.warn(`[INSTAGRAM SEND VIDEO FALLBACK] ${videoError?.message || videoError}`)
      return client.sendMedia(
        chatId,
        InputMedia.document(media.buffer, {
          fileName,
          fileMime: 'video/mp4'
        })
      )
    }
  }

  const sent = []
  for (let index = 0; index < urls.length; index++) {
    let media
    try {
      media = await fetchInstagramMediaBuffer(urls[index], 'photo')
    } catch (firstError) {
      if (index === 0) {
        await refresh()
        media = await fetchInstagramMediaBuffer(urls[index], 'photo')
      } else {
        console.warn(`[INSTAGRAM PHOTO SKIP] index=${index}: ${firstError?.message || firstError}`)
        continue
      }
    }

    const ext = media.contentType.includes('png') ? 'png' : media.contentType.includes('webp') ? 'webp' : 'jpg'
    const fileName = `instagram_${index + 1}.${ext}`

    try {
      sent.push(await client.sendMedia(
        chatId,
        InputMedia.photo(media.buffer, {
          fileName,
          fileMime: media.contentType.startsWith('image/') ? media.contentType.split(';')[0] : 'image/jpeg'
        })
      ))
    } catch (photoError) {
      console.warn(`[INSTAGRAM PHOTO FALLBACK] index=${index}: ${photoError?.message || photoError}`)
      sent.push(await client.sendMedia(
        chatId,
        InputMedia.document(media.buffer, {
          fileName,
          fileMime: media.contentType.startsWith('image/') ? media.contentType.split(';')[0] : 'image/jpeg'
        })
      ))
    }
  }

  if (!sent.length) throw new Error('INSTAGRAM_MEDIA_SEND_FAILED')
  return sent
}


// ==========================================================
// GENERIC MEDIA ACTION — SATU HANDLER UNTUK SEMUA FITUR MASA DEPAN
// Module baru cukup memakai core/helpers/media-actions.js dan callback `mx:`.
// Tidak perlu menambah cabang callback baru di control-bot lagi.
// ==========================================================
const GENERIC_MEDIA_FETCH_TIMEOUT_MS = Math.max(
  20_000,
  Number(process.env.GENERIC_MEDIA_FETCH_TIMEOUT_MS || 120_000)
)

function inferGenericMediaKind(kind = 'auto', contentType = '') {
  const requested = String(kind || 'auto').toLowerCase()
  if (requested !== 'auto') return requested

  const type = String(contentType || '').toLowerCase()
  if (type.startsWith('image/')) return 'photo'
  if (type.startsWith('video/')) return 'video'
  if (type.startsWith('audio/')) return 'audio'
  return 'document'
}

function extensionForGenericMedia(kind = 'document', contentType = '') {
  const type = String(contentType || '').toLowerCase()
  if (type.includes('png')) return 'png'
  if (type.includes('webp')) return 'webp'
  if (type.includes('gif')) return 'gif'
  if (type.includes('jpeg') || type.includes('jpg')) return 'jpg'
  if (type.includes('webm')) return 'webm'
  if (type.includes('quicktime')) return 'mov'
  if (type.includes('mp4')) return 'mp4'
  if (type.includes('mpeg')) return 'mp3'
  if (type.includes('ogg')) return 'ogg'
  if (type.includes('wav')) return 'wav'

  if (kind === 'photo') return 'jpg'
  if (kind === 'video' || kind === 'animation') return 'mp4'
  if (kind === 'audio') return 'mp3'
  if (kind === 'voice') return 'ogg'
  return 'bin'
}

async function fetchGenericMedia(url = '', record = {}) {
  const target = String(url || '').trim()
  if (!/^https?:\/\//i.test(target)) throw new Error('MEDIA_URL_INVALID')

  const response = await fetch(target, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(GENERIC_MEDIA_FETCH_TIMEOUT_MS),
    headers: {
      Accept: '*/*',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/GenericMediaAction',
      ...(record?.headers && typeof record.headers === 'object' ? record.headers : {})
    }
  })

  if (!response.ok) throw new Error(`MEDIA_HTTP_${response.status}`)

  const maxBytes = Math.max(
    1024 * 1024,
    Number(record?.maxBytes || 120 * 1024 * 1024)
  )

  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > maxBytes) throw new Error('MEDIA_TOO_LARGE')

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('MEDIA_EMPTY')
  if (buffer.length > maxBytes) throw new Error('MEDIA_TOO_LARGE')

  return {
    buffer,
    contentType: String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  }
}

function genericInputMedia(buffer, {
  kind = 'auto',
  contentType = '',
  fileName = ''
} = {}) {
  const mediaKind = inferGenericMediaKind(kind, contentType)
  const mime = String(contentType || '').trim() || (
    mediaKind === 'photo' ? 'image/jpeg'
      : mediaKind === 'video' || mediaKind === 'animation' ? 'video/mp4'
        : mediaKind === 'audio' ? 'audio/mpeg'
          : mediaKind === 'voice' ? 'audio/ogg'
            : 'application/octet-stream'
  )

  const name = String(fileName || '').trim() ||
    `meymell_${Date.now()}.${extensionForGenericMedia(mediaKind, mime)}`

  const options = {
    fileName: name,
    fileMime: mime
  }

  if (mediaKind === 'photo') return InputMedia.photo(buffer, options)
  if (mediaKind === 'video') return InputMedia.video(buffer, options)
  if (mediaKind === 'audio') return InputMedia.audio(buffer, options)
  if (mediaKind === 'voice') return InputMedia.voice(buffer, options)
  if (mediaKind === 'animation') return InputMedia.animation(buffer, options)
  return InputMedia.document(buffer, options)
}

async function sendGenericMediaAction(manager, ownerId, chatId, record = {}) {
  const runtime = manager?.get?.(ownerId)
  const client = runtime?.client
  if (!client) throw new Error('USERBOT_OFFLINE')

  let urls = normalizeMediaActionUrls(record?.urls || [])

  // Future module boleh menyimpan resolver async untuk refresh signed URL/API.
  if (typeof record?.resolveUrls === 'function') {
    try {
      const fresh = await record.resolveUrls(record)
      const normalized = normalizeMediaActionUrls(
        Array.isArray(fresh) ? fresh : fresh?.urls || fresh?.url || []
      )
      if (normalized.length) urls = normalized
    } catch (error) {
      console.warn(`[GENERIC MEDIA RESOLVE] ${error?.message || error}`)
    }
  }

  const localBuffer = Buffer.isBuffer(record?.buffer) && record.buffer.length ? record.buffer : null
  if (!urls.length && !localBuffer) throw new Error('MEDIA_ACTION_URL_EMPTY')

  const sent = []
  const total = urls.length || 1

  for (let index = 0; index < total; index++) {
    let media = null
    // Prioritas: buffer lokal (tanpa download ulang). URL jadi cadangan.
    if (localBuffer && index === 0) {
      media = { buffer: localBuffer, contentType: record?.mimeType || 'image/jpeg' }
    } else {
      media = await fetchGenericMedia(urls[index], record)
    }
    const requestedKind = String(record?.kind || 'auto').toLowerCase()
    const actualKind = inferGenericMediaKind(requestedKind, media.contentType)
    const fileName =
      record?.fileNames?.[index] ||
      (index === 0 ? record?.fileName : '') ||
      `meymell_${actualKind}_${index + 1}.${extensionForGenericMedia(actualKind, media.contentType)}`

    try {
      sent.push(await client.sendMedia(
        chatId,
        genericInputMedia(media.buffer, {
          kind: actualKind,
          contentType: record?.mimeType || media.contentType,
          fileName
        })
      ))
    } catch (sendError) {
      // Kalau native photo/video/audio ditolak Telegram, kirim sebagai file.
      if (actualKind === 'document') throw sendError

      console.warn(
        `[GENERIC MEDIA FALLBACK] kind=${actualKind} index=${index}: ` +
        String(sendError?.message || sendError)
      )

      sent.push(await client.sendMedia(
        chatId,
        InputMedia.document(media.buffer, {
          fileName,
          fileMime: record?.mimeType || media.contentType || 'application/octet-stream'
        })
      ))
    }
  }

  if (!sent.length) throw new Error('MEDIA_ACTION_SEND_FAILED')
  return sent
}


export function createControlBot(manager, registry, access) {
  const bot = new Bot(config.botToken)
  const ui = createRichUI({
    token: config.botToken,
    enabled: config.liveRich,
    frameMs: Math.max(45, Number(process.env.CONTROL_RICH_FRAME_MS || 65)),
    minVisibleMs: Math.max(60, Number(process.env.CONTROL_RICH_MIN_VISIBLE_MS || 90)),
    maxFrames: Math.max(2, Number(process.env.CONTROL_RICH_MAX_FRAMES || 3))
  })
  const loginFlows = new Map()
  // Pembelian akses: user -> role yang sedang menunggu foto bukti transfer.
  const pendingAccessPayments = new Map()
  // Live chat one-shot: satu pesan user/owner per giliran, mengikuti pola METAGZ V2.
  const pendingLiveChat = new Map()
  const ACCESS_PAYMENT_TTL_MS = 30 * 60 * 1000
  const pendingModuleBroadcasts = new Map()
  const MODULE_BROADCAST_TTL_MS = Math.max(5 * 60_000, Number(process.env.MODULE_BROADCAST_CONFIRM_TTL_MS || 30 * 60_000))
  let archiveInFlight = null
  let archiveTimer = null
  function activeUserbotIds() {
    return (manager?.list?.() || [])
      .map((row) => Number(row?.userId || row?.id || 0))
      .filter(Boolean)
  }

  function broadcastTargetIds({ includeOwner = false } = {}) {
    const merged = new Set([
      ...startedUserIds(),
      ...activeUserbotIds()
    ])
    if (!includeOwner) merged.delete(ROOT_OWNER_ID)
    return [...merged].filter(Boolean)
  }

  async function notifyOwnerStart(ctx, savedInfo) {
    const from = ctx?.from || {}
    const id = Number(from?.id || 0)
    if (!id) return false

    const username = String(from?.username || '').replace(/^@/, '')
    const fullName = [from?.first_name, from?.last_name]
      .filter(Boolean)
      .join(' ')
      .trim() || '-'
    const row = savedInfo?.row || {}
    const active = manager?.has?.(id) === true
    const isNew = Boolean(savedInfo?.isNew)
    const startCount = Number(row?.startCount || 1)
    const totalSub = Number(savedInfo?.total || 0)
    const lang = String(from?.language_code || '-').toUpperCase()
    const premiumLabel = from?.is_premium ? 'YES' : 'NO'
    const botLabel = String(config.botName || process.env.__UBOT_BRAND_NAME || 'Userbot')

    // Target: link/@username/id → channel. Kosong = owner.
    const resolveNotifyChat = (raw) => {
      const s = String(raw || '').trim()
      if (!s) return null
      if (/^-?\d+$/.test(s)) {
        const n = Number(s)
        return Number.isFinite(n) && n !== 0 ? n : null
      }
      let m = s.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:s\/)?([A-Za-z0-9_]{4,})\/?$/i)
      if (m) return `@${m[1]}`
      m = s.match(/^@?([A-Za-z0-9_]{4,})$/)
      if (m) return `@${m[1]}`
      return null
    }
    const notifyChat = resolveNotifyChat(config.startNotifyChat)
      || resolveNotifyChat(config.logsMakerUbot)
      || ROOT_OWNER_ID

    const thumbRaw = String(config.startNotifyThumb || '').trim()
    const thumbOk = /^https?:\/\/.+/i.test(thumbRaw)
    const thumbBlock = thumbOk
      ? `<figure><img src="${ui.esc(thumbRaw)}"/><figcaption>${premiumEmoji('status')} ${ui.esc(botLabel)} • Start Alert</figcaption></figure>`
      : ''

    const botUsername = String(bot?.botInfo?.username || '').replace(/^@/, '')
    const ubotUrl = String(config.ubotLink || '').trim()
      || (botUsername ? `https://t.me/${botUsername}` : '')
    const channelUrl = String(config.channelUrl || '').trim()
    const ownerUser = String(config.ownerUsername || '').replace(/^@/, '')
    const ownerUrl = ownerUser
      ? `https://t.me/${ownerUser}`
      : String(config.developerUrl || '').trim()

    const btnRows = []
    const topRow = []
    if (ubotUrl) {
      topRow.push(ui.button('LINK UBOT', { url: ubotUrl, style: 'success', emoji: 'rocket' }))
    }
    if (channelUrl) {
      topRow.push(ui.button('INFO CHANNEL', { url: channelUrl, style: 'primary', emoji: 'group' }))
    }
    if (topRow.length) btnRows.push(topRow)

    const bottomRow = []
    if (ownerUrl) {
      bottomRow.push(ui.button('INFO OWNER', { url: ownerUrl, style: 'primary', emoji: 'admin' }))
    }
    if (username) {
      bottomRow.push(ui.button('BUKA PROFILE', { url: `https://t.me/${username}`, style: 'primary', emoji: 'user' }))
    }
    if (bottomRow.length) btnRows.push(bottomRow)

    const replyMarkup = btnRows.length ? { inline_keyboard: btnRows } : undefined
    const statusEmoji = isNew ? 'sparkle' : 'refresh'
    const statusText = isNew ? 'USER BARU' : 'USER KEMBALI'
    const ubotState = active ? 'ONLINE' : 'OFFLINE'

    const html = `
${thumbBlock}
<h2>${premiumEmoji(statusEmoji)} ${statusText} START ${ui.esc(botLabel)}</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Nama</th><td><b>${ui.esc(fullName)}</b></td></tr>
<tr><th>${premiumEmoji('tag')} Username</th><td>${username ? `<b>@${ui.esc(username)}</b>` : '<b>—</b>'}</td></tr>
<tr><th>${premiumEmoji('id')} User ID</th><td><code>${id}</code></td></tr>
<tr><th>${premiumEmoji('star')} Premium</th><td><b>${premiumLabel}</b></td></tr>
<tr><th>${premiumEmoji('info')} Bahasa</th><td><code>${ui.esc(lang)}</code></td></tr>
<tr><th>${premiumEmoji('status')} Userbot</th><td><b>${ubotState}</b></td></tr>
<tr><th>${premiumEmoji('refresh')} Start Ke</th><td><b>#${startCount}</b></td></tr>
<tr><th>${premiumEmoji('group')} Subscriber</th><td><b>${totalSub}</b></td></tr>
</table>
<blockquote>${premiumEmoji('check')} Tersimpan untuk broadcast & update module • ${ui.esc(botLabel)}</blockquote>`.trim()

    const targets = new Set(
      [notifyChat, ROOT_OWNER_ID].filter((x) => {
        if (x == null || x === '' || x === 0) return false
        if (typeof x === 'number') return Number.isFinite(x) && x !== 0
        if (typeof x === 'string') return /^@?[A-Za-z0-9_]{4,}$/.test(x) || /^-?\d+$/.test(x)
        return false
      })
    )
    let ok = false
    for (const chatId of targets) {
      try {
        const sent = await ui.sendRich(chatId, html, {
          replyMarkup,
          skipCredits: true,
          disableWebPagePreview: true
        })
        ok = true
        try {
          const mid = extractMsgId(sent)
          if (mid && replyMarkup) {
            startControlRgb(ui, {
              chatId: typeof chatId === 'number' ? chatId : 0,
              messageId: mid,
              ownerId: ROOT_OWNER_ID,
              html,
              markup: replyMarkup,
              skipCredits: true,   // sama dengan sendRich(skipCredits) -> edit konsisten
              startDelayMs: 1500   // langsung RGB otomatis, tanpa perlu tombol dipencet
            })
          }
        } catch (rgbErr) {
          console.warn(`[START NOTIFY RGB] chat=${chatId}: ${rgbErr?.message || rgbErr}`)
        }
      } catch (error) {
        console.warn(`[START NOTIFY] chat=${chatId} user=${id}: ${error?.message || error}`)
        try {
          const plain = [
            `${isNew ? '✨' : '🔄'} ${statusText} START ${botLabel}`,
            `👤 ${fullName}`,
            `🏷️ ${username ? '@' + username : '—'}`,
            `🆔 ${id}`,
            `⭐ Premium: ${premiumLabel}`,
            `⚡️ Userbot: ${ubotState}`,
            `🔄 Start #${startCount} • 👥 ${totalSub}`
          ].join('\n')
          await bot.api.sendMessage(chatId, plain, {
            reply_markup: replyMarkup,
            link_preview_options: { is_disabled: true }
          })
          ok = true
        } catch (e2) {
          console.warn(`[START NOTIFY FALLBACK] chat=${chatId}: ${e2?.message || e2}`)
        }
      }
    }
    return ok
  }

  function moduleUpdateHtml(diff = {}) {
    const added = Array.isArray(diff?.added) ? diff.added : []
    const updated = Array.isArray(diff?.updated) ? diff.updated : []
    const removed = Array.isArray(diff?.removed) ? diff.removed : []
    const names = [
      ...added.map((m) => ['check', 'BARU', m]),
      ...updated.map((m) => ['refresh', 'UPDATE', m]),
      ...removed.map((m) => ['cancel', 'HAPUS', m])
    ].slice(0, 18)

    const body = names.map(([icon, label, mod]) => `
<tr>
<th>${premiumEmoji(icon)} ${label}</th>
<td><b>${ui.esc(mod?.title || mod?.name || mod?.key || 'Module')}</b>${mod?.file ? `<br><code>${ui.esc(mod.file)}</code>` : ''}</td>
</tr>`).join('')

    return `
<h2>${premiumEmoji('refresh')} MODULE USERBOT UPDATE</h2>
<table bordered striped>
<tr><th>${premiumEmoji('check')} Ditambah</th><td><b>${added.length}</b></td></tr>
<tr><th>${premiumEmoji('rocket')} Diupdate</th><td><b>${updated.length}</b></td></tr>
<tr><th>${premiumEmoji('cancel')} Dihapus</th><td><b>${removed.length}</b></td></tr>
<tr><th>${premiumEmoji('module')} Total Aktif</th><td><b>${registry.modules().length}</b></td></tr>
</table>
${body ? `<h3>${premiumEmoji('module')} DETAIL</h3><table bordered striped>${body}</table>` : ''}
<blockquote>${premiumEmoji('sparkle')} Module sudah diperbarui otomatis. Gunakan menu Help untuk melihat fitur terbaru.</blockquote>`
  }

  function moduleBroadcastToken() {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`
  }

  function writePendingModuleBroadcast(token, row = null) {
    try {
      fs.mkdirSync(path.dirname(MODULE_BROADCAST_PENDING_FILE), { recursive: true })
      if (!row) {
        try { fs.unlinkSync(MODULE_BROADCAST_PENDING_FILE) } catch {}
        return true
      }

      const payload = {
        version: 1,
        token: String(token || ''),
        createdAt: Number(row?.createdAt || Date.now()),
        targetCount: Number(row?.targetCount || 0),
        diff: JSON.parse(JSON.stringify(row?.diff || {}))
      }
      const tmp = `${MODULE_BROADCAST_PENDING_FILE}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 })
      fs.renameSync(tmp, MODULE_BROADCAST_PENDING_FILE)
      return true
    } catch (error) {
      console.warn(`[MODULE BROADCAST PENDING SAVE] ${error?.message || error}`)
      return false
    }
  }

  function readPendingModuleBroadcast(preferredToken = '') {
    const wanted = String(preferredToken || '')

    if (wanted && pendingModuleBroadcasts.has(wanted)) {
      return { token: wanted, row: pendingModuleBroadcasts.get(wanted) }
    }

    if (!wanted && pendingModuleBroadcasts.size) {
      const rows = [...pendingModuleBroadcasts.entries()]
        .sort((a, b) => Number(b?.[1]?.createdAt || 0) - Number(a?.[1]?.createdAt || 0))
      if (rows[0]) return { token: rows[0][0], row: rows[0][1] }
    }

    try {
      if (!fs.existsSync(MODULE_BROADCAST_PENDING_FILE)) return null
      const saved = JSON.parse(fs.readFileSync(MODULE_BROADCAST_PENDING_FILE, 'utf8'))
      const token = String(saved?.token || '')
      if (!token || (wanted && token !== wanted)) return null
      const row = {
        diff: saved?.diff || {},
        createdAt: Number(saved?.createdAt || 0),
        targetCount: Number(saved?.targetCount || 0)
      }
      pendingModuleBroadcasts.set(token, row)
      return { token, row }
    } catch (error) {
      console.warn(`[MODULE BROADCAST PENDING READ] ${error?.message || error}`)
      return null
    }
  }

  function removePendingModuleBroadcast(token = '') {
    const key = String(token || '')
    if (key) pendingModuleBroadcasts.delete(key)
    try {
      if (!fs.existsSync(MODULE_BROADCAST_PENDING_FILE)) return
      const saved = JSON.parse(fs.readFileSync(MODULE_BROADCAST_PENDING_FILE, 'utf8'))
      if (!key || String(saved?.token || '') === key) {
        try { fs.unlinkSync(MODULE_BROADCAST_PENDING_FILE) } catch {}
      }
    } catch {
      try { fs.unlinkSync(MODULE_BROADCAST_PENDING_FILE) } catch {}
    }
  }

  function cleanPendingModuleBroadcasts() {
    const now = Date.now()
    for (const [token, row] of pendingModuleBroadcasts.entries()) {
      if (now - Number(row?.createdAt || 0) > MODULE_BROADCAST_TTL_MS) {
        pendingModuleBroadcasts.delete(token)
      }
    }

    const saved = readPendingModuleBroadcast('')
    if (saved && now - Number(saved.row?.createdAt || 0) > MODULE_BROADCAST_TTL_MS) {
      removePendingModuleBroadcast(saved.token)
    }
  }

  function moduleBroadcastConfirmMarkup() {
    // Callback dibuat pendek dan statis agar stabil di Rich Message terbaru.
    // Pending update disimpan ke disk sehingga tombol tetap bekerja walau runtime
    // sempat restart setelah module watcher mengirim preview.
    return {
      inline_keyboard: [
        [
          ui.button('KONFIRMASI BROADCAST', {
            callbackData: 'modbc:yes',
            style: 'success',
            emoji: 'check'
          })
        ],
        [
          ui.button('BATALKAN', {
            callbackData: 'modbc:no',
            style: 'danger',
            emoji: 'cancel'
          }),
          ui.button('BUKA HELP', {
            callbackData: 'ui:help:0',
            style: 'primary',
            emoji: 'module'
          })
        ]
      ]
    }
  }

  async function broadcastConfirmedModuleUpdate(diff = {}) {
    const targets = broadcastTargetIds({ includeOwner: false })
    const botUsername = String(bot.botInfo?.username || '').replace(/^@/, '')
    const markup = botUsername
      ? {
          inline_keyboard: [[
            ui.button('BUKA HELP', {
              url: `https://t.me/${botUsername}?start=help`,
              style: 'primary',
              emoji: 'module'
            })
          ]]
        }
      : undefined

    const html = moduleUpdateHtml(diff)
    let sent = 0
    const failures = []

    for (const id of targets) {
      try {
        await ui.sendRich(id, html, { replyMarkup: markup })
        sent++
      } catch (error) {
        failures.push({ id, error: String(error?.message || error) })
      }
      await new Promise((resolve) => setTimeout(resolve, 120))
    }

    return { attempted: targets.length, sent, failed: failures.length, failures }
  }

  async function notifyModuleSubscribers(diff = {}) {
    cleanPendingModuleBroadcasts()
    const token = moduleBroadcastToken()
    const targets = broadcastTargetIds({ includeOwner: false })
    const pendingRow = {
      diff,
      createdAt: Date.now(),
      targetCount: targets.length
    }
    pendingModuleBroadcasts.set(token, pendingRow)
    writePendingModuleBroadcast(token, pendingRow)

    const preview = `${moduleUpdateHtml(diff)}
<hr>
<h3>${premiumEmoji('admin')} KONFIRMASI OWNER</h3>
<table bordered striped>
<tr><th>${premiumEmoji('group')} Target Broadcast</th><td><b>${targets.length}</b> user</td></tr>
<tr><th>${premiumEmoji('status')} Status</th><td><b>MENUNGGU KONFIRMASI</b></td></tr>
</table>
<p>${premiumEmoji('info')} Update <b>belum</b> dikirim ke subscriber. Tekan tombol konfirmasi jika sudah siap.</p>`

    try {
      await ui.sendRich(ROOT_OWNER_ID, preview, {
        replyMarkup: moduleBroadcastConfirmMarkup()
      })
      return { attempted: 1, sent: 1, failed: 0, pending: true, targets: targets.length }
    } catch (error) {
      removePendingModuleBroadcast(token)
      return {
        attempted: 1,
        sent: 0,
        failed: 1,
        pending: false,
        failures: [{ id: ROOT_OWNER_ID, error: String(error?.message || error) }]
      }
    }
  }

  async function sendOwnerArchive(reason = 'startup') {
    if (archiveInFlight) return archiveInFlight

    archiveInFlight = (async () => {
      const projectRoot = path.resolve(process.cwd())
      const tempPath = path.resolve('/tmp', OWNER_ARCHIVE_NAME)
      try {
        await bot.api.sendChatAction(ROOT_OWNER_ID, 'upload_document').catch(() => {})
        const built = await buildProjectZipToFile(projectRoot, tempPath)

        const caption = `${premiumEmoji('box')} <b>AUTO ARCHIVE USERBOT</b>\n\n` +
          `${premiumEmoji('info')} Reason: <code>${ui.esc(reason)}</code>\n` +
          `${premiumEmoji('module')} File: <b>${built.fileCount}</b>\n` +
          `${premiumEmoji('chart')} ZIP: <b>${(built.zipBytes / 1024 / 1024).toFixed(2)} MB</b>\n` +
          `${premiumEmoji('lock')} <b>OWNER ONLY • ${ROOT_OWNER_ID}</b>`

        await bot.api.sendDocument(
          ROOT_OWNER_ID,
          new InputFile(tempPath, OWNER_ARCHIVE_NAME),
          {
            caption,
            parse_mode: 'HTML'
          }
        )

        console.log(
          `[AUTO ARCHIVE] owner=${ROOT_OWNER_ID} files=${built.fileCount} ` +
          `zip=${built.zipBytes} reason=${reason}`
        )
        return { ok: true, ...built }
      } catch (error) {
        console.error(`[AUTO ARCHIVE FAIL] ${error?.message || error}`)
        return { ok: false, error: String(error?.message || error) }
      } finally {
        try { fs.unlinkSync(tempPath) } catch {}
      }
    })()

    try {
      return await archiveInFlight
    } finally {
      archiveInFlight = null
    }
  }

  function scheduleOwnerArchive(reason = 'module-update', delayMs = 12000) {
    // Hard guard: auto archive hanya module baru / fitur(command) baru.
    // /backup manual tetap memanggil sendOwnerArchive() langsung.
    const safeReason = String(reason || '')
    const allowedReason = /^(?:module-new|feature-new):/i.test(safeReason)
    if (!allowedReason) {
      console.log(`[AUTO ARCHIVE] skip reason=${safeReason || '-'} allowed=NEW_ONLY`)
      return false
    }

    const enabled = /^(?:1|true|yes|on)$/i.test(
      String(process.env.USERBOT_AUTO_ARCHIVE || '')
    )
    if (!enabled) return false

    if (archiveTimer) clearTimeout(archiveTimer)
    archiveTimer = setTimeout(() => {
      archiveTimer = null

      // Walaupun auto archive diaktifkan, jangan mulai ketika startup/reconnect
      // userbot sedang sibuk. Coba lagi sesudah satu menit.
      if (manager?.startupBusy || manager?.reconnectBusy) {
        console.log(`[AUTO ARCHIVE] deferred reason=${reason} userbot-busy=YES`)
        scheduleOwnerArchive(reason, 60_000)
        return
      }

      sendOwnerArchive(reason).catch(() => {})
    }, Math.max(5000, Number(delayMs) || 12000))
    archiveTimer.unref?.()
    return true
  }

  bot.catch((err) => console.error('[BOT ERROR]', err.error || err))

  // ANTI-LEMOT: grammy bot.start() memproses update SATU PER SATU. Satu handler
  // lama (restart userbot, broadcast, ui.live menunggu Telegram) menahan semua
  // update lain — termasuk callback tombol rich userbot — sehingga bot terlihat
  // tidak respon. Middleware ini menjalankan handler tanpa menahan polling, tetap
  // berurutan per chat agar alur login/OTP tidak kacau.
  {
    const updateQueues = new Map()
    const HANDLER_QUEUE_CAP_MS = Math.max(15_000, Number(process.env.BOT_HANDLER_QUEUE_CAP_MS || 90_000))
    bot.use((ctx, next) => {
      const key = String(
        ctx.chat?.id ??
        ctx.from?.id ??
        ctx.update?.inline_query?.from?.id ??
        ctx.update?.chosen_inline_result?.from?.id ??
        'global'
      )
      const prev = updateQueues.get(key) || Promise.resolve()
      const run = prev.then(async () => {
        let timer = null
        try {
          await Promise.race([
            Promise.resolve().then(() => next()),
            // handler macet tidak boleh memblokir chat ini selamanya
            new Promise((resolve) => {
              timer = setTimeout(resolve, HANDLER_QUEUE_CAP_MS)
              timer.unref?.()
            })
          ])
        } catch (error) {
          console.error('[BOT HANDLER]', error?.error || error?.message || error)
        } finally {
          if (timer) clearTimeout(timer)
        }
      })
      updateQueues.set(key, run)
      run.finally(() => {
        if (updateQueues.get(key) === run) updateQueues.delete(key)
      })
      // Jangan di-await → loop polling langsung lanjut ke update berikutnya.
      return undefined
    })
  }

  // MEYMELL_OWNER_RICH_RELAY_MIDDLEWARE_V1
  globalThis[Symbol.for('celine.ownerRichRelay.botApi.v1')] = bot.api
  bot.use(async (ctx, next) => {
    const hook = globalThis[Symbol.for('celine.ownerRichRelay.botUpdate.v1')]
    if (typeof hook === 'function') {
      try { hook(ctx) } catch (error) { console.error('[OWNER RICH RELAY]', error?.message || error) }
    }
    return next()
  })


  bot.use(async (ctx, next) => {
    if (ctx.from) access?.observeUser(ctx.from)
    await next()
  })

  function clearFlow(userId) {
    const id = Number(userId)
    const flow = loginFlows.get(id)
    if (flow?.timer) clearTimeout(flow.timer)
    loginFlows.delete(id)
  }

  async function cancelFlow(userId) {
    const id = Number(userId)
    clearFlow(id)
    await manager.cancelLogin(id).catch(() => {})
  }

  function setFlow(userId, value, chatId) {
    const id = Number(userId)
    clearFlow(id)
    const flow = { ...value }
    flow.timer = setTimeout(async () => {
      loginFlows.delete(id)
      await manager.cancelLogin(id).catch(() => {})
      await ui.sendRich(chatId, `
<h2>${premiumEmoji('time')} SESI CONNECT EXPIRED</h2>
<blockquote>${premiumEmoji('info')} Waktu input habis. Tekan <b>Buat Userbot</b> untuk memulai ulang.</blockquote>`).catch(() => {})
    }, LOGIN_TIMEOUT_MS)
    flow.timer.unref?.()
    loginFlows.set(id, flow)
    return flow
  }

  async function requireForceJoin(ctx) {
    try {
      const enabled = String(process.env.FORCE_JOIN_ENABLED ?? 'true').toLowerCase() !== 'false'
      if (!enabled) return true
      const userId = Number(ctx.from?.id || ctx.callbackQuery?.from?.id || 0)
      if (!userId) return true
      // Owner & DEVS bypass
      if (userId === Number(config.ownerId || 0)) return true
      const devs = config.devs || []
      if (devs.includes(userId) || devs.map(Number).includes(userId)) return true

      const { ok, missing } = await checkUserJoined(ui, userId)
      if (ok) return true
      // Tidak ada list join → anggap lolos
      if (!missing || !missing.length) return true

      const thumb = String(process.env.FORCE_JOIN_THUMB || process.env.HELP_PHOTO_1 || '').trim()
      const html = forceJoinHtml(missing, thumb)
      const markup = forceJoinKeyboard(ui, missing)
      const chatId = Number(
        ctx.chat?.id ||
        ctx.callbackQuery?.message?.chat?.id ||
        userId ||
        0
      )
      // Hanya answerCallback jika ini memang callback tombol (bukan /start teks)
      if (ctx.callbackQuery) {
        await ctx.answerCallbackQuery({ text: 'Join dulu sebelum lanjut.', show_alert: false }).catch(() => {})
      }
      if (chatId) {
        await ui.live(chatId, html, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: markup,
          thinkingText: 'Cek membership...'
        }).catch((e) => {
          console.warn('[FORCE JOIN] send fail:', e?.message || e)
          // fallback plain text
          return ctx.reply?.(
            '⛔ Akses dibatasi. Join channel/group wajib dulu.\n' +
            missing.map((m) => (m.invite || (m.username ? 'https://t.me/' + m.username : m.id))).join('\n')
          ).catch(() => {})
        })
      } else {
        console.warn('[FORCE JOIN] no chatId for user', userId)
      }
      return false
    } catch (e) {
      console.warn('[FORCE JOIN] error:', e?.message || e)
      // Jangan blokir total kalau cek error — biar bot tetap bisa start
      return true
    }
  }

  async function sendHome(ctx) {
    if (!(await requireForceJoin(ctx))) return
    const viewerId = Number(ctx.from?.id || 0)
    let online = manager.has(viewerId)

    // Ambil snapshot lokal secepat mungkin. Jika session tersimpan tetapi runtime
    // belum online (mis. sesaat setelah restart panel), nyalakan otomatis di
    // background. Home hanya menunggu sebentar agar tombol tetap fast-response.
    const [savedResult, prefixes] = await Promise.all([
      online
        ? Promise.resolve(true)
        : manager.isSaved(viewerId).catch(() => false),
      getPrefix(viewerId).catch(() => [config.defaultPrefix])
    ])

    const saved = Boolean(savedResult)
    const accessInfo = access?.get(viewerId)

    if (!online && saved && accessInfo?.active) {
      const heal = manager.ensureOnline(viewerId, {
        reason: 'home-self-heal'
      })

      await Promise.race([
        heal.catch(() => null),
        new Promise((resolve) => setTimeout(resolve, 650))
      ])

      heal.catch(() => {})
      online = manager.has(viewerId)
    }

    const prefix = userPrefix(prefixes)

    // ctx.from sudah membawa data user dari update Telegram, jadi tidak perlu
    // getChat/getUser network request tambahan hanya untuk menu Home.
    const viewerName = ui.esc(
      [ctx.from?.first_name, ctx.from?.last_name]
        .filter(Boolean)
        .join(' ') ||
      ctx.from?.username ||
      'Telegram User'
    )
    const viewerUsername = ui.esc(String(ctx.from?.username || ''))

    const bodyHtml = homeHtml(manager, registry, {
      viewerId,
      online,
      saved,
      accessInfo,
      prefix,
      viewerName,
      viewerUsername
    })

    // Multi-thumbnail slideshow (native Telegram) + sound seperti di Help
    const media = helpMediaBlock({
      videos: [],
      photos: config.helpPhotos
    }, {
      photoOnly: true,
      preferPhoto: true,
      allowVideo: false
    })
    const audio = helpAudioBlock(config.helpAudio)
    const html = `${media}\n\n${bodyHtml}\n\n${audio}`.trim()

    const hasAccess = Boolean(accessInfo?.active)
    const canClaimTrial = !hasAccess && !hasClaimedTrial(viewerId) && !access?.get?.(viewerId)?.isTrial

    const homeChatId = Number(
      ctx.chat?.id ||
      ctx.callbackQuery?.message?.chat?.id ||
      ctx.from?.id ||
      ctx.callbackQuery?.from?.id ||
      0
    )
    if (!homeChatId) {
      await ctx.answerCallbackQuery({ text: 'Chat tidak tersedia.', show_alert: true }).catch(() => {})
      return
    }
    const homeMarkup = homeKeyboard(ui, {
      online,
      saved,
      owner: ownerOnly(ctx, access),
      hasAccess,
      canClaimTrial
    })
    stopAllRgbForChat(homeChatId)
    const homeRes = await ui.live(homeChatId, html, {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: homeMarkup,
      thinkingText: 'Memuat akun & userbot...'
    })
    try {
      const mid = extractMsgId(homeRes)
      if (mid) {
        startControlRgb(ui, {
          chatId: homeChatId,
          messageId: mid,
          ownerId: Number(ctx.from?.id || viewerId || 0),
          html,
          markup: homeMarkup
        })
      }
    } catch (e) {
      console.warn('[CONTROL RGB home]', e?.message || e)
    }
    return homeRes
  }


  async function sendHelp(ctx, page = 0) {
    try {
      if (!(await requireForceJoin(ctx))) return
      const cq = ctx?.callbackQuery || null
      const from = ctx?.from || cq?.from || null
      const userId = Number(from?.id || 0)
      const prefixes = await getPrefix(userId).catch(() => [config.defaultPrefix])
      const prefix = userPrefix(prefixes)
      const runtime = userId ? manager.get(userId) : null
      const ubotUsername = String(runtime?.self?.username || from?.username || '').replace(/^@/, '')
      const viewer = helpViewer(access, userId, {
        userbotUsername: ubotUsername,
        viewerUsername: ubotUsername,
        viewerId: userId
      })
      const data = categoryHelpPage(registry, page, prefix, viewer)
      const helpChatId = Number(
        ctx?.chat?.id ||
        cq?.message?.chat?.id ||
        0
      )
      const markup = categoryHelpKeyboard(ui, registry, data.page)
      const htmlForRgb = typeof stripRichMediaTags === 'function'
        ? stripRichMediaTags(data.html, { keepAudio: true })
        : data.html

      const launchRgb = (result, chatId, inlineId = '') => {
        if (!config.rgbButtons || !result) return
        const msgId = Number(result?.message_id || result?.messageId || 0)
        if (!msgId && !inlineId) return
        // Stop previous animation on this chat
        if (chatId) stopAllRgbForChat(chatId)
        startRgbCycle({
          ui,
          chatId: chatId || 0,
          messageId: msgId,
          inlineMessageId: inlineId || '',
          ownerId: userId,
          html: htmlForRgb,
          buildMarkup: (style, frame) => categoryHelpKeyboard(ui, registry, data.page, style, frame),
          styles: config.rgbStyles?.length ? config.rgbStyles : ['primary', 'success', 'danger'],
          delayMs: config.rgbDelayMs || 3500,
          groupDelayMs: config.rgbGroupDelayMs || 3500,
          waveSteps: config.rgbWaveSteps,
          waveStepMs: config.rgbWaveStepMs,
          maxCycles: config.rgbMaxCycles ?? 40,
          startDelayMs: config.rgbStartDelayMs || 3000
        })
      }

      if (!helpChatId) {
        const inlineId = cq?.inline_message_id
        if (inlineId) {
          try {
            if (typeof ui.editRich === 'function') {
              const res = await ui.editRich({ inlineMessageId: inlineId, html: data.html, replyMarkup: markup, retries: 2 })
              launchRgb(res || { message_id: 0 }, 0, inlineId)
              return res
            }
            if (typeof ui.liveInline === 'function') {
              return await ui.liveInline(inlineId, data.html, { replyMarkup: markup })
            }
          } catch (e) {
            console.warn('[sendHelp inline]', e?.message || e)
          }
        }
        if (userId) {
          const res = await ui.live(userId, data.html, {
            chatType: 'private',
            replyMarkup: markup,
            thinkingText: 'Menyusun kategori fitur...'
          })
          launchRgb(res, userId)
          return res
        }
        await ctx?.answerCallbackQuery?.({ text: 'Chat tidak tersedia untuk navigasi.', show_alert: true }).catch(() => {})
        return
      }
      // Stop any previous RGB on this chat before new help
      stopAllRgbForChat(helpChatId)
      const res = await ui.live(helpChatId, data.html, {
        chatType: ctx?.chat?.type || cq?.message?.chat?.type || 'private',
        replyMarkup: markup,
        thinkingText: 'Menyusun kategori fitur...'
      })
      launchRgb(res, helpChatId)
      return res
    } catch (err) {
      console.error('[sendHelp]', err?.message || err)
      try {
        await ctx?.answerCallbackQuery?.({ text: 'Gagal memuat help.', show_alert: false })
      } catch {}
    }
  }

  // Renderer yang dipakai UserbotManager untuk mencoba mengirim Help langsung
  // melalui BOT_TOKEN. Callback tetap memakai prefix ih: agar satu handler dapat
  // mengedit baik pesan direct-bot maupun inline message.
  manager.controlHelpRenderer = async ({
    ownerId,
    page = 0,
    viewerUsername = ''
  } = {}) => {
    const id = Number(ownerId || 0)
    const prefixes = await getPrefix(id).catch(() => [config.defaultPrefix])
    const prefix = userPrefix(prefixes)
    const runtime = manager.get(id)
    const ubotUsername = String(runtime?.self?.username || viewerUsername || '').replace(/^@/, '')
    const viewer = helpViewer(access, id, {
      userbotUsername: ubotUsername,
      viewerUsername: viewerUsername || ubotUsername,
      viewerId: id
    })
    const data = categoryHelpPage(registry, page, prefix, viewer)

    return {
      html: data.html,
      replyMarkup: categoryHelpKeyboard(ui, registry, data.page),
      page: data.page,
      totalPages: data.totalPages
    }
  }

  async function sendStatus(ctx) {
    const chatId = Number(ctx?.chat?.id || ctx?.callbackQuery?.message?.chat?.id || 0)
    if (!chatId) {
      await ctx?.answerCallbackQuery?.({ text: 'Buka chat privat bot untuk status.', show_alert: true }).catch(() => {})
      return
    }
    return ui.live(chatId, statusHtml(manager, registry), {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: {
        inline_keyboard: [[
          ui.button('Help', { callbackData: 'ui:help:0', style: 'primary', emoji: 'module' }),
          ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })
        ]]
      },
      thinkingText: 'Membaca status sistem...'
    })
  }

  async function sendMyUserbot(ctx) {
    const userId = Number(ctx.from?.id || 0)
    let online = manager.has(userId)
    let runtime = manager.get(userId)
    const saved = online ? true : await manager.isSaved(userId).catch(() => false)
    const [prefixes, accessInfo] = await Promise.all([
      getPrefix(userId),
      Promise.resolve(access?.get(userId))
    ])

    if (!online && saved && accessInfo?.active) {
      const heal = manager.ensureOnline(userId, { reason: 'status-self-heal' })
      await Promise.race([
        heal.catch(() => null),
        new Promise((resolve) => setTimeout(resolve, 650))
      ])
      heal.catch(() => {})
      online = manager.has(userId)
      runtime = manager.get(userId)
    }

    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), userbotStatusHtml({
      userId,
      online,
      saved,
      self: online ? runtime?.self : null,
      prefixes,
      accessInfo
    }), {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: homeKeyboard(ui, { online, saved, owner: ownerOnly(ctx, access) }),
      thinkingText: 'Membaca userbot Anda...'
    })
  }

  async function beginConnect(ctx) {
    const userId = Number(ctx.from?.id || 0)
    if (ctx.chat?.type !== 'private') {
      return ctx.reply('Buka bot ini lewat private chat untuk menghubungkan userbot.')
    }

    const accessInfo = access?.get(userId)
    if (!accessInfo?.active) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} AKSES USERBOT BELUM AKTIF</h2>
<table bordered striped>
<tr><th>${premiumEmoji('id')} User ID</th><td><code>${userId}</code></td></tr>
<tr><th>${premiumEmoji('star')} Title</th><td><b>BELUM AKTIF</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Minta owner menambahkan akses Premium/Seller/Admin/Owner terlebih dahulu.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Memeriksa akses...'
      })
    }

    if (manager.has(userId)) return sendMyUserbot(ctx)
    const saved = await manager.isSaved(userId).catch(() => false)
    if (saved) {
      const reconnect = manager.ensureOnline(userId, {
        reason: 'connect-self-heal',
        force: true
      })

      await Promise.race([
        reconnect.catch(() => null),
        new Promise((resolve) => setTimeout(resolve, 800))
      ])
      reconnect.catch(() => {})

      if (manager.has(userId)) return sendMyUserbot(ctx)

      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('refresh')} AUTO RECONNECT BERJALAN</h2>
<table bordered striped>
<tr><th>${premiumEmoji('database')} Session</th><td><b>TERSIMPAN</b></td></tr>
<tr><th>${premiumEmoji('status')} Runtime</th><td><b>SEDANG DIHIDUPKAN OTOMATIS</b></td></tr>
<tr><th>${premiumEmoji('refresh')} Watchdog</th><td><b>AKTIF</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Tidak perlu menekan Aktifkan Ulang. Sistem akan terus mencoba session tersimpan sampai online selama session dan akses masih valid.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: { inline_keyboard: [[
          ui.button('Status Saya', { callbackData: 'ubot:status', style: 'primary', emoji: 'status' }),
          ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })
        ]] },
        thinkingText: 'Menyalakan session otomatis...'
      })
    }

    await cancelFlow(userId)
    setFlow(userId, { stage: 'phone' }, ctx.chat.id)

    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('rocket')} BUAT USERBOT</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Akun</th><td>Harus akun Telegram yang sama dengan ID <code>${userId}</code></td></tr>
<tr><th>${premiumEmoji('info')} Langkah 1</th><td>Kirim nomor Telegram dengan kode negara.</td></tr>
<tr><th>${premiumEmoji('tag')} Contoh</th><td><code>+628123456789</code></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Setelah ini Telegram akan mengirim OTP ke akun Anda. Ketik <code>/cancel</code> untuk batal.</blockquote>`, {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: { inline_keyboard: [[
        ui.button('Batalkan', { callbackData: 'ubot:cancel', style: 'danger', emoji: 'cancel' })
      ]] },
      thinkingText: 'Menyiapkan koneksi aman...'
    })
  }


  // Guest Chat native: ketika akun userbot menandai control bot,
  // Telegram menyediakan guest_query_id (bot tak harus join grup).
  // Cek nonce + identitas sebelum mengambil payload; jangan proses mention lain.
  async function answerBridgeUpdate(ctx) {
    const guest = ctx.update?.guest_message || null
    const regular = guest ? null : (ctx.update?.message || null)
    const msg = guest || regular
    const owner = Number(msg?.guest_bot_caller_user?.id || msg?.from?.id || 0)
    const invocation = getGuestInvocation(msg?.text || '', owner, msg?.chat?.id, {
      guestPrivateChat: Boolean(guest?.guest_query_id && msg?.chat?.type === 'private')
    })
    if (!invocation) return false
    try {
      const found = /^ubrichguest:(\d+):([A-Za-z0-9_-]+)$/.exec(invocation.query)
      const payload = found && Number(found[1]) === owner
        ? getRichPayload(found[2], owner)
        : null
      if (!payload) throw new Error('GUEST_RICH_PAYLOAD_EXPIRED')
      // Tombol tempel di body Rich (tg-button-row), sama seperti path inline
      let guestHtml = String(payload.html || '')
      let guestMarkup = payload.replyMarkup
      try {
        const emb = typeof ui.embedBodyButtons === 'function' && guestMarkup
          ? ui.embedBodyButtons(guestHtml, guestMarkup)
          : null
        if (emb?.html) {
          guestHtml = emb.html
          guestMarkup = undefined
        }
      } catch (_) {}
      const result = {
        type: 'article',
        id: `guest-${invocation.nonce}`,
        title: payload.title || `${config.botName} Rich`,
        description: payload.description || 'Guest Chat Mode',
        input_message_content: { rich_message: richPayloadInput({ ...payload, html: guestHtml }) },
        ...(guestMarkup ? { reply_markup: guestMarkup } : {})
      }
      if (guest?.guest_query_id) {
        const sentGuest = await ui.call('answerGuestQuery', {
          guest_query_id: guest.guest_query_id,
          result
        })
        if (payload.rgb && payload.replyMarkup) {
          console.log('[RGB] answerGuestQuery result keys:', Object.keys(sentGuest || {}).join(',') || '(kosong)')
          startHelpRgb(ui, {
            inlineMessageId: String(sentGuest?.inline_message_id || ''),
            chatId: Number(sentGuest?.chat?.id || sentGuest?.chat_id || 0),
            messageId: Number(sentGuest?.message_id || 0),
            ownerId: owner,
            html: payload.html,
            markup: payload.replyMarkup
          })
        }
        // JANGAN deleteMessage di path guest_query_id.
        // Pada beberapa client/API, answerGuestQuery menempel ke message yang sama
        // dengan pemicu #gb_ — menghapusnya = menghapus hasil fitur.
        // Hapus #gb_ ditangani userbot hanya jika teks masih mengandung #gb_.
      } else {
        // Bot yang sudah menjadi member menerima message biasa, bukan guest.
        // Kirim pesan BARU agar custom emoji tidak rusak akibat edit.
        const sentMsg = await ui.sendRich(msg.chat.id, payload.html, {
          replyMarkup: payload.replyMarkup,
          ...(payload.media?.length ? { media: payload.media } : {})
        })
        if (payload.rgb) {
          startHelpRgb(ui, {
            chatId: Number(msg.chat.id),
            messageId: Number(sentMsg?.message_id || 0),
            ownerId: owner,
            html: payload.html,
            markup: payload.replyMarkup
          })
        }
        // Path non-guest: aman hapus pemicu #gb_ (pesan terpisah)
        try {
          const triggerId = msg?.message_id || msg?.id
          const chatId = msg?.chat?.id
          if (triggerId && chatId) {
            const del = () => ui.call('deleteMessage', {
              chat_id: chatId,
              message_id: triggerId
            }).catch(() => {})
            await del()
            setTimeout(() => { del() }, 800)
          }
        } catch (_) {}
      }
      finishGuestInvocation(invocation.nonce)
    } catch (error) {
      finishGuestInvocation(invocation.nonce, error)
      console.warn(`[GUEST BRIDGE ERROR] guest=${Boolean(guest?.guest_query_id)} owner=${owner} ${error?.message || error}`)
    }
    return true
  }

  bot.use(async (ctx, next) => {
    if (await answerBridgeUpdate(ctx)) return
    return next()
  })

  // Emoji premium untuk hasil inline dari akun non-Premium (lihat inline-premium.js)
  installInlinePremium(bot, ui)

  // ==========================================================
  // INLINE MESSAGE ID (pola .report Celine V260)
  // Pesan rich "via @bot" hanya bisa di-edit bot lewat inline_message_id.
  // Jalur 1: chosen_inline_result (BotFather → Inline Feedback aktif).
  // Jalur 2: callback_query tombol "cfdp:id:<key>" yang ditekan otomatis oleh
  //          akun userbot (self-click) — tidak butuh Inline Feedback.
  // ==========================================================
  bot.on('chosen_inline_result', async (ctx, next) => {
    try {
      const r = ctx.chosenInlineResult || ctx.update?.chosen_inline_result
      // Help userbot tampil pertama kali -> langsung animasi RGB (butuh Inline Feedback aktif)
      if (/^help-\d+$/.test(String(r?.result_id || '')) && r?.inline_message_id) {
        const uid = Number(r.from?.id || 0)
        const pend = helpInlinePending.get(uid)
        helpInlinePending.delete(uid)
        if (pend && Date.now() - pend.ts < 60000) {
          startHelpRgb(ui, { inlineMessageId: r.inline_message_id, ownerId: uid, html: pend.html, markup: pend.markup })
        }
      } else if (/^help-\d+$/.test(String(r?.result_id || ''))) {
        console.log('[RGB] help tampil tanpa inline_message_id. Aktifkan BotFather → /setinlinefeedback → Enabled. RGB tetap mulai saat tombol ditekan.')
      }
      const m = /^rich-(?:basic-)?([A-Za-z0-9_-]+)$/.exec(String(r?.result_id || ''))
      if (m && r?.inline_message_id) {
        const ok = setInlineMessageId(m[1], r.inline_message_id, Number(r.from?.id || 0))
        if (ok) console.log(`[INLINE ID] chosen_inline_result key=${m[1]} OK`)
      }
    } catch (error) {
      console.warn('[INLINE ID] chosen_inline_result:', error?.message || error)
    }
    return next()
  })

  bot.callbackQuery(/^cfdp:(id|stop):([A-Za-z0-9_-]{6,32})$/, async (ctx) => {
    const m = /^cfdp:(id|stop):([A-Za-z0-9_-]{6,32})$/.exec(String(ctx.callbackQuery?.data || ''))
    if (!m) return
    const [, action, key] = m
    const fromId = Number(ctx.from?.id || ctx.callbackQuery?.from?.id || 0)
    const inlineId = String(ctx.callbackQuery?.inline_message_id || '')
    try {
      if (action === 'id') {
        // Klik senyap dari userbot sendiri untuk mengambil inline_message_id.
        if (inlineId) setInlineMessageId(key, inlineId, fromId)
        if (inlineId) console.log(`[INLINE ID] self-click key=${key} OK`)
        await ctx.answerCallbackQuery().catch(() => {})
        return
      }

      // action === 'stop'
      if (inlineId && !getInlineMessageId(key)) setInlineMessageId(key, inlineId, fromId)
      const result = requestInlineStop(key, fromId)
      const text = result === 'ok'
        ? 'CFD dihentikan. Menyelesaikan target yang sedang berjalan...'
        : result === 'not_owner'
          ? 'Tombol ini hanya untuk pemilik userbot.'
          : 'Proses CFD ini sudah selesai.'
      await ctx.answerCallbackQuery({ text, show_alert: result !== 'ok' }).catch(() => {})
    } catch (error) {
      console.warn('[CFD CALLBACK]', error?.message || error)
      await ctx.answerCallbackQuery().catch(() => {})
    }
  })

  // ==========================================================
  // INLINE HELP UNTUK USERBOT MASING-MASING
  // User mengetik <prefix>help dari akun userbot.
  // Akun userbot meminta inline result ke control bot lalu mengirimkannya
  // ke chat yang sama. Telegram otomatis menampilkan "via @botusername".
  // ==========================================================
  bot.on('inline_query', async (ctx) => {
    const query = String(ctx.inlineQuery?.query || '').trim()
    const richMatch = query.match(/^ubrich:([A-Za-z0-9_-]+)$/)
    const userId = Number(ctx.from?.id || 0)

    // ── qris:<token> — pola Celine: foto QR + tabel Info/Value dalam SATU rich message
    if (query.startsWith('qris:')) {
      const token = query.slice('qris:'.length)
      const pendingEntry = getQrisPending(token)
      if (!pendingEntry || !pendingEntry.buffer || !pendingEntry.buffer.length) {
        return ui.call('answerInlineQuery', {
          inline_query_id: ctx.inlineQuery.id,
          results: [],
          cache_time: 0,
          is_personal: true
        }).catch(() => {})
      }

      try {
        const formatRp = (n) => {
          if (n == null) return '—'
          return 'Rp ' + String(Math.floor(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
        }
        const nominalLabel = pendingEntry.nominal != null ? formatRp(pendingEntry.nominal) : '—'
        const merchant = pendingEntry.merchant || 'Merchant'
        const mode = pendingEntry.mode || 'QRIS'
        const data = pendingEntry.data || {}
        const botName = pendingEntry.botName || config.botName || process.env.__UBOT_BRAND_NAME || 'Userbot'

        // Scratch-upload foto ke chat PRIVATE pemanggil inline (query.from.id)
        // Sama pola Celine — TIDAK ke chat grup / owner terpisah.
        let photoFileId = ''
        const scratchIds = [userId, Number(config.ownerId || 0)].filter(Boolean)
        for (const scratchChatId of scratchIds) {
          try {
            const form = new FormData()
            form.append('chat_id', String(scratchChatId))
            form.append('photo', new Blob([pendingEntry.buffer], { type: 'image/png' }), 'qris.png')
            form.append('disable_notification', 'true')
            const tokenBot = String(process.env.BOT_TOKEN || config.botToken || '').trim()
            const res = await fetch(`https://api.telegram.org/bot${tokenBot}/sendPhoto`, {
              method: 'POST',
              body: form,
              signal: AbortSignal.timeout(30000)
            })
            const dataUp = await res.json().catch(() => ({}))
            if (!dataUp.ok) continue
            const photos = dataUp.result?.photo || []
            photoFileId = photos[photos.length - 1]?.file_id || ''
            const mid = dataUp.result?.message_id
            if (mid) {
              ui.call('deleteMessage', { chat_id: scratchChatId, message_id: mid }).catch(() => {})
            }
            if (photoFileId) break
          } catch (upErr) {
            console.warn('[INLINE qris:] upload:', upErr?.message || upErr)
          }
        }

        const cell = (t, isHeader = false) => ({
          align: 'left',
          valign: 'middle',
          ...(isHeader ? { is_header: true } : {}),
          text: String(t ?? '')
        })

        const infoCells = [
          [cell('Info', true), cell('Value', true)],
          [cell('Mode'), cell(mode)],
          [cell('Nominal'), cell(nominalLabel)],
          [cell('Merchant'), cell(merchant)]
        ]

        const methodCells = [[cell('Metode', true), cell('Nomor / Tujuan', true)]]
        const payKeys = [
          ['dana', 'DANA'], ['gopay', 'GoPay'], ['ovo', 'OVO'],
          ['shopeepay', 'ShopeePay'], ['seabank', 'SeaBank'], ['bank', 'Bank Transfer']
        ]
        for (const [k, label] of payKeys) {
          const v = String(data[k] || '').trim()
          if (v) methodCells.push([cell(label), cell(v)])
        }

        const blocks = []
        // Judul di ATAS foto; merchant di BAWAH foto (footer = teks redup)
        blocks.push({ type: 'heading', text: 'QRIS', size: 2 })
        if (photoFileId) {
          blocks.push({
            type: 'photo',
            photo: { type: 'photo', media: photoFileId }
          })
        }
        blocks.push(
          { type: 'footer', text: `${merchant}` },
          { type: 'table', is_bordered: true, is_striped: true, cells: infoCells }
        )
        if (methodCells.length > 1) {
          blocks.push(
            {
              type: 'blockquote',
              blocks: [{
                type: 'paragraph',
                text: 'Pembayaran bisa dikirim lewat salah satu tujuan berikut. Sentuh nomornya di tombol untuk menyalin.'
              }]
            },
            { type: 'table', is_bordered: true, is_striped: true, cells: methodCells }
          )
        }
        blocks.push(
          {
            type: 'blockquote',
            blocks: [{
              type: 'paragraph',
              text: 'Sebelum mengirim: cocokkan nomor tujuan, simpan bukti transfer.'
            }]
          },
          {
            type: 'list',
            items: [
              { blocks: [{ type: 'paragraph', text: 'Nomor tujuan sudah dicek ulang' }], has_checkbox: true, is_checked: true },
              { blocks: [{ type: 'paragraph', text: `Bayar tepat ${nominalLabel}` }], has_checkbox: true, is_checked: true },
              { blocks: [{ type: 'paragraph', text: 'Bukti transfer siap dikirim' }], has_checkbox: true, is_checked: true }
            ]
          }
        )

        // SATU rich message: foto QR + tabel + tombol body menempel
        const payLines = []
        for (const [k, label] of payKeys) {
          const v = String(data[k] || '').trim()
          if (v) payLines.push(`<tr><td><b>${label}</b></td><td><code>${String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;')}</code></td></tr>`)
        }
        let qrisHtml = `
<h2>QRIS</h2>
<p><b>QRIS · ${String(merchant).replace(/</g,'&lt;')}</b></p>
<table bordered striped>
<tr><th>Info</th><th>Value</th></tr>
<tr><td>Mode</td><td><b>${String(mode).replace(/</g,'&lt;')}</b></td></tr>
<tr><td>Nominal</td><td><b>${String(nominalLabel).replace(/</g,'&lt;')}</b></td></tr>
<tr><td>Merchant</td><td><b>${String(merchant).replace(/</g,'&lt;')}</b></td></tr>
</table>
${payLines.length ? `<blockquote>Pembayaran bisa dikirim lewat salah satu tujuan berikut. Sentuh nomornya di tombol untuk menyalin.</blockquote>
<table bordered striped>
<tr><th>Metode</th><th>Nomor / Tujuan</th></tr>
${payLines.join('\n')}
</table>` : ''}
<blockquote>Sebelum mengirim: cocokkan nomor tujuan, simpan bukti transfer.</blockquote>
<ul>
<li><input type="checkbox" checked>Nomor tujuan sudah dicek ulang</li>
<li><input type="checkbox" checked>Bayar tepat ${String(nominalLabel).replace(/</g,'&lt;')}</li>
<li><input type="checkbox" checked>Bukti transfer siap dikirim</li>
</ul>`.trim()

        qrisHtml = styleQris(qrisHtml)
        let qrisMarkup = pendingEntry.replyMarkup
        try {
          if (typeof ui.embedBodyButtons === 'function' && qrisMarkup) {
            const emb = ui.embedBodyButtons(qrisHtml, qrisMarkup)
            if (emb?.html) {
              qrisHtml = emb.html
              qrisMarkup = undefined
            }
          }
        } catch (_) {}

        // Path A: HTML + media photo (satu pesan)
        // Path B: blocks + photo (jika HTML media ditolak client)
        const media = photoFileId
          ? [{ id: 'qris', media: { type: 'photo', media: photoFileId } }]
          : []
        // foto wajib dirujuk di HTML, kalau tidak ditolak dan tombol jadi terpisah
        if (photoFileId) qrisHtml = qrisHtml.replace('</h2>', '</h2>\n<figure><img src="tg://photo?id=qris"/></figure>')

        let answered = false
        if (photoFileId || qrisHtml) {
          try {
            await ui.call('answerInlineQuery', {
              inline_query_id: ctx.inlineQuery.id,
              results: [{
                type: 'article',
                id: `qris_card_${token}`,
                title: 'QRIS',
                description: `${mode} · ${nominalLabel}`,
                input_message_content: {
                  rich_message: {
                    html: qrisHtml,
                    ...(media.length ? { media } : {})
                  }
                }
              }],
              cache_time: 0,
              is_personal: true
            })
            answered = true
          } catch (eHtml) {
            console.warn('[INLINE qris:] html+media fail', eHtml?.message || eHtml)
          }
        }

        if (!answered) {
          // Fallback blocks: foto + tabel menyatu (tombol via reply_markup jika ada)
          await ui.call('answerInlineQuery', {
            inline_query_id: ctx.inlineQuery.id,
            results: [{
              type: 'article',
              id: `qris_card_blocks_${token}`,
              title: 'QRIS',
              description: `${mode} · ${nominalLabel}`,
              input_message_content: {
                rich_message: { blocks }
              },
              ...(pendingEntry.replyMarkup ? { reply_markup: pendingEntry.replyMarkup } : {})
            }],
            cache_time: 0,
            is_personal: true
          })
        }
      } catch (qrisErr) {
        console.warn('[INLINE qris:]', qrisErr?.message || qrisErr)
        await ui.call('answerInlineQuery', {
          inline_query_id: ctx.inlineQuery.id,
          results: [],
          cache_time: 0,
          is_personal: true
        }).catch(() => {})
      } finally {
        consumeQrisPending(token)
      }
      return
    }

    // ── id:<token> — pola Celine (.id): foto kartu canvas + tabel Field/Detail
    //    + tombol Copy ID dalam SATU rich message.
    //    Foto di-upload dulu lewat sendPhoto biasa untuk dapat file_id (bukan
    //    upload bersarang di blok). Kalau foto gagal → jawaban KOSONG supaya
    //    userbot (modules/id.js) mengirim kartu sendiri lewat sendMedia.
    if (query.startsWith('id:')) {
      const token = query.slice('id:'.length)
      const idEntry = getIdPending(token)
      const answerEmpty = () => ui.call('answerInlineQuery', {
        inline_query_id: ctx.inlineQuery.id,
        results: [],
        cache_time: 0,
        is_personal: true
      }).catch(() => {})

      if (!idEntry || !idEntry.buffer || !idEntry.buffer.length) return answerEmpty()

      try {
        let idPhotoFileId = ''
        const scratchIds = [userId, Number(config.ownerId || 0)].filter(Boolean)
        for (const scratchChatId of scratchIds) {
          try {
            const form = new FormData()
            form.append('chat_id', String(scratchChatId))
            form.append('photo', new Blob([idEntry.buffer], { type: 'image/png' }), 'id-card.png')
            form.append('disable_notification', 'true')
            const tokenBot = String(process.env.BOT_TOKEN || config.botToken || '').trim()
            const res = await fetch(`https://api.telegram.org/bot${tokenBot}/sendPhoto`, {
              method: 'POST',
              body: form,
              signal: AbortSignal.timeout(30000)
            })
            const dataUp = await res.json().catch(() => ({}))
            if (!dataUp.ok) {
              console.warn('[INLINE id:] sendPhoto ditolak:', dataUp.description || res.status)
              continue
            }
            const photos = dataUp.result?.photo || []
            idPhotoFileId = photos[photos.length - 1]?.file_id || ''
            const mid = dataUp.result?.message_id
            if (mid) ui.call('deleteMessage', { chat_id: scratchChatId, message_id: mid }).catch(() => {})
            if (idPhotoFileId) break
          } catch (upErr) {
            console.warn('[INLINE id:] upload:', upErr?.message || upErr)
          }
        }

        if (!idPhotoFileId) return answerEmpty()

        const idTitle = idEntry.title || 'Info User'
        const idCredits = process.env.WATERMARK_OFF === '1' ? '' : String(
          process.env.__UBOT_BRAND_CREDITS || process.env.CREDITS_TEXT || process.env.WATERMARK_TEXT || (`userbot by: ${config.botName || process.env.USERBOT_NAME || 'Userbot'}`)
        ).trim()
        const idCell = (text, header = false) => ({
          align: 'left',
          valign: 'middle',
          ...(header ? { is_header: true } : {}),
          text
        })

        const idBlocks = [
          { type: 'photo', photo: { type: 'photo', media: idPhotoFileId } },
          {
            type: 'table',
            is_bordered: true,
            is_striped: true,
            cells: [[{ align: 'center', valign: 'middle', is_header: true, colspan: 2, text: { type: 'bold', text: idTitle } }]]
          },
          {
            type: 'table',
            is_bordered: true,
            is_striped: true,
            cells: [
              [idCell('Field', true), idCell('Detail', true)],
              ...idEntry.rows.map(([label, value]) => [
                idCell(String(label)),
                idCell(label === 'ID Pengguna' ? [{ type: 'code', text: String(value) }] : String(value))
              ])
            ]
          }
        ]
        const idCopyBlock = idEntry.copyText
          ? {
              type: 'buttons',
              buttons: [{ text: 'Copy ID', copy_text: { text: String(idEntry.copyText).slice(0, 256) }, style: 'danger' }]
            }
          : null
        const idFooter = idCredits ? { type: 'footer', text: idCredits } : null

        const idResult = (rich_message, suffix) => ({
          type: 'article',
          id: `id_card_${suffix}_${token}`,
          title: idTitle,
          description: `Kartu info: ${idEntry.rows?.[2]?.[1] || '-'}`,
          input_message_content: { rich_message }
        })
        const answerWith = (rich_message, suffix) => ui.call('answerInlineQuery', {
          inline_query_id: ctx.inlineQuery.id,
          results: [idResult(rich_message, suffix)],
          cache_time: 0,
          is_personal: true
        })

        // Path A (utama, pola Celine): blok foto + tabel + tombol Copy ID
        try {
          await answerWith({ blocks: [...idBlocks, idCopyBlock, idFooter].filter(Boolean) }, 'blocks')
          return
        } catch (eBlocks) {
          console.warn('[INLINE id:] blocks+tombol ditolak:', eBlocks?.message || eBlocks)
        }

        // Path B: blok yang sama tanpa tombol Copy ID
        try {
          await answerWith({ blocks: [...idBlocks, idFooter].filter(Boolean) }, 'blocks_nobtn')
          return
        } catch (eBlocks2) {
          console.warn('[INLINE id:] blocks tanpa tombol ditolak:', eBlocks2?.message || eBlocks2)
        }

        // Path C: html + media (pola .qris Meymel)
        if (idEntry.html) {
          try {
            await answerWith({ html: idEntry.html, media: [{ type: 'photo', media: idPhotoFileId }] }, 'html')
            return
          } catch (eHtml) {
            console.warn('[INLINE id:] html+media ditolak:', eHtml?.message || eHtml)
          }
        }

        // Semua ditolak → jawaban kosong, userbot kirim foto + caption sendiri
        return answerEmpty()
      } catch (idErr) {
        console.warn('[INLINE id:]', idErr?.message || idErr)
        return answerEmpty()
      } finally {
        consumeIdPending(token)
      }
    }

    if (richMatch) {
      const payload = getRichPayload(richMatch[1], userId)
      if (!payload) {
        return ui.call('answerInlineQuery', {
          inline_query_id: ctx.inlineQuery.id,
          results: [],
          cache_time: 0,
          is_personal: true
        }).catch(() => {})
      }

      // Prefer body-button nempel untuk buildauto / rich payload
      let richHtml = String(payload.html || '')
      let richMarkup = payload.replyMarkup
      try {
        // keepKeyboard (progress CFD dkk): JANGAN pindahkan tombol ke body —
        // inline keyboard asli wajib ada agar Telegram memberi inline_message_id.
        const emb = !payload.keepKeyboard && typeof ui.embedBodyButtons === 'function' && richMarkup
          ? ui.embedBodyButtons(richHtml, richMarkup)
          : null
        if (emb?.html) {
          richHtml = emb.html
          richMarkup = undefined
        }
      } catch (_) {}
      const richIn = richPayloadInput({ ...payload, html: richHtml })

      const richResult = {
        type: 'article',
        id: `rich-${richMatch[1]}`,
        title: payload.title || 'Userbot Rich Message',
        description: payload.description || 'Kirim Rich Message',
        ...(payload.thumbnailUrl ? { thumbnail_url: payload.thumbnailUrl } : {}),
        input_message_content: {
          rich_message: richIn
        },
        ...(richMarkup ? { reply_markup: richMarkup } : {})
      }

      try {
        return await ui.call('answerInlineQuery', {
          inline_query_id: ctx.inlineQuery.id,
          results: [richResult],
          cache_time: 0,
          is_personal: true
        })
       } catch (richError) {
        // MEYMELL_BUILDAUTO_V5_MEDIA_NO_SILENT_DROP
        // Telegram failed to accept a media-rich inline result. Never return a
        // silently text-only result; the userbot will send original media and
        // retry the text/table Rich in a separate Telegram message instead.
        if (payload.media?.length && String(payload.title||'').startsWith('Build Rich')) {
          console.warn('[BUILDAUTO V5 MEDIA RICH REJECTED]',String(richError?.message||richError).slice(0,180))
          return ui.call('answerInlineQuery', {
            inline_query_id:ctx.inlineQuery.id,
            results:[],cache_time:0,is_personal:true
          }).catch(error=>console.error('[BUILDAUTO V5 MEDIA QUERY]',error?.message||error))
        }
        // MEYMELL_BUILDAUTO_V4_LOG_PRIMARY_ERROR
        console.warn('[BUILDAUTO INLINE RICH REJECTED]', String(richError?.message||richError).slice(0,300))
        // Fallback Bot API standar tetap mempertahankan <tg-emoji>,
        // style dan icon_custom_emoji_id. Jangan downgrade premium secara diam-diam.
        const basicResult = {
          type: 'article',
          id: `rich-basic-${richMatch[1]}`,
          title: payload.title || 'Userbot',
          description: payload.description || 'Kirim pesan',
          input_message_content: {
            message_text: String(ui.toBasicHtml(payload.html) || '')
              .replace(/<input\b[^>]*>/gi, '')
              .replace(/&lt;input\b[^&]*&gt;/gi, ''),
            parse_mode: 'HTML',
            link_preview_options: { is_disabled: true }
          },
          ...(payload.replyMarkup ? { reply_markup: sanitizeCopyMarkup(payload.replyMarkup) } : {})
        }

        try {
          return await ui.call('answerInlineQuery', {
            inline_query_id: ctx.inlineQuery.id,
            results: [basicResult],
            cache_time: 0,
            is_personal: true
          })
        } catch (standardError) {
          console.warn(
            '[INLINE RICH PREMIUM ERROR]',
            standardError?.message || richError?.message || standardError
          )

          if (ui.strictPremium && String(payload.title || '').startsWith('Build Rich')) {
            // MEYMELL_BUILDAUTO_V4_LAST_RESORT
            console.warn('[BUILDAUTO INLINE FALLBACK] Rich and premium HTML rejected; using safe HTML and URL buttons')
            const emergencyResult = {
              ...basicResult,
              input_message_content: {
                ...basicResult.input_message_content,
                message_text: String(basicResult.input_message_content.message_text)
                  .replace(/<tg-emoji[^>]*>/gi, '')
                  .replace(/<\/tg-emoji>/gi, '')
              },
              ...(payload.replyMarkup ? { reply_markup: ui.basicReplyMarkup(payload.replyMarkup) } : {})
            }
            return ui.call('answerInlineQuery', {
              inline_query_id: ctx.inlineQuery.id,
              results: [emergencyResult],
              cache_time: 0,
              is_personal: true
            }).catch(error => console.warn('[BUILDAUTO INLINE LAST RESORT ERROR]', error?.message || error))
          }
          if (ui.strictPremium) {
            return ui.call('answerInlineQuery', {
              inline_query_id: ctx.inlineQuery.id,
              results: [],
              cache_time: 0,
              is_personal: true
            }).catch(() => {})
          }

          basicResult.reply_markup = payload.replyMarkup
            ? ui.basicReplyMarkup(payload.replyMarkup)
            : undefined

          return ui.call('answerInlineQuery', {
            inline_query_id: ctx.inlineQuery.id,
            results: [basicResult],
            cache_time: 0,
            is_personal: true
          }).catch(() => {})
        }
      }
    }

    const match = query.match(/^ubhelp:(\d+)$/i)

    // Query lain tidak ditangani oleh sistem userbot ini.
    if (!match) {
      return ui.call('answerInlineQuery', {
        inline_query_id: ctx.inlineQuery.id,
        results: [],
        cache_time: 0,
        is_personal: true
      }).catch(() => {})
    }

    const page = Math.max(0, Number(match[1] || 0))

    if (!access?.hasAccess(userId)) {
      const deniedMarkup = { inline_keyboard: [] }
      const deniedResult = {
        type: 'article',
        id: `denied-${userId}`,
        title: 'Akses userbot belum aktif',
        description: 'Hubungi owner untuk mengaktifkan akses.',
        input_message_content: {
          rich_message: { html: inlineAccessDeniedHtml() }
        },
        reply_markup: deniedMarkup
      }

      return ui.call('answerInlineQuery', {
        inline_query_id: ctx.inlineQuery.id,
        results: [deniedResult],
        cache_time: 0,
        is_personal: true
      }).catch(() => {})
    }

    const prefixes = await getPrefix(userId).catch(() => [config.defaultPrefix])
    const prefix = userPrefix(prefixes)
    const runtime = manager.get(userId)
    const ubotUsername = String(runtime?.self?.username || ctx.from?.username || '').replace(/^@/, '')
    const viewer = helpViewer(access, userId, {
      userbotUsername: ubotUsername,
      viewerUsername: ubotUsername,
      viewerId: userId
    })
    let data
    let markup
    try {
      data = categoryHelpPage(registry, page, prefix, viewer)
      markup = inlineHelpKeyboard(
        ui,
        registry,
        userId,
        data.page,
        viewer.viewerUsername
      )
    } catch (buildErr) {
      console.warn('[INLINE HELP BUILD]', buildErr?.message || buildErr)
      data = { html: `<h1>Help</h1><p>Prefix: <code>${prefix}</code></p>`, page: 0, totalPages: 1, modules: [] }
      markup = { inline_keyboard: [] }
    }

    // Strip video saja; audio BERANDA tetap (inline initial support audio)
    // Saat navigasi/edit, strip audio dilakukan di handler edit terpisah.
    const safeHtml = stripRichMediaTags(data.html, { keepAudio: true })

    // Tanam tombol di body agar nempel di teks Rich (awal Help) — SELALU, termasuk saat RGB aktif.
    // (v15 memakai inline keyboard asli saat RGB aktif → tombol tampil sebagai kotak biru
    //  TERPISAH di bawah teks rich sampai animasi pertama mengeditnya. Itu bug yang diperbaiki.)
    // Animasi tetap mulai: lewat chosen_inline_result bila Telegram memberi inline_message_id,
    // atau saat tombol pertama ditekan (callback `ih:`).
    let finalHtml = safeHtml
    let finalMarkup = markup
    if (config.rgbButtons) {
      helpInlinePending.set(userId, { html: safeHtml, markup, ts: Date.now() })
      if (helpInlinePending.size > 200) helpInlinePending.delete(helpInlinePending.keys().next().value)
    }
    try {
      const emb = typeof ui.embedBodyButtons === 'function' ? ui.embedBodyButtons(safeHtml, markup) : null
      if (emb?.html) {
        finalHtml = emb.html
        finalMarkup = undefined
      }
    } catch (_) {}

    const richResult = {
      type: 'article',
      id: `help-${data.page}`,
      title: `Help Userbot • ${prefix}`,
      description: `${(data.modules || []).length} module • halaman ${data.page + 1}/${data.totalPages || 1}`,
      ...(config.helpPhotos?.[0] ? { thumbnail_url: config.helpPhotos[0] } : {}),
      input_message_content: {
        rich_message: { html: finalHtml }
      },
      ...(finalMarkup ? { reply_markup: finalMarkup } : {})
    }

    try {
      await ui.call('answerInlineQuery', {
        inline_query_id: ctx.inlineQuery.id,
        results: [richResult],
        cache_time: 0,
        is_personal: true
      })
    } catch (richError) {
      // Body-button ditolak → ulang dengan keyboard klasik
      console.warn('[INLINE HELP RICH]', richError?.message || richError)
      try {
        await ui.call('answerInlineQuery', {
          inline_query_id: ctx.inlineQuery.id,
          results: [{
            ...richResult,
            input_message_content: { rich_message: { html: safeHtml } },
            reply_markup: markup
          }],
          cache_time: 0,
          is_personal: true
        })
        return
      } catch (e2) {
        console.warn('[INLINE HELP RICH KEYBOARD]', e2?.message || e2)
      }
      const basicText = (typeof ui.toBasicHtml === 'function'
        ? ui.toBasicHtml(safeHtml)
        : safeHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      ).slice(0, 3900)

      const basicResult = {
        type: 'article',
        id: `help-basic-${data.page}`,
        title: `Help Userbot • ${prefix}`,
        description: 'Kategori fitur userbot',
        input_message_content: {
          message_text: basicText || `Help Userbot\nPrefix: ${prefix}`,
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true }
        },
        reply_markup: markup
      }

      try {
        await ui.call('answerInlineQuery', {
          inline_query_id: ctx.inlineQuery.id,
          results: [basicResult],
          cache_time: 0,
          is_personal: true
        })
      } catch (fallbackError) {
        console.warn('[INLINE HELP BASIC]', fallbackError?.message || fallbackError)
        // Plain markup tanpa premium emoji
        try {
          if (typeof ui.basicReplyMarkup === 'function') {
            basicResult.reply_markup = ui.basicReplyMarkup(markup)
          }
          await ui.call('answerInlineQuery', {
            inline_query_id: ctx.inlineQuery.id,
            results: [basicResult],
            cache_time: 0,
            is_personal: true
          })
        } catch (lastErr) {
          // JANGAN kirim results kosong — minimal 1 artikel teks
          await ui.call('answerInlineQuery', {
            inline_query_id: ctx.inlineQuery.id,
            results: [{
              type: 'article',
              id: `help-plain-${Date.now()}`,
              title: 'Help Userbot',
              description: 'Buka help kategori',
              input_message_content: {
                message_text: `HELP USERBOT\nPrefix: ${prefix}\nKetik ulang .help atau buka help dari bot kontrol.`,
                parse_mode: 'HTML'
              }
            }],
            cache_time: 0,
            is_personal: true
          }).catch(() => {})
        }
      }
    }
  })

  bot.command('start', async (ctx) => {
    // Semua user yang pernah /start disimpan permanen agar dapat menerima
    // broadcast owner dan notifikasi update module.
    const savedInfo = saveStartedUser(ctx.from || {})
    await notifyOwnerStart(ctx, savedInfo).catch(() => {})

    const payload = String(ctx.match || '').trim().toLowerCase()
    if (payload === 'connect' || payload === 'buatuserbot') return beginConnect(ctx)
    if (payload === 'help' || payload === 'modules') return sendHelp(ctx, 0)
    return sendHome(ctx)
  })

  // /broadcast (alias /bc) — OWNER ONLY. Dua cara:
  //   1) Reply pesan lalu /broadcast  → diteruskan (forward asli)
  //   2) /broadcast teks pengumuman    → dikirim sebagai pesan teks
  // Target: semua user yang pernah /start (disimpan JSON + MongoDB) + userbot.
  // Job berjalan di LATAR BELAKANG: handler langsung selesai sehingga polling bot
  // tidak tertahan (dulu loop ribuan user di dalam handler membuat bot "mati").
  const broadcastJob = { running: false, cancel: false, startedAt: 0 }
  const bcSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  function bcErrorInfo(error) {
    const code = Number(error?.error_code || error?.code || 0)
    const desc = String(error?.description || error?.message || error || '')
    const retryAfter = Number(error?.parameters?.retry_after || 0)
    const blocked = code === 403 ||
      /bot was blocked|user is deactivated|chat not found|bot can't initiate|PEER_ID_INVALID|have no rights/i.test(desc)
    return { code, desc, retryAfter, blocked }
  }

  async function bcSendOne(api, targetId, plan) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        if (plan.mode === 'forward') {
          try {
            await api.forwardMessage(targetId, plan.fromChatId, plan.messageId)
          } catch (error) {
            const info = bcErrorInfo(error)
            if (info.blocked || info.retryAfter) throw error
            // Pesan sumber protected / tidak bisa di-forward → salin saja.
            await api.copyMessage(targetId, plan.fromChatId, plan.messageId)
          }
        } else {
          await api.sendMessage(targetId, plan.text, {
            link_preview_options: { is_disabled: true }
          })
        }
        return { ok: true }
      } catch (error) {
        const info = bcErrorInfo(error)
        if (info.retryAfter && attempt < 3) {
          await bcSleep((info.retryAfter + 1) * 1000)
          continue
        }
        return { ok: false, ...info }
      }
    }
    return { ok: false, desc: 'RETRY_EXHAUSTED' }
  }

  async function runBroadcastJob({ api, chatId, targets, plan, stats }) {
    const delayMs = Math.max(30, Math.min(2000, Number(process.env.BROADCAST_USER_DELAY_MS || 60)))
    let success = 0
    let failed = 0
    let blocked = 0
    const blockedIds = []
    const failures = []
    let statusMessageId = 0
    let lastEditAt = 0

    const line = (done) =>
      `📣 BROADCAST ${done ? 'SELESAI' : 'BERJALAN'}\n` +
      `Target: ${targets.length}\n` +
      `Terkirim: ${success}\n` +
      `Gagal: ${failed}\n` +
      `Diblokir/nonaktif: ${blocked}\n` +
      `Progress: ${Math.min(targets.length, success + failed + blocked)}/${targets.length}` +
      (done ? '' : '\n\nKetik /bcstop untuk membatalkan.')

    try {
      const m = await api.sendMessage(chatId, line(false))
      statusMessageId = Number(m?.message_id || 0)
    } catch {}

    let processed = 0
    for (const targetId of targets) {
      if (broadcastJob.cancel) break
      const result = await bcSendOne(api, targetId, plan)
      processed++
      if (result.ok) {
        success++
      } else if (result.blocked) {
        blocked++
        blockedIds.push(targetId)
      } else {
        failed++
        if (failures.length < 10) failures.push({ id: targetId, error: result.desc || 'UNKNOWN' })
      }

      const now = Date.now()
      if (statusMessageId && (processed % 50 === 0 || now - lastEditAt > 10_000) && now - lastEditAt > 4000) {
        lastEditAt = now
        api.editMessageText(chatId, statusMessageId, line(false)).catch(() => {})
      }
      await bcSleep(delayMs)
    }

    try { markSubscribersBlocked(blockedIds, true) } catch {}

    const cancelled = broadcastJob.cancel
    const failRows = failures.map((row, i) => `
<tr><th>${premiumEmoji('cancel')} ${i + 1}</th><td><code>${row.id}</code><br>${ui.esc(row.error)}</td></tr>`).join('')

    const html = `
<h2>${premiumEmoji(failed ? 'warning' : 'check')} BROADCAST ${cancelled ? 'DIBATALKAN' : 'SELESAI'}</h2>
<table bordered striped>
<tr><th>${premiumEmoji('group')} Total Target</th><td><b>${targets.length}</b></td></tr>
<tr><th>${premiumEmoji('check')} Berhasil</th><td><b>${success}</b></td></tr>
<tr><th>${premiumEmoji('cancel')} Gagal</th><td><b>${failed}</b></td></tr>
<tr><th>${premiumEmoji('lock')} Blokir/Nonaktif</th><td><b>${blocked}</b></td></tr>
<tr><th>${premiumEmoji('user')} Database Start</th><td><b>${stats.total}</b> (aktif ${stats.active})</td></tr>
<tr><th>${premiumEmoji('info')} Mode</th><td><b>${plan.mode === 'forward' ? 'FORWARD ASLI' : 'PESAN TEKS'}</b></td></tr>
</table>
${failRows ? `<h3>${premiumEmoji('warning')} SAMPLE GAGAL</h3><table bordered striped>${failRows}</table>` : ''}
<blockquote>${premiumEmoji('sparkle')} User yang memblokir bot ditandai & dilewati di broadcast berikutnya; mereka otomatis aktif lagi bila /start. Daftar user tidak perlu start ulang — tersimpan di JSON + MongoDB.</blockquote>`

    if (statusMessageId) {
      api.editMessageText(chatId, statusMessageId, line(true)).catch(() => {})
    }
    await ui.sendRich(chatId, html).catch(async () => {
      await api.sendMessage(chatId, line(true)).catch(() => {})
    })
    return { success, failed, blocked, cancelled }
  }

  bot.command(['broadcast', 'bc'], async (ctx) => {
    const callerId = Number(ctx.from?.id || 0)
    const chatId = ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id
    if (callerId !== ROOT_OWNER_ID) {
      return ui.live(chatId, `
<h2>${premiumEmoji('cancel')} OWNER ONLY</h2>
<blockquote>${premiumEmoji('info')} Command <code>/broadcast</code> hanya untuk owner utama.</blockquote>`, {
        chatType: ctx.chat?.type || 'private',
        thinkingText: 'Memeriksa owner...'
      })
    }

    if (broadcastJob.running) {
      return ctx.reply('⏳ Broadcast sebelumnya masih berjalan. Tunggu selesai atau ketik /bcstop.').catch(() => {})
    }

    const source = ctx.message?.reply_to_message
    const text = String(ctx.match || '').trim()
    if (!source?.message_id && !text) {
      const st = subscriberStats()
      return ui.live(chatId, `
<h2>${premiumEmoji('warning')} FORMAT BROADCAST</h2>
<table bordered striped>
<tr><th>${premiumEmoji('code')} Cara 1</th><td>Reply pesan lalu ketik <code>/broadcast</code></td></tr>
<tr><th>${premiumEmoji('code')} Cara 2</th><td><code>/broadcast teks pengumuman</code></td></tr>
<tr><th>${premiumEmoji('code')} Batal</th><td><code>/bcstop</code></td></tr>
<tr><th>${premiumEmoji('group')} Subscriber</th><td><b>${st.total}</b> (aktif ${st.active}, diblokir ${st.blocked})</td></tr>
</table>`, {
        chatType: ctx.chat?.type || 'private',
        thinkingText: 'Menyiapkan broadcast...'
      })
    }

    // Pulihkan daftar dari Mongo bila belum (mis. setelah ganti server). Dibatasi 8 dtk.
    if (!subscribersHydrated && mongoBackend.isEnabled?.()) {
      await Promise.race([hydrateSubscribersFromMongo(), bcSleep(8000)]).catch(() => {})
    }

    const targets = broadcastTargetIds({ includeOwner: false })
    if (!targets.length) {
      return ctx.reply('❌ Belum ada user di database start.').catch(() => {})
    }

    const plan = source?.message_id
      ? { mode: 'forward', fromChatId: ctx.chat.id, messageId: source.message_id }
      : { mode: 'text', text }
    const stats = subscriberStats()

    broadcastJob.running = true
    broadcastJob.cancel = false
    broadcastJob.startedAt = Date.now()

    // Dilepas dari handler: polling bot TIDAK menunggu broadcast.
    runBroadcastJob({ api: ctx.api, chatId, targets, plan, stats })
      .catch((error) => console.error('[BROADCAST JOB]', error?.message || error))
      .finally(() => {
        broadcastJob.running = false
        broadcastJob.cancel = false
      })
  })

  bot.command('bcstop', async (ctx) => {
    if (Number(ctx.from?.id || 0) !== ROOT_OWNER_ID) return
    if (!broadcastJob.running) return ctx.reply('Tidak ada broadcast yang berjalan.').catch(() => {})
    broadcastJob.cancel = true
    return ctx.reply('🛑 Membatalkan broadcast...').catch(() => {})
  })

  // Backup manual tambahan. Auto-backup tetap dijalankan saat boot dan setelah
  // module berubah. Command ini juga strict owner utama saja.
  bot.command('backup', async (ctx) => {
    if (Number(ctx.from?.id || 0) !== ROOT_OWNER_ID) return
    await ui.sendRich((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('box')} BACKUP DIMULAI</h2>
<blockquote>${premiumEmoji('time')} Script sedang di-archive dan akan dikirim hanya ke owner <code>${ROOT_OWNER_ID}</code>.</blockquote>`).catch(() => {})
    const result = await sendOwnerArchive('manual-/backup')
    if (!result?.ok) {
      await ui.sendRich((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} BACKUP GAGAL</h2>
<blockquote>${premiumEmoji('info')} ${ui.esc(result?.error || 'UNKNOWN_ERROR')}</blockquote>`).catch(() => {})
    }
  })
  bot.command('menu', sendHome)

  bot.command('addch', async (ctx) => {
    if (Number(ctx.from?.id || 0) !== Number(config.ownerId || 0)) return
    const arg = String(ctx.match || ctx.message?.text || '').replace(/^\/addch(@\w+)?\s*/i, '').trim()
    if (!arg) return ctx.reply('Usage: /addch @channel atau https://t.me/xxx')
    try {
      const e = addForceJoin(arg, 'channel')
      return ctx.reply(`✅ Channel ditambah: ${e.username ? '@'+e.username : e.id}`)
    } catch (e) { return ctx.reply('❌ ' + (e.message || e)) }
  })
  bot.command('addgroup', async (ctx) => {
    if (Number(ctx.from?.id || 0) !== Number(config.ownerId || 0)) return
    const arg = String(ctx.message?.text || '').replace(/^\/addgroup(@\w+)?\s*/i, '').trim()
    if (!arg) return ctx.reply('Usage: /addgroup @group atau https://t.me/xxx')
    try {
      const e = addForceJoin(arg, 'group')
      return ctx.reply(`✅ Group ditambah: ${e.username ? '@'+e.username : e.id}`)
    } catch (e) { return ctx.reply('❌ ' + (e.message || e)) }
  })
  bot.command('deljoin', async (ctx) => {
    if (Number(ctx.from?.id || 0) !== Number(config.ownerId || 0)) return
    const arg = String(ctx.message?.text || '').replace(/^\/deljoin(@\w+)?\s*/i, '').trim()
    if (!arg) return ctx.reply('Usage: /deljoin @user atau id')
    try {
      const e = removeForceJoin(arg)
      return ctx.reply(`🗑 Dihapus: ${e.username ? '@'+e.username : e.id}`)
    } catch (e) { return ctx.reply('❌ ' + (e.message || e)) }
  })
  bot.command('listjoin', async (ctx) => {
    if (Number(ctx.from?.id || 0) !== Number(config.ownerId || 0)) return
    const d = listForceJoin()
    const lines = [
      '📢 Channels:',
      ...(d.channels.map((x,i) => `${i+1}. ${x.username ? '@'+x.username : x.id}`) || ['(kosong)']),
      '',
      '👥 Groups:',
      ...(d.groups.map((x,i) => `${i+1}. ${x.username ? '@'+x.username : x.id}`) || ['(kosong)'])
    ]
    return ctx.reply(lines.join('\n'))
  })

  bot.command('help', (ctx) => sendHelp(ctx, 0))
  bot.hears(/^help$/i, (ctx) => sendHelp(ctx, 0))
  bot.command('status', sendStatus)
  bot.command(['connect', 'buatuserbot'], beginConnect)
  bot.command(['mybot', 'userbot'], sendMyUserbot)

  bot.command('restart', async (ctx) => {
    const userId = Number(ctx.from?.id || 0)
    if (!access?.hasAccess(userId)) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} AKSES EXPIRED / BELUM AKTIF</h2>
<blockquote>${premiumEmoji('info')} Userbot hanya dapat diaktifkan ketika title Anda masih aktif.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Memeriksa akses...'
      })
    }
    try {
      const runtime = await manager.restartOne(userId)
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('check')} USERBOT BERHASIL DIRESTART</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Akun</th><td><b>${ui.esc(runtime.self?.displayName || runtime.self?.username || userId)}</b></td></tr>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${userId}</code></td></tr>
<tr><th>${premiumEmoji('status')} Status</th><td><b>ONLINE</b></td></tr>
</table>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: homeKeyboard(ui, { online: true, saved: true, owner: ownerOnly(ctx, access) }),
        thinkingText: 'Restart userbot...'
      })
    } catch (error) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} RESTART GAGAL</h2>
<blockquote>${premiumEmoji('info')} ${ui.esc(authErrorCode(error))}</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Mencoba mengaktifkan session...'
      })
    }
  })

  bot.command('cancel', async (ctx) => {
    await cancelFlow(ctx.from?.id)
    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} PROSES DIBATALKAN</h2>
<blockquote>${premiumEmoji('info')} Data OTP/password yang belum selesai tidak disimpan.</blockquote>`, {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: { inline_keyboard: [[ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })]] },
      thinkingText: 'Membatalkan proses...'
    })
  })

  bot.command('prefix', async (ctx) => {
    const userId = Number(ctx.from?.id || 0)
    if (!manager.has(userId) && !ownerOnly(ctx, access)) return sendMyUserbot(ctx)

    if (!ownerOnly(ctx, access)) {
      const prefixes = await getPrefix(userId)
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), prefixStatusHtml([{ userId, prefixes }]), {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Membaca prefix Anda...'
      })
    }

    const list = manager.list()
    const ids = [...new Set(list.map((x) => Number(x.userId || x.self?.id)).filter(Boolean))]
    const rows = []
    for (const id of ids) rows.push({ userId: id, prefixes: await getPrefix(id) })
    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), prefixStatusHtml(rows), {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: { inline_keyboard: [[ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })]] },
      thinkingText: 'Membaca prefix userbot...'
    })
  })

  bot.command('setprefix', async (ctx) => {
    const senderId = Number(ctx.from?.id || 0)
    const raw = String(ctx.match ?? '').trim()
    let targetId = senderId
    let token = raw

    if (ownerOnly(ctx, access)) {
      const ownerMatch = raw.match(/^(\d+)\s+([\s\S]+)$/)
      if (ownerMatch) {
        targetId = Number(ownerMatch[1])
        token = ownerMatch[2].trim()
      }
    }

    const hasToken = token.length > 0
    const requested = decodePrefixToken(token)

    if (!hasToken || /\s/.test(requested) || requested.length > 24) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} FORMAT SETPREFIX</h2>
<table bordered striped>
<tr><th>${premiumEmoji('rocket')} Simbol</th><td><code>/setprefix !</code></td></tr>
<tr><th>${premiumEmoji('tag')} Huruf</th><td><code>/setprefix bot</code></td></tr>
<tr><th>${premiumEmoji('sparkle')} Tanpa Prefix</th><td><code>/setprefix ""</code></td></tr>
<tr><th>${premiumEmoji('admin')} Owner</th><td><code>/setprefix USER_ID ""</code></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Prefix boleh tanda, angka, huruf, atau kosong. Prefix kosong berarti command langsung: <code>help</code>, <code>setprefix !</code>, dst.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Membuka panduan prefix...'
      })
    }

    const oldPrefix = await getPrefix(targetId)
    const saved = await setPrefix(targetId, requested)
    manager.setCachedPrefix(targetId, saved)

    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('check')} PREFIX BERHASIL DIUBAH</h2>
<table bordered striped>
<tr><th>${premiumEmoji('id')} User ID</th><td><code>${targetId}</code></td></tr>
<tr><th>${premiumEmoji('tag')} Sebelum</th><td><code>${prefixLabel(userPrefix(oldPrefix))}</code></td></tr>
<tr><th>${premiumEmoji('rocket')} Sekarang</th><td><code>${prefixLabel(userPrefix(saved))}</code></td></tr>
<tr><th>${premiumEmoji('module')} Help</th><td><code>${userPrefix(saved)}help</code></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Prefix langsung aktif tanpa restart.</blockquote>`, {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: {
        inline_keyboard: [[
          ui.button('Home', {
            callbackData: 'ui:home',
            style: 'success',
            emoji: 'shop'
          })
        ]]
      },
      thinkingText: 'Menyimpan prefix...'
    })
  })

  async function resolveRoleTarget(ctx, rawArgs = '', { needDuration = false } = {}) {
    const args = String(rawArgs || '').trim().split(/\s+/).filter(Boolean)
    const replyUser = ctx.message?.reply_to_message?.from || null
    let target = replyUser ? {
      id: Number(replyUser.id),
      username: String(replyUser.username || ''),
      displayName: [replyUser.first_name, replyUser.last_name].filter(Boolean).join(' ') || replyUser.username || replyUser.id
    } : null

    let durationToken = '30d'

    if (replyUser) {
      if (needDuration && args[0]) durationToken = args[0]
    } else {
      const mentionEntity = (ctx.message?.entities || []).find((e) => e?.type === 'text_mention' && e?.user?.id)
      if (mentionEntity?.user) {
        target = {
          id: Number(mentionEntity.user.id),
          username: String(mentionEntity.user.username || ''),
          displayName: [mentionEntity.user.first_name, mentionEntity.user.last_name].filter(Boolean).join(' ') || mentionEntity.user.id
        }
        if (needDuration && args.at(-1)) durationToken = args.at(-1)
      } else {
        const token = args[0] || ''
        if (/^\d+$/.test(token)) {
          const id = Number(token)
          const known = access?.get(id) || null
          target = {
            id,
            username: String(known?.username || ''),
            displayName: String(known?.displayName || id)
          }
        } else if (token.startsWith('@')) {
          const cached = access?.resolveKnownUsername(token)
          if (cached?.id) {
            target = {
              id: Number(cached.id),
              username: String(cached.username || ''),
              displayName: String(cached.displayName || cached.username || cached.id)
            }
          } else {
            const resolved = await manager.resolveUser(token, ctx.from?.id).catch(() => null)
            if (resolved?.id) target = resolved
          }

          if (!target) {
            try {
              const chat = await ctx.api.getChat(token)
              if (chat?.id && Number(chat.id) > 0) {
                target = {
                  id: Number(chat.id),
                  username: String(chat.username || ''),
                  displayName: String(chat.first_name || chat.title || chat.username || chat.id)
                }
              }
            } catch {}
          }
        }

        if (needDuration && args[1]) durationToken = args[1]
      }
    }

    if (!target?.id) return { target: null, duration: null }

    access?.observeUser({
      id: target.id,
      username: target.username,
      displayName: target.displayName
    })

    const duration = needDuration ? parseDuration(durationToken) : null
    return { target, duration, durationToken }
  }

  function roleHierarchyDeniedHtml(decision = {}, requestedRole = '') {
    const actorRole = decision?.primaryOwner ? 'MAIN OWNER' : roleTitle(decision?.actorRole)
    const requested = roleTitle(requestedRole)
    const targetRole = decision?.targetRole ? roleTitle(decision.targetRole) : ''

    let detail = 'Role hanya boleh mengelola role yang rank-nya lebih rendah.'
    if (decision?.reason === 'ACTOR_ACCESS_INACTIVE') {
      detail = 'Akun kamu tidak memiliki role aktif untuk mengelola akses.'
    } else if (decision?.reason === 'ROLE_NOT_BELOW_ACTOR') {
      detail = `Role ${actorRole} hanya boleh mengelola role di bawahnya. ${requested} tidak berada di bawah ${actorRole}.`
    } else if (decision?.reason === 'TARGET_NOT_BELOW_ACTOR') {
      detail = `Target saat ini memiliki role ${targetRole}. Kamu tidak boleh mengubah user dengan role yang sama atau lebih tinggi.`
    } else if (decision?.reason === 'PRIMARY_OWNER_PROTECTED') {
      detail = 'Main Owner dari OWNER_ID tidak dapat diubah role-nya.'
    } else if (decision?.reason === 'SELF_ROLE_MANAGEMENT_DENIED') {
      detail = 'Kamu tidak dapat mengubah role akunmu sendiri.'
    }

    return `
<h2>${premiumEmoji('cancel')} AKSES ROLE DITOLAK</h2>
<table bordered striped>
<tr><th>${premiumEmoji('admin')} Role Kamu</th><td><b>${ui.esc(actorRole)}</b></td></tr>
<tr><th>${premiumEmoji('star')} Role Diminta</th><td><b>${ui.esc(requested)}</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} ${ui.esc(detail)}</blockquote>`
  }

  async function addRoleCommand(ctx, role, command) {
    const actorId = Number(ctx.from?.id || 0)
    const initialDecision = access?.roleManagementDecision(actorId, role, 0)
    if (!initialDecision?.ok) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), roleHierarchyDeniedHtml(initialDecision, role), {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Memeriksa hierarki role...'
      })
    }

    const { target, duration, durationToken } = await resolveRoleTarget(ctx, ctx.match, { needDuration: true })

    if (!target || !duration) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), roleCommandUsage(command), {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Membuka panduan akses...'
      })
    }

    const targetDecision = access.roleManagementDecision(actorId, role, target.id)
    if (!targetDecision.ok) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), roleHierarchyDeniedHtml(targetDecision, role), {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Memeriksa hierarki target...'
      })
    }

    const row = access.setRole({
      userId: target.id,
      role,
      durationMs: duration.ms,
      addedBy: ctx.from?.id,
      username: target.username,
      displayName: target.displayName
    })

    const expiry = new Date(row.expiresAt).toLocaleString('id-ID', { timeZone: config.timezone })
    const botUsername = normalizeBotUsername(ctx.me?.username || '')
    const html = roleAccessHtml({
      action: 'add',
      roleTitle: roleTitle(role),
      targetName: target.displayName || target.username || target.id,
      targetUsername: target.username || '',
      targetId: target.id,
      durationText: formatDuration(duration.ms),
      durationToken,
      addedAtText: new Date(row.addedAt || Date.now()).toLocaleString('id-ID', { timeZone: config.timezone }),
      expiresAtText: expiry,
      botUsername
    })
    const roleKeyboard = roleAccessKeyboard(ui, botUsername)

    await ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), html, {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: roleKeyboard,
      thinkingText: 'Menambahkan akses...'
    })

    if (Number(target.id) !== Number(ctx.chat.id)) {
      await ui.live(target.id, html, {
        chatType: 'private',
        replyMarkup: roleKeyboard,
        thinkingText: 'Mengaktifkan akses userbot...'
      }).catch(() => {})
    }
  }

  async function delRoleCommand(ctx, role, command) {
    const actorId = Number(ctx.from?.id || 0)
    const initialDecision = access?.roleManagementDecision(actorId, role, 0)
    if (!initialDecision?.ok) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), roleHierarchyDeniedHtml(initialDecision, role), {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Memeriksa hierarki role...'
      })
    }

    const { target } = await resolveRoleTarget(ctx, ctx.match, { needDuration: false })
    if (!target) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), roleCommandUsage(command), {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Membuka panduan akses...'
      })
    }

    const targetDecision = access.roleManagementDecision(actorId, role, target.id)
    if (!targetDecision.ok) {
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), roleHierarchyDeniedHtml(targetDecision, role), {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Memeriksa hierarki target...'
      })
    }

    const result = access.removeRole(target.id, role, actorId)
    if (!result.ok) {
      const detail = result.reason === 'PRIMARY_OWNER_PROTECTED'
        ? 'Owner utama dari ENV tidak dapat dihapus.'
        : result.reason === 'ROLE_MISMATCH'
          ? `Title user saat ini adalah ${roleTitle(result.current?.role)}.`
          : 'User tidak memiliki title tersebut.'
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} GAGAL MENGHAPUS AKSES</h2>
<blockquote>${premiumEmoji('info')} ${ui.esc(detail)}</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Memeriksa akses...'
      })
    }

    await manager.removeOne(target.id).catch(() => {})

    const botUsername = normalizeBotUsername(ctx.me?.username || '')
    const html = roleAccessHtml({
      action: 'remove',
      roleTitle: roleTitle(role),
      targetName: target.displayName || target.username || target.id,
      targetUsername: target.username || '',
      targetId: target.id,
      botUsername
    })
    const roleKeyboard = roleAccessKeyboard(ui, botUsername, { removed: true })

    await ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), html, {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: roleKeyboard,
      thinkingText: 'Menghapus akses...'
    })

    if (Number(target.id) !== Number(ctx.chat.id)) {
      await ui.live(target.id, html, {
        chatType: 'private',
        replyMarkup: roleKeyboard,
        thinkingText: 'Akses userbot diperbarui...'
      }).catch(() => {})
    }
  }

  bot.command('addprem', (ctx) => addRoleCommand(ctx, 'premium', 'addprem'))
  bot.command(['unprem', 'delprem'], (ctx) => delRoleCommand(ctx, 'premium', 'unprem'))
  bot.command('addseles', (ctx) => addRoleCommand(ctx, 'seller', 'addseles'))
  bot.command('delseles', (ctx) => delRoleCommand(ctx, 'seller', 'delseles'))
  bot.command('addadmin', (ctx) => addRoleCommand(ctx, 'admin', 'addadmin'))
  bot.command('deladmin', (ctx) => delRoleCommand(ctx, 'admin', 'deladmin'))
  bot.command('addowner', (ctx) => addRoleCommand(ctx, 'owner', 'addowner'))
  bot.command(['delowner', 'delowenr'], (ctx) => delRoleCommand(ctx, 'owner', 'delowner'))
  bot.command('adddev', (ctx) => addRoleCommand(ctx, 'developer', 'adddev'))
  bot.command('deldev', (ctx) => delRoleCommand(ctx, 'developer', 'deldev'))

  // Role CEO & Tangan Kanan sudah dihapus — tolak command lama biar tidak nempel
  async function removedRoleCommand(ctx, name) {
    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} ROLE SUDAH DIHAPUS</h2>
<table bordered striped>
<tr><th>${premiumEmoji('warning')} Command</th><td><code>${ui.esc(name)}</code></td></tr>
<tr><th>${premiumEmoji('info')} Status</th><td><b>Tidak tersedia</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Role CEO dan Tangan Kanan sudah dihapus dari sistem. Gunakan role: Premium, Seles, Admin, atau Owner.</blockquote>`, {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      thinkingText: 'Role tidak tersedia...'
    })
  }
  bot.command(['addceo', 'delceo'], (ctx) => removedRoleCommand(ctx, ctx.message?.text || 'addceo/delceo'))
  bot.command(['addtk', 'deltk'], (ctx) => removedRoleCommand(ctx, ctx.message?.text || 'addtk/deltk'))

  bot.command(['roles', 'roleuserbot'], async (ctx) => {
    if (!ownerOnly(ctx, access)) return
    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), roleMenuHtml(), {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: roleMenuKeyboard(ui),
      thinkingText: 'Membuka role userbot...'
    })
  })

  bot.command(['trials', 'listtrial', 'datatrial'], async (ctx) => {
    if (!ownerOnly(ctx, access)) return
    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), trialOwnerHtml(access, ui.esc), {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      replyMarkup: { inline_keyboard: [[ui.button('ACCESS LIST', { callbackData: 'ui:accesslist', style: 'primary', emoji: 'group' }), ui.button('HOME', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })]] },
      thinkingText: 'Membaca data trial...'
    })
  })

  bot.command(['accesslist', 'listaccess'], async (ctx) => {
    if (!ownerOnly(ctx, access)) return
    const rows = access.list({ includeExpired: false })
    const body = rows.slice(0, 50).map((row, i) => {
      const exp = row.permanent
        ? 'PERMANEN'
        : new Date(row.expiresAt).toLocaleString('id-ID', { timeZone: config.timezone })
      return `<tr><th>${i + 1}. ${row.userId}</th><td><b>${accessTitleOf(row)}</b> • ${ui.esc(exp)}</td></tr>`
    }).join('') || `<tr><th>${premiumEmoji('info')} Data</th><td>Kosong.</td></tr>`

    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('admin')} ACCESS LIST</h2>
<table bordered striped>${body}</table>`, {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      thinkingText: 'Membaca daftar akses...'
    })
  })

  bot.command('dbstatus', async (ctx) => {
    if (!ownerOnly(ctx, access)) return
    const status = getDatabaseStatus()
    const sizeKb = (Number(status.sizeBytes || 0) / 1024).toFixed(2)
    return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('status')} JSON STORAGE STATUS</h2>
<table bordered striped>
<tr><th>${premiumEmoji('status')} Mode</th><td><b>JSON LOCAL • ONLINE</b></td></tr>
<tr><th>${premiumEmoji('user')} Saved Userbot</th><td><b>${status.userbots || 0}</b></td></tr>
<tr><th>${premiumEmoji('chart')} Size</th><td><b>${sizeKb} KB</b></td></tr>
<tr><th>${premiumEmoji('info')} File</th><td><code>${ui.esc(status.localFile || './data/userbot-db.json')}</code></td></tr>
<tr><th>${premiumEmoji('check')} Auto Reconnect</th><td><b>AKTIF</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Tidak memakai MongoDB. Session diexport ke JSON dan otomatis di-import kembali ketika bot/panel restart.</blockquote>`, {
      chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
      thinkingText: 'Mengecek penyimpanan JSON...'
    })
  })

  // Bukti pembayaran akses dikirim sebagai FOTO di chat bot, lalu
  // diteruskan sebagai foto asli (file_id) ke OWNER_ID dari .env.
  bot.on('message:photo', async (ctx) => {
    const userId = Number(ctx.from?.id || 0)
    const pending = pendingAccessPayments.get(userId)
    if (!pending) return

    if (Date.now() - Number(pending.createdAt || 0) > ACCESS_PAYMENT_TTL_MS) {
      pendingAccessPayments.delete(userId)
      return ctx.reply('⌛ Sesi bukti pembayaran sudah kedaluwarsa. Silakan buka menu Beli Akses dan ulangi.')
    }

    if (String(ctx.chat?.type || '') !== 'private') {
      return ctx.reply('Kirim bukti pembayaran melalui chat pribadi bot, bukan grup.')
    }

    const photo = Array.isArray(ctx.message?.photo) ? ctx.message.photo.at(-1) : null
    const fileId = String(photo?.file_id || '').trim()
    if (!fileId) return ctx.reply('Foto tidak terbaca. Kirim ulang bukti pembayaran sebagai foto.')

    const username = String(ctx.from?.username || '').replace(/^@/, '')
    const fullName = [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(' ').trim() || 'Pengguna Telegram'
    const caption = [
      '🧾 <b>BUKTI PEMBAYARAN AKSES USERBOT</b>',
      '',
      `<b>Nama:</b> ${ui.esc(fullName)}`,
      `<b>Username:</b> ${username ? '@' + ui.esc(username) : '-'}`,
      `<b>User ID:</b> <code>${userId}</code>`,
      `<b>Role:</b> ${ui.esc(accessRoleLabel(pending.role))}`,
      `<b>Total:</b> ${formatRupiah(pending.price)}`,
      `<b>Waktu:</b> ${ui.esc(new Date().toLocaleString('id-ID', { timeZone: config.timezone }))}`
    ].join('\n')

    try {
      if (!ROOT_OWNER_ID) throw new Error('OWNER_ID belum diatur di .env')
      await bot.api.sendPhoto(ROOT_OWNER_ID, fileId, {
        caption,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [[ui.button('Live Chat', { callbackData: `ui:livechat_reply:${userId}`, style: 'primary', emoji: 'message' })]] }
      })
      pendingAccessPayments.delete(userId)
      await ctx.reply(
        '✅ Bukti pembayaran berhasil dikirim ke Owner. Tunggu verifikasi dan aktivasi akses.',
        { reply_markup: { inline_keyboard: [
          [ui.button('Live Chat', { callbackData: 'ui:livechat_start', style: 'success', emoji: 'message' })],
          [ui.button('Kembali ke Beli Akses', { callbackData: 'ui:beli_akses', style: 'primary', emoji: 'shop' })]
        ] } }
      )
    } catch (error) {
      console.error(`[ACCESS PAYMENT PROOF] Gagal meneruskan bukti user=${userId} owner=${ROOT_OWNER_ID}:`, error?.message || error)
      await ctx.reply('❌ Bukti belum berhasil dikirim ke Owner. Pastikan Owner sudah membuka bot ini (/start), lalu kirim ulang foto bukti pembayaran.')
    }
  })

  // Pesan Live Chat diproses sebelum flow login. Satu pesan per giliran,
  // agar chat pribadi bot tidak berubah menjadi relay tanpa batas.
  bot.on('message:text', async (ctx, next) => {
    const senderId = Number(ctx.from?.id || 0)
    const pending = pendingLiveChat.get(senderId)
    if (!pending) return next()
    if (Date.now() - Number(pending.createdAt || 0) > 30 * 60 * 1000) {
      pendingLiveChat.delete(senderId)
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), '<blockquote>Sesi Live Chat kedaluwarsa. Tekan tombol Live Chat untuk memulai lagi.</blockquote>', { chatType: ctx.chat.type })
    }
    const message = String(ctx.message?.text || '').trim()
    if (!message || message.startsWith('/')) return
    pendingLiveChat.delete(senderId)

    if (pending.side === 'user') {
      if (!ROOT_OWNER_ID) return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), '<blockquote>OWNER_ID belum diatur di .env.</blockquote>', { chatType: ctx.chat.type })
      const name = [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(' ') || 'Pengguna Telegram'
      const username = ctx.from?.username ? `@${ui.esc(ctx.from.username)}` : '-'
      const ownerKeyboard = { inline_keyboard: [[ui.button('Balas Pesan', { callbackData: `ui:livechat_reply:${senderId}`, style: 'primary', emoji: 'message' })]] }
      await ui.live(ROOT_OWNER_ID, `<h2>${premiumEmoji('message')} LIVE CHAT DARI USER</h2><table bordered striped><tr><th>Nama</th><td>${ui.esc(name)}</td></tr><tr><th>Username</th><td>${username}</td></tr><tr><th>User ID</th><td><code>${senderId}</code></td></tr></table><blockquote>${ui.esc(message)}</blockquote>`, { chatType: 'private', replyMarkup: ownerKeyboard, thinkingText: 'Meneruskan pesan...' })
      return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), '<blockquote>Pesan berhasil dikirim ke Owner. Tunggu balasan melalui bot ini.</blockquote>', { chatType: ctx.chat.type })
    }

    if (pending.side === 'owner' && senderId === ROOT_OWNER_ID && pending.targetUserId) {
      const target = pending.targetUserId
      const userKeyboard = { inline_keyboard: [[ui.button('Balas Pesan', { callbackData: `ui:livechat_user_reply:${target}`, style: 'primary', emoji: 'message' })]] }
      try {
        await ui.live(target, `<h2>${premiumEmoji('message')} BALASAN OWNER</h2><blockquote>${ui.esc(message)}</blockquote>`, { chatType: 'private', replyMarkup: userKeyboard, thinkingText: 'Mengirim balasan...' })
        return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), '<blockquote>Balasan berhasil dikirim ke user.</blockquote>', { chatType: ctx.chat.type })
      } catch (error) {
        console.error('[LIVE CHAT] Gagal mengirim balasan:', error?.message || error)
        return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `<blockquote>Gagal mengirim balasan: ${ui.esc(error?.message || 'unknown error')}</blockquote>`, { chatType: ctx.chat.type })
      }
    }
  })

  // Input login userbot. OTP dan password tidak pernah ditulis ke console/database.
  bot.on('message:text', async (ctx) => {
    const userId = Number(ctx.from?.id || 0)
    const flow = loginFlows.get(userId)
    if (!flow) return

    const rawText = String(ctx.message.text ?? '')
    const raw = rawText.trim()
    if (!raw || raw.startsWith('/')) return

    if (flow.stage === 'phone') {
      const phone = raw.replace(/[\s()-]/g, '')
      if (!/^\+\d{7,16}$/.test(phone)) {
        return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} NOMOR TIDAK VALID</h2>
<blockquote>${premiumEmoji('info')} Gunakan format internasional. Contoh <code>+628123456789</code>.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          thinkingText: 'Memeriksa nomor...'
        })
      }

      try { await ctx.deleteMessage().catch(() => {}) } catch {}
      flow.stage = 'working'
      try {
        const login = await manager.beginLogin({ expectedUserId: userId, phone })
        setFlow(userId, { stage: 'otp', login }, ctx.chat.id)
        return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('check')} OTP TERKIRIM</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Nomor</th><td><code>${maskPhone(phone)}</code></td></tr>
<tr><th>${premiumEmoji('info')} Langkah 2</th><td>Kirim kode OTP dari Telegram.</td></tr>
</table>
<blockquote>${premiumEmoji('info')} Bisa diketik <code>1 2 3 4 5</code> atau <code>12345</code>. Pesan OTP akan langsung dihapus bot setelah dibaca.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[ui.button('Batalkan', { callbackData: 'ubot:cancel', style: 'danger', emoji: 'cancel' })]] },
          thinkingText: 'Mengirim OTP Telegram...'
        })
      } catch (error) {
        clearFlow(userId)
        const code = authErrorCode(error)
        const hint = code.includes('ALREADY_SAVED')
          ? 'Session sudah tersimpan. Gunakan Restart/Aktifkan Ulang.'
          : code.includes('MAX_BOT')
            ? `Kapasitas maksimal ${config.maxBot} userbot sudah tercapai.`
            : code
        return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} GAGAL MENGIRIM OTP</h2>
<blockquote>${premiumEmoji('info')} ${ui.esc(hint)}</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })]] },
          thinkingText: 'Memeriksa Telegram...'
        })
      }
    }

    if (flow.stage === 'otp') {
      try { await ctx.deleteMessage().catch(() => {}) } catch {}
      const otp = raw.replace(/\D/g, '')
      try {
        const result = await manager.submitCode(flow.login, otp)
        if (result?.needPassword) {
          setFlow(userId, { stage: 'password', login: flow.login }, ctx.chat.id)
          return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('tag')} VERIFIKASI 2 LANGKAH</h2>
<blockquote>${premiumEmoji('info')} Akun Anda memakai password 2FA. Kirim password 2FA sekarang. Pesan password akan langsung dihapus dan tidak disimpan.</blockquote>`, {
            chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
            replyMarkup: { inline_keyboard: [[ui.button('Batalkan', { callbackData: 'ubot:cancel', style: 'danger', emoji: 'cancel' })]] },
            thinkingText: 'OTP benar, memeriksa 2FA...'
          })
        }
        clearFlow(userId)
        const prefixes = await manager.prefixes(userId)
        return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('check')} USERBOT BERHASIL DIAKTIFKAN</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Akun</th><td><b>${ui.esc(result.self?.displayName || result.self?.username || userId)}</b></td></tr>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${userId}</code></td></tr>
<tr><th>${premiumEmoji('tag')} Prefix</th><td><code>${prefixes.join(' ')}</code></td></tr>
<tr><th>${premiumEmoji('status')} Status</th><td><b>ONLINE</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Userbot ini hanya menjalankan command dari akun Telegram Anda sendiri. Module yang aktif langsung tersedia.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: homeKeyboard(ui, { online: true, saved: true, owner: ownerOnly(ctx, access) }),
          thinkingText: 'Menyalakan userbot Anda...'
        })
      } catch (error) {
        const code = authErrorCode(error)
        if (code.includes('PHONE_CODE_EXPIRED')) {
          await cancelFlow(userId)
        }
        const message = code.includes('PHONE_CODE_INVALID')
          ? 'OTP salah. Kirim ulang OTP yang benar.'
          : code.includes('PHONE_CODE_EXPIRED')
            ? 'OTP sudah expired. Mulai ulang lewat tombol Buat Userbot.'
            : code.includes('ACCOUNT_MISMATCH')
              ? 'Akun Telegram yang login berbeda dengan akun yang sedang memakai bot. Gunakan nomor milik akun ini sendiri.'
              : code === '401' || code.includes('SESSION_PASSWORD_NEEDED')
                ? 'OTP benar dan akun memakai 2FA. Kirim password 2FA pada langkah berikutnya.'
                : code
        return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} LOGIN BELUM BERHASIL</h2>
<blockquote>${premiumEmoji('info')} ${ui.esc(message)}</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          thinkingText: 'Memeriksa OTP...'
        })
      }
    }

    if (flow.stage === 'password') {
      try { await ctx.deleteMessage().catch(() => {}) } catch {}
      try {
        const result = await manager.submitPassword(flow.login, rawText)
        clearFlow(userId)
        const prefixes = await manager.prefixes(userId)
        return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('check')} USERBOT BERHASIL DIAKTIFKAN</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Akun</th><td><b>${ui.esc(result.self?.displayName || result.self?.username || userId)}</b></td></tr>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${userId}</code></td></tr>
<tr><th>${premiumEmoji('tag')} Prefix</th><td><code>${prefixes.join(' ')}</code></td></tr>
<tr><th>${premiumEmoji('status')} Status</th><td><b>ONLINE</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} 2FA hanya digunakan untuk proses login ini dan tidak disimpan.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: homeKeyboard(ui, { online: true, saved: true, owner: ownerOnly(ctx, access) }),
          thinkingText: 'Mengaktifkan session...'
        })
      } catch (error) {
        const code = authErrorCode(error)
        const message = code.includes('PASSWORD_HASH_INVALID')
          ? 'Password 2FA salah. Silakan kirim ulang password yang benar.'
          : code.includes('PHONE_PASSWORD_FLOOD')
            ? 'Terlalu banyak percobaan password 2FA. Tunggu sebentar lalu coba lagi.'
            : code.includes('ACCOUNT_MISMATCH')
              ? 'Akun yang dihubungkan bukan akun Telegram yang sedang memakai bot ini.'
              : code === '401'
                ? 'Telegram masih meminta verifikasi 2FA. Kirim ulang password 2FA yang benar.'
                : code
        return ui.live((ctx.chat?.id || ctx.callbackQuery?.message?.chat?.id), `
<h2>${premiumEmoji('cancel')} 2FA GAGAL</h2>
<blockquote>${premiumEmoji('info')} ${ui.esc(message)}</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          thinkingText: 'Memeriksa 2FA...'
        })
      }
    }
  })

  async function handleModuleBroadcastCallback(ctx) {
    const data = String(ctx.callbackQuery?.data || '')
    const match = data.match(/^modbc:(yes|no)(?::([A-Za-z0-9_-]+))?$/)
    if (!match) return false

    const action = String(match[1] || '')
    const requestedToken = String(match[2] || '')
    const clickerId = Number(ctx.from?.id || 0)

    if (clickerId !== ROOT_OWNER_ID) {
      await ctx.answerCallbackQuery({
        text: 'Konfirmasi broadcast hanya untuk owner utama.',
        show_alert: true
      }).catch(() => {})
      return true
    }

    cleanPendingModuleBroadcasts()
    const loaded = readPendingModuleBroadcast(requestedToken)
    if (!loaded?.row) {
      await ctx.answerCallbackQuery({
        text: 'Data broadcast tidak ditemukan / sudah expired.',
        show_alert: true
      }).catch(() => {})
      return true
    }

    const token = loaded.token
    const pending = loaded.row
    const callbackMessage = ctx.callbackQuery?.message || null
    const callbackChatId = Number(callbackMessage?.chat?.id || 0)
    const callbackMessageId = Number(callbackMessage?.message_id || 0)

    if (action === 'no') {
      removePendingModuleBroadcast(token)
      await ctx.answerCallbackQuery({ text: 'Broadcast dibatalkan.' }).catch(() => {})

      const html = `${moduleUpdateHtml(pending.diff)}
<hr>
<h3>${premiumEmoji('cancel')} BROADCAST DIBATALKAN</h3>
<p>${premiumEmoji('info')} Update tidak dikirim ke subscriber.</p>`

      if (callbackChatId && callbackMessageId) {
        await ui.editRich({
          chatId: callbackChatId,
          messageId: callbackMessageId,
          html,
          replyMarkup: { inline_keyboard: [] },
          retries: 2
        }).catch(async () => {
          await ui.sendRich(ROOT_OWNER_ID, html).catch(() => {})
        })
      } else {
        await ui.sendRich(ROOT_OWNER_ID, html).catch(() => {})
      }
      console.log(`[MODULE BROADCAST CANCELLED] token=${token}`)
      return true
    }

    if (action === 'yes') {
      // ACK secepat mungkin supaya tombol langsung merespons di iPhone.
      await ctx.answerCallbackQuery({ text: 'Broadcast dimulai...' }).catch(() => {})

      try {
        const result = await broadcastConfirmedModuleUpdate(pending.diff)
        removePendingModuleBroadcast(token)

        const html = `${moduleUpdateHtml(pending.diff)}
<hr>
<h3>${premiumEmoji(result.failed ? 'time' : 'check')} BROADCAST SELESAI</h3>
<table bordered striped>
<tr><th>${premiumEmoji('group')} Target</th><td><b>${result.attempted}</b></td></tr>
<tr><th>${premiumEmoji('check')} Berhasil</th><td><b>${result.sent}</b></td></tr>
<tr><th>${premiumEmoji('cancel')} Gagal</th><td><b>${result.failed}</b></td></tr>
</table>`

        if (callbackChatId && callbackMessageId) {
          await ui.editRich({
            chatId: callbackChatId,
            messageId: callbackMessageId,
            html,
            replyMarkup: { inline_keyboard: [] },
            retries: 2
          }).catch(async () => {
            await ui.sendRich(ROOT_OWNER_ID, html).catch(() => {})
          })
        } else {
          await ui.sendRich(ROOT_OWNER_ID, html).catch(() => {})
        }

        console.log(`[MODULE BROADCAST CONFIRMED] attempted=${result.attempted} sent=${result.sent} failed=${result.failed}`)
      } catch (error) {
        // Jangan hapus pending jika proses broadcast gagal total; owner bisa retry.
        const reason = String(error?.message || error || 'BROADCAST_FAILED')
        console.error(`[MODULE BROADCAST CONFIRM FAIL] token=${token}: ${reason}`)
        await ui.sendRich(ROOT_OWNER_ID, `
<h2>${premiumEmoji('cancel')} BROADCAST GAGAL</h2>
<p>${premiumEmoji('info')} <code>${ui.esc(reason)}</code></p>
<p>${premiumEmoji('refresh')} Data konfirmasi tetap disimpan. Tekan tombol konfirmasi lagi untuk retry.</p>`, {
          replyMarkup: moduleBroadcastConfirmMarkup()
        }).catch(() => {})
      }
      return true
    }

    return false
  }

  // Handler khusus diletakkan sebelum handler callback umum supaya tombol
  // KONFIRMASI tidak tergantung cabang callback menu lain.
  bot.callbackQuery(/^modbc:(?:yes|no)(?::[A-Za-z0-9_-]+)?$/, async (ctx) => {
    await handleModuleBroadcastCallback(ctx)
  })

  // MEYMELL_BUILDAUTO_V3_CALLBACK
  // Dedicated grammy callback listener BEFORE the generic callback router.
  globalThis[Symbol.for('meymell.buildauto.control.ready.v3')] = true
  bot.callbackQuery(/^ba3:[A-Za-z0-9_-]{12}:(?:add|none|cancel|more|finish)$/, async (ctx) => {
    const hook = globalThis[Symbol.for('meymell.buildauto.callback.v1')]
    console.log('[BUILDAUTO V3 CLICK]', String(ctx.callbackQuery?.data||'').slice(0,50), 'user=',ctx.from?.id)
    if (typeof hook !== 'function') {
      await ctx.answerCallbackQuery({text:'Modul BuildAuto belum dimuat. Restart userbot.', show_alert:true}).catch(()=>{})
      return
    }
    try {
      const handled = await hook({ctx, ui, manager})
      if (!handled) await ctx.answerCallbackQuery({text:'Tombol BuildAuto tidak dikenal.', show_alert:true}).catch(()=>{})
    } catch(error) {
      console.error('[BUILDAUTO V3 CALLBACK ERROR]',error)
      await ctx.answerCallbackQuery({text:'BuildAuto error, periksa console.',show_alert:true}).catch(()=>{})
    }
  })

  
  // Pending input Force Join dari Owner Panel
  bot.on('message:text', async (ctx, next) => {
    try {
      const uid = Number(ctx.from?.id || 0)
      if (!uid || uid !== Number(config.ownerId || 0)) return next()
      const pending = globalThis.__fjPending?.get?.(uid)
      if (!pending || (Date.now() - (pending.at || 0)) > 120000) {
        if (pending) globalThis.__fjPending.delete(uid)
        return next()
      }
      const text = String(ctx.message?.text || '').trim()
      if (!text || text.startsWith('/')) return next()
      globalThis.__fjPending.delete(uid)
      try {
        if (pending.mode === 'addch') {
          const e = addForceJoin(text, 'channel')
          await ctx.reply(`✅ Channel ditambah: ${e.username ? '@' + e.username : e.id}`)
        } else if (pending.mode === 'addgroup') {
          const e = addForceJoin(text, 'group')
          await ctx.reply(`✅ Group ditambah: ${e.username ? '@' + e.username : e.id}`)
        } else if (pending.mode === 'deljoin') {
          const e = removeForceJoin(text)
          await ctx.reply(`🗑 Dihapus: ${e.username ? '@' + e.username : e.id}`)
        }
      } catch (e) {
        await ctx.reply('❌ ' + (e.message || e))
      }
    } catch {
      return next()
    }
  })

  bot.on('callback_query:data', async (ctx) => {
  try {
    // Guest/inline kadang tidak membawa ctx.from penuh
    if (!ctx.from && ctx.callbackQuery?.from) {
      try { ctx.from = ctx.callbackQuery.from } catch (_) {}
    }
    const data = String(ctx.callbackQuery?.data || '')
    // Safe chat id: guest/inline callback kadang tanpa ctx.chat
    const safeChatId = () =>
      Number(
        ctx.chat?.id ||
        ctx.callbackQuery?.message?.chat?.id ||
        0
      )

    if (!data) {
      await ctx.answerCallbackQuery({ text: 'Data tombol kosong.', show_alert: false }).catch(() => {})
      return
    }

    // Generic callback untuk SEMUA tombol "AMBIL FOTO / VIDEO / AUDIO / FILE".
    // Future module cukup registerMediaAction(); control-bot tidak perlu diedit lagi.
    if (data.startsWith('mx:')) {
      const match = data.match(/^mx:(\d+):(-?\d+):([A-Za-z0-9_-]{6,32})$/)

      if (!match) {
        await ctx.answerCallbackQuery({
          text: 'Data media tidak valid.',
          show_alert: true
        }).catch(() => {})
        return
      }

      const ownerId = Number(match[1] || 0)
      const chatId = Number(match[2] || 0)
      const token = String(match[3] || '')
      const record = getMediaAction(token)

      if (
        !record ||
        Number(record.ownerId || 0) !== ownerId ||
        String(record.chatId || '') !== String(chatId)
      ) {
        await ctx.answerCallbackQuery({
          text: 'Media sudah expired. Jalankan fiturnya lagi.',
          show_alert: true
        }).catch(() => {})
        return
      }

      if (!manager?.has?.(ownerId)) {
        await ctx.answerCallbackQuery({
          text: 'Akun userbot sedang offline.',
          show_alert: true
        }).catch(() => {})
        return
      }

      const kind = String(record.kind || 'media').toLowerCase()
      const label = kind === 'photo'
        ? 'Mengambil foto...'
        : kind === 'video'
          ? 'Mengambil video...'
          : kind === 'audio'
            ? 'Mengambil audio...'
            : 'Mengambil media...'

      await ctx.answerCallbackQuery({ text: label }).catch(() => {})

      try {
        await sendGenericMediaAction(manager, ownerId, chatId, record)
      } catch (error) {
        const reason = String(error?.message || error || 'MEDIA_ACTION_FAILED')
        console.warn(`[GENERIC AMBIL MEDIA] owner=${ownerId} chat=${chatId}: ${reason}`)
      }
      return
    }




    if (data.startsWith('igget:')) {
      const match = data.match(/^igget:(\d+):(-?\d+):([A-Za-z0-9_-]{6,30})$/)
      if (!match) {
        await ctx.answerCallbackQuery({
          text: 'Data media Instagram tidak valid.',
          show_alert: true
        }).catch(() => {})
        return
      }

      const ownerId = Number(match[1] || 0)
      const chatId = Number(match[2] || 0)
      const token = String(match[3] || '')
      const record = getInstagramCallback(token)

      if (
        !record ||
        Number(record.ownerId || 0) !== ownerId ||
        String(record.chatId || '') !== String(chatId)
      ) {
        await ctx.answerCallbackQuery({
          text: 'Link media sudah expired. Jalankan .ig lagi.',
          show_alert: true
        }).catch(() => {})
        return
      }

      if (!manager?.has?.(ownerId)) {
        await ctx.answerCallbackQuery({
          text: 'Akun userbot sedang offline.',
          show_alert: true
        }).catch(() => {})
        return
      }

      await ctx.answerCallbackQuery({
        text: record.isVideo ? 'Mengambil video...' : 'Mengambil foto...'
      }).catch(() => {})

      try {
        await sendInstagramMediaByUserbot(manager, ownerId, chatId, record)
      } catch (error) {
        const reason = String(error?.message || error || 'INSTAGRAM_SEND_FAILED')
        console.warn(`[INSTAGRAM AMBIL MEDIA] owner=${ownerId} chat=${chatId}: ${reason}`)
      }
      return
    }

    if (data.startsWith('ttget:')) {
      const match = data.match(/^ttget:(\d+):(-?\d+):([A-Za-z0-9_-]{6,30})$/)
      if (!match) {
        await ctx.answerCallbackQuery({
          text: 'Data video tidak valid.',
          show_alert: true
        }).catch(() => {})
        return
      }

      const ownerId = Number(match[1] || 0)
      const chatId = Number(match[2] || 0)
      const token = String(match[3] || '')
      const record = getTikTokCallback(token)

      if (
        !record ||
        Number(record.ownerId || 0) !== ownerId ||
        String(record.chatId || '') !== String(chatId)
      ) {
        await ctx.answerCallbackQuery({
          text: 'Link video sudah expired. Jalankan .tt lagi.',
          show_alert: true
        }).catch(() => {})
        return
      }

      if (!manager?.has?.(ownerId)) {
        await ctx.answerCallbackQuery({
          text: 'Akun userbot sedang offline.',
          show_alert: true
        }).catch(() => {})
        return
      }

      // Tutup spinner dulu. Pengiriman media dilakukan oleh akun USERBOT,
      // bukan oleh control bot dan tanpa caption/text apa pun.
      await ctx.answerCallbackQuery({
        text: 'Mengambil video...'
      }).catch(() => {})

      try {
        await sendTikTokVideoByUserbot(manager, ownerId, chatId, record)
      } catch (error) {
        const reason = String(error?.message || error || 'VIDEO_SEND_FAILED')
        console.warn(`[TIKTOK AMBIL VIDEO] owner=${ownerId} chat=${chatId}: ${reason}`)
        // Callback sudah di-ACK. Kirim alert kedua tidak selalu diterima Telegram,
        // jadi log server menjadi sumber detail kalau CDN sedang gagal.
      }
      return
    }

    if (data.startsWith('modbc:')) {
      await handleModuleBroadcastCallback(ctx)
      return
    }

    if (data.startsWith('am:')) {
      const parts = data.split(':')
      const ownerId = Number(parts[1] || 0)
      const requestedPage = Math.max(0, Number(parts[2] || 0))
      const clickerId = Number(ctx.from?.id || 0)

      if (!ownerId || clickerId !== ownerId) {
        await ctx.answerCallbackQuery({
          text: ownerId ? 'Menu ini milik userbot lain.' : 'Data pemilik menu tidak valid.',
          show_alert: true
        }).catch(() => {})
        return
      }

      const inlineMessageId = String(ctx.callbackQuery?.inline_message_id || '')
      const callbackMessage = ctx.callbackQuery?.message || null
      const callbackChatId = Number(callbackMessage?.chat?.id || 0)
      const callbackMessageId = Number(callbackMessage?.message_id || 0)

      if (!inlineMessageId && (!callbackChatId || !callbackMessageId)) {
        await ctx.answerCallbackQuery({ text: 'Target ALL MENU tidak tersedia.', show_alert: true }).catch(() => {})
        return
      }

      // Hentikan spinner tombol secepat mungkin; edit Rich berjalan sesudah ACK.
      await ctx.answerCallbackQuery().catch(() => {})

      const prefixes = await getPrefix(ownerId).catch(() => [config.defaultPrefix])
      const prefix = userPrefix(prefixes)
      const viewer = helpViewer(access, ownerId)
      const page = allMenuPage(registry, requestedPage, prefix, viewer)
      const markup = allMenuKeyboard(ui, ownerId, page.page, page.totalPages)

      try {
        await ui.editRich({
          ...(inlineMessageId
            ? { inlineMessageId }
            : { chatId: callbackChatId, messageId: callbackMessageId }),
          html: page.html,
          replyMarkup: markup,
          retries: 2
        })
        await ctx.answerCallbackQuery().catch(() => {})
      } catch (error) {
        const description = String(error?.response?.data?.description || error?.message || error || '')
        console.warn(`[ALLMENU EDIT ${inlineMessageId ? 'INLINE' : 'DIRECT'}] ${description}`)
        await ctx.answerCallbackQuery({ text: 'Menu belum bisa diperbarui. Coba lagi.', show_alert: false }).catch(() => {})
      }
      return
    }

    if (data.startsWith('ih:')) {
      const parts = data.split(':')
      const ownerId = Number(parts[1] || 0)
      const kind = parts[2] || ''
      const value = Number(parts[3] || 0)
      const clickerId = Number(ctx.from?.id || 0)

      if (!ownerId) {
        await ctx.answerCallbackQuery({
          text: 'Data pemilik userbot tidak valid.',
          show_alert: true
        }).catch(() => {})
        return
      }

      const inlineMessageId = String(ctx.callbackQuery?.inline_message_id || '')
      const callbackMessage = ctx.callbackQuery?.message || null
      const callbackChatId = Number(callbackMessage?.chat?.id || 0)
      const callbackMessageId = Number(callbackMessage?.message_id || 0)

      // ih: dipakai oleh dua jalur:
      // 1) direct message dari control bot -> chat_id + message_id
      // 2) inline result -> inline_message_id
      // Dengan target yang benar, edit direct-bot mempertahankan premium emoji.
      if (!inlineMessageId && (!callbackChatId || !callbackMessageId)) {
        await ctx.answerCallbackQuery({
          text: 'Target menu tidak tersedia.',
          show_alert: true
        }).catch(() => {})
        return
      }

      // ACK callback dulu supaya tombol langsung terasa responsif.
      await ctx.answerCallbackQuery().catch(() => {})

      const prefixes = await getPrefix(ownerId).catch(() => [config.defaultPrefix])
      const prefix = userPrefix(prefixes)
      const runtime = manager.get(ownerId)
      const ubotUsername = String(runtime?.self?.username || access?.get?.(ownerId)?.username || '').replace(/^@/, '')
      const clickerUsername = String(ctx.from?.username || '').replace(/^@/, '')
      const viewer = helpViewer(access, ownerId, {
        userbotUsername: ubotUsername,
        viewerUsername: clickerUsername || ubotUsername,
        viewerId: clickerId || ownerId
      })
      let html = ''
      let markup = { inline_keyboard: [] }

      if (kind === 'n') {
        const help = categoryHelpPage(registry, 0, prefix, viewer)
        html = help.html
        markup = inlineHelpKeyboard(
          ui,
          registry,
          ownerId,
          0,
          viewer.viewerUsername
        )
      } else if (kind === 'h') {
        const help = categoryHelpPage(registry, value, prefix, viewer)
        html = help.html
        markup = inlineHelpKeyboard(
          ui,
          registry,
          ownerId,
          help.page,
          viewer.viewerUsername
        )
      } else if (kind === 'c') {
        // ih:ownerId:c:catIndex:page
        const catIndex = value
        const catPage = Number(parts[4] || 0)
        const cats = groupModulesByCategory(registry)
        const cat = cats[catIndex]
        if (!cat) {
          const help = categoryHelpPage(registry, 0, prefix, viewer)
          html = help.html
          markup = inlineHelpKeyboard(ui, registry, ownerId, 0, viewer.viewerUsername)
        } else {
          const dataPage = categoryModulesPage(registry, cat.name, catPage, prefix, viewer)
          html = dataPage.html
          markup = inlineCategoryModulesKeyboard(ui, registry, ownerId, catIndex, dataPage.page)
        }
      } else if (kind === 'm') {
        const modules = registry.modules()
        const moduleMeta = modules[value]
        const backCat = Number(parts[4])
        const backModPage = Number(parts[5] || 0)

        if (!moduleMeta) {
          const help = categoryHelpPage(registry, 0, prefix, viewer)
          html = `
<h2>${premiumEmoji('cancel')} MODULE BERUBAH</h2>
<blockquote>${premiumEmoji('info')} Daftar module berubah setelah restart. Help dimuat ulang.</blockquote>
${help.html}`
          markup = inlineHelpKeyboard(
            ui,
            registry,
            ownerId,
            0,
            viewer.viewerUsername
          )
        } else {
          html = moduleDetailHtml(
            registry,
            moduleMeta,
            prefix,
            viewer
          )
          markup = inlineModuleKeyboard(
            ui,
            registry,
            ownerId,
            value,
            backCat,
            backModPage
          )
        }
      } else {
        await ctx.answerCallbackQuery({ text: 'Aksi Help tidak dikenal.' }).catch(() => {})
        return
      }

      try {
        const editHtml = typeof stripRichMediaTags === 'function' ? stripRichMediaTags(html, { keepAudio: true }) : html
        // Hentikan animasi lama di pesan ini SEBELUM ganti halaman (hindari tick lama menimpa halaman baru)
        stopRgb(callbackChatId, callbackMessageId, inlineMessageId)
        await ui.editRich({
          ...(inlineMessageId
            ? { inlineMessageId }
            : { chatId: callbackChatId, messageId: callbackMessageId }),
          html: editHtml,
          replyMarkup: markup,
          retries: 2,
          inPlace: true
        })
        startHelpRgb(ui, {
          inlineMessageId,
          chatId: callbackChatId,
          messageId: callbackMessageId,
          ownerId: ownerId || clickerId,
          html: editHtml,
          markup
        })
        await ctx.answerCallbackQuery().catch(() => {})
      } catch (editError) {
        // Jangan replace menu callback dengan versi emoji biasa.
        // Pesan premium lama dipertahankan jika Telegram menolak edit.
        const description = String(
          editError?.response?.data?.description ||
          editError?.message ||
          editError ||
          ''
        )
        console.warn(`[HELP PREMIUM EDIT ${inlineMessageId ? 'INLINE' : 'DIRECT'}] ${description}`)
        await ctx.answerCallbackQuery({
          text: 'Menu belum bisa diperbarui. Coba tekan lagi.',
          show_alert: false
        }).catch(() => {})
      }
      return
    }

    await ctx.answerCallbackQuery().catch(() => {})

    if (data === 'ui:home') return sendHome(ctx)

    // ── Claim Akses Trial 3 Hari ──
    if (data === 'ui:claim_trial') {
      const userId = Number(ctx.from?.id || 0)
      const accessInfo = access?.get(userId)
      if (userId && userId === Number(config.ownerId || ROOT_OWNER_ID || 0)) {
        return ui.live(safeChatId(), `
<h2>${premiumEmoji('check')} HEAD OWNER</h2>
<blockquote>${premiumEmoji('info')} Akun owner tidak perlu claim trial.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })]] },
          thinkingText: 'Memeriksa trial...'
        })
      }
      if (accessInfo?.active) {
        return ui.live(safeChatId(), `
<h2>${premiumEmoji('warning')} SUDAH PUNYA AKSES</h2>
<table bordered striped>
<tr><th>${premiumEmoji('admin')} Role</th><td><b>${ui.esc(displayRoleTitle(accessInfo))}</b></td></tr>
<tr><th>${premiumEmoji('info')} Status</th><td><b>AKTIF</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Claim trial hanya untuk user tanpa role/akses.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[
            ui.button('Buat Userbot', { callbackData: 'ubot:create', style: 'success', emoji: 'rocket' }),
            ui.button('Home', { callbackData: 'ui:home', style: 'primary', emoji: 'shop' })
          ]] },
          thinkingText: 'Memeriksa trial...'
        })
      }
      if (hasClaimedTrial(userId) || access?.get?.(userId)?.isTrial) {
        return ui.live(safeChatId(), `
<h2>${premiumEmoji('cancel')} TRIAL SUDAH PERNAH DIKLAIM</h2>
<blockquote>${premiumEmoji('info')} Setiap akun hanya bisa claim trial <b>1 kali seumur hidup</b>. Silakan beli akses untuk melanjutkan.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[
            ui.button('Beli Akses Ubot', { callbackData: 'ui:beli_akses', style: 'success', emoji: 'shop' }),
            ui.button('Home', { callbackData: 'ui:home', style: 'primary', emoji: 'shop' })
          ]] },
          thinkingText: 'Memeriksa trial...'
        })
      }
      try {
        // Tandai claim dulu agar race condition double-click tidak lolos
        const marked = markTrialClaimed(userId, {
          role: 'premium',
          username: ctx.from?.username || '',
          displayName: [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(' ') || String(userId)
        })
        if (!marked) {
          return ui.live(safeChatId(), `
<h2>${premiumEmoji('cancel')} TRIAL SUDAH PERNAH DIKLAIM</h2>
<blockquote>${premiumEmoji('info')} Setiap akun hanya bisa claim trial <b>1 kali seumur hidup</b>.</blockquote>`, {
            chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
            replyMarkup: { inline_keyboard: [[
              ui.button('Beli Akses Ubot', { callbackData: 'ui:beli_akses', style: 'success', emoji: 'shop' }),
              ui.button('Home', { callbackData: 'ui:home', style: 'primary', emoji: 'shop' })
            ]] },
            thinkingText: 'Memeriksa trial...'
          })
        }

        const row = access.setRole({
          userId,
          role: 'premium',
          durationMs: TRIAL_MS,
          addedBy: 0,
          username: ctx.from?.username || '',
          displayName: [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(' ') || String(userId),
          source: 'trial',
          isTrial: true
        })
        const expText = row.expiresAt
          ? new Date(row.expiresAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })
          : `${TRIAL_DAYS} hari`
        const uname = ctx.from?.username ? `@${ctx.from.username}` : '-'
        const dname = [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(' ') || String(userId)

        // Notifikasi ke OWNER_ID di .env (pola Celine Veyra)
        const ownerTarget = Number(config.ownerId || ROOT_OWNER_ID || 0)
        if (ownerTarget) {
          ui.live(ownerTarget, `
<h2>${premiumEmoji('sparkle')} NOTIF CLAIM AKSES TRIAL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Nama</th><td><b>${ui.esc(dname)}</b></td></tr>
<tr><th>${premiumEmoji('tag')} Username</th><td><b>${ui.esc(uname)}</b></td></tr>
<tr><th>${premiumEmoji('id')} User ID</th><td><code>${userId}</code></td></tr>
<tr><th>${premiumEmoji('star')} Akses</th><td><b>Akses Trial</b></td></tr>
<tr><th>${premiumEmoji('time')} Durasi</th><td><b>${TRIAL_DAYS} hari</b></td></tr>
<tr><th>${premiumEmoji('time')} Expired</th><td><b>${ui.esc(String(expText))}</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} User baru saja claim akses trial (1x seumur hidup).</blockquote>`, {
            chatType: 'private',
            thinkingText: 'Notif trial...'
          }).catch((err) => console.error('[claim_trial] notify owner:', err?.message || err))
        }

        return ui.live(safeChatId(), `
<h2>${premiumEmoji('check')} TRIAL BERHASIL DIKLAIM</h2>
<table bordered striped>
<tr><th>${premiumEmoji('star')} Role</th><td><b>Akses Trial</b></td></tr>
<tr><th>${premiumEmoji('time')} Durasi</th><td><b>${TRIAL_DAYS} hari</b></td></tr>
<tr><th>${premiumEmoji('time')} Expired</th><td><b>${ui.esc(String(expText))}</b></td></tr>
<tr><th>${premiumEmoji('info')} Klaim</th><td><b>1x seumur hidup — tidak bisa diulang</b></td></tr>
</table>
<blockquote>${premiumEmoji('rocket')} Lanjut buat userbot sekarang, atau beli akses penuh sebelum trial habis.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[
            ui.button('Buat Userbot', { callbackData: 'ubot:create', style: 'success', emoji: 'rocket' }),
            ui.button('Home', { callbackData: 'ui:home', style: 'primary', emoji: 'shop' })
          ]] },
          thinkingText: 'Mengaktifkan trial...'
        })
      } catch (e) {
        console.error('[claim_trial]', e.message)
        return ui.live(safeChatId(), `
<h2>${premiumEmoji('cancel')} GAGAL CLAIM TRIAL</h2>
<blockquote>${premiumEmoji('info')} ${ui.esc(e.message || 'unknown')}</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })]] },
          thinkingText: 'Gagal claim...'
        })
      }
    }

    // ── Beli Akses Ubot (pola Celine Veyra: tabel + tombol role + QRIS) ──
    if (data === 'ui:beli_akses') {
      const priceRows = ACCESS_ROLE_ORDER.map((role, i) => {
        const price = ACCESS_PRICES[role]
        return `<tr><th>${premiumEmoji(i % 2 ? 'star' : 'user')} ${ui.esc(accessRoleLabel(role))}</th><td><b>${formatRupiah(price)}</b></td></tr>`
      }).join('')
      const roleButtons = [
        [
          ui.button('Premium', { callbackData: 'ui:beli_role:premium', style: 'primary', emoji: 'star' }),
          ui.button('Seles', { callbackData: 'ui:beli_role:seller', style: 'primary', emoji: 'user' })
        ],
        [
          ui.button('Admin', { callbackData: 'ui:beli_role:admin', style: 'primary', emoji: 'admin' }),
          ui.button('Owner', { callbackData: 'ui:beli_role:owner', style: 'primary', emoji: 'star' })
        ],
        [
          ui.button('Claim Akses Trial 3 Hari', { callbackData: 'ui:claim_trial', style: 'success', emoji: 'check' }),
          ui.button('Home', { callbackData: 'ui:home', style: 'primary', emoji: 'shop' })
        ]
      ]
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('shop')} BELI ROLE</h2>
<table bordered striped>
<tr><th>Role</th><th>Harga</th></tr>
${priceRows}
</table>
<p>Role berfungsi untuk memberi user access fitur userbot ${ui.esc(config.botName)}. Ingin memakai fitur? gas beli sekarang. pilih role kamuu sekarang!</p>
<blockquote>${premiumEmoji('info')} Pilih role yang ingin anda beli lewat tombol dibawah.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: { inline_keyboard: roleButtons },
        thinkingText: 'Memuat daftar harga...'
      })
    }

    // Detail ketentuan role (setelah pilih tombol role)
    if (data.startsWith('ui:beli_role:')) {
      const role = data.slice('ui:beli_role:'.length)
      if (!ACCESS_PRICES[role]) {
        return ui.live(safeChatId(), `<h2>${premiumEmoji('cancel')} ROLE TIDAK VALID</h2>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[ui.button('Back', { callbackData: 'ui:beli_akses', style: 'primary' })]] }
        })
      }
      const label = accessRoleLabel(role)
      const price = ACCESS_PRICES[role]
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('shop')} Beli Role - ${ui.esc(label)}</h2>
<table bordered striped>
<tr><th>Harga</th><td><b>${formatRupiah(price)}</b></td></tr>
</table>
<p>Sebelum lanjut ke pembayaran, baca dulu ketentuannya:</p>
<p><b>Pembayaran WAJIB PAS</b> (${formatRupiah(price)}) sesuai harga di atas.</p>
<p>Role akan diberikan setelah owner konfirmasi bukti transfer anda.</p>
<p><b>SEMUA PEMBELIAN BERSIFAT FINAL, TIDAK ADA REFUND/PENGEMBALIAN DANA</b></p>
<blockquote>${premiumEmoji('info')} Kalau sudah baca & setuju, pencet tombol di bawah untuk lanjut pembayaran.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: {
          inline_keyboard: [
            [ui.button('Saya sudah baca & setuju', { callbackData: 'ui:beli_pay:' + role, style: 'success', emoji: 'check' })],
            [
              ui.button('Back', { callbackData: 'ui:beli_akses', style: 'primary', emoji: 'refresh' }),
              ui.button('Home', { callbackData: 'ui:home', style: 'primary', emoji: 'shop' })
            ]
          ]
        },
        thinkingText: 'Menyiapkan ketentuan...'
      })
    }

    // Layar pembayaran + QRIS (dari .env QRIS_IMAGE / DANA_NUMBER).
    // Gunakan sendPhoto Bot API supaya QRIS benar-benar terkirim sebagai foto,
    // bukan sekadar URL <img> di Rich Message yang tidak didukung semua klien.
    if (data.startsWith('ui:beli_pay:')) {
      const role = data.slice('ui:beli_pay:'.length)
      if (!ACCESS_PRICES[role]) {
        await ctx.answerCallbackQuery().catch(() => {})
        return ui.live(safeChatId(), `<h2>${premiumEmoji('cancel')} ROLE TIDAK VALID</h2>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[ui.button('Back', { callbackData: 'ui:beli_akses', style: 'primary' })]] }
        })
      }

      const label = accessRoleLabel(role)
      const price = ACCESS_PRICES[role]
      const qris = String(config.qrisImage || '').trim()
      const dana = String(config.danaNumber || '').trim() || '(nomor DANA belum di-setting Owner)'
      const ownerContact = String(config.developerUrl || config.channelUrl || '').trim()
      const rows = [
        [ui.button('Sudah Bayar • Kirim Bukti', { callbackData: 'ui:beli_bukti:' + role, style: 'success', emoji: 'check' })],
        [ui.button('Hubungi Owner', { url: ownerContact || 'https://t.me/', style: 'primary', emoji: 'admin' })],
        [
          ui.button('Back', { callbackData: 'ui:beli_role:' + role, style: 'primary', emoji: 'refresh' }),
          ui.button('Home', { callbackData: 'ui:home', style: 'primary', emoji: 'shop' })
        ]
      ]
      const paymentHtml = `
<h2>${premiumEmoji('shop')} PEMBAYARAN - ${ui.esc(label)}</h2>
<table bordered striped>
<tr><th>Role</th><td><b>${ui.esc(label)}</b></td></tr>
<tr><th>Total transfer</th><td><b>${formatRupiah(price)}</b></td></tr>
<tr><th>DANA</th><td><code>${ui.esc(dana)}</code></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Scan QRIS di atas, atau transfer manual ke nomor DANA tersebut.</blockquote>
<blockquote>${premiumEmoji('warning')} <b>Pembayaran WAJIB PAS.</b> Setelah transfer, tekan tombol <b>Sudah Bayar • Kirim Bukti</b>, lalu kirim foto bukti pembayaran di chat ini.</blockquote>
<blockquote>Semua pembelian bersifat final dan tidak ada refund.</blockquote>`

      await ctx.answerCallbackQuery().catch(() => {})
      if (qris) {
        try {
          // Foto QRIS dikirim sebagai media tersendiri; seluruh teks dan tombol
          // pembayaran dikirim sebagai Rich Message agar tampilannya konsisten.
          await ctx.replyWithPhoto(qris, { caption: `QRIS PEMBAYARAN • ${label}` })
        } catch (error) {
          console.error('[ACCESS PAYMENT QRIS] Gagal mengirim QRIS:', error?.message || error)
          await ui.live(safeChatId(), `
<h2>${premiumEmoji('warning')} FOTO QRIS GAGAL DIMUAT</h2>
<blockquote>Periksa URL <code>QRIS_IMAGE</code> di .env. Pembayaran manual melalui DANA tetap tersedia.</blockquote>`, {
            chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
            thinkingText: 'Memeriksa gambar QRIS...'
          })
        }
      }
      return ui.live(safeChatId(), paymentHtml, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: { inline_keyboard: rows },
        thinkingText: 'Menyiapkan detail pembayaran...'
      })
    }

    // Tombol konfirmasi pembayaran memasang state agar foto berikutnya
    // dari pembeli dikenali dan diteruskan ke OWNER_ID.
    if (data.startsWith('ui:beli_bukti:')) {
      const role = data.slice('ui:beli_bukti:'.length)
      if (!ACCESS_PRICES[role]) {
        return ctx.answerCallbackQuery({ text: 'Role tidak valid.', show_alert: true })
      }
      if (String(ctx.chat?.type || '') !== 'private') {
        return ctx.answerCallbackQuery({ text: 'Buka chat pribadi bot untuk mengirim bukti pembayaran.', show_alert: true })
      }
      pendingAccessPayments.set(Number(ctx.from?.id || ctx.callbackQuery?.from?.id || 0), { role, price: ACCESS_PRICES[role], createdAt: Date.now() })
      await ctx.answerCallbackQuery({ text: 'Mode kirim bukti pembayaran aktif.' }).catch(() => {})
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('info')} KIRIM BUKTI PEMBAYARAN</h2>
<blockquote>Silakan kirim foto bukti pembayaran atau screenshot transaksi di chat bot ini. Foto akan otomatis diteruskan ke Owner untuk diverifikasi.</blockquote>
<p>Kirim sebagai <b>FOTO</b>, bukan dokumen. Sesi ini berlaku selama 30 menit.</p>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: { inline_keyboard: [[ui.button('Live Chat', { callbackData: 'ui:livechat_start', style: 'primary', emoji: 'message' })]] },
        thinkingText: 'Mengaktifkan pengiriman bukti...'
      })
    }

    // Mulai Live Chat. Polanya one-shot seperti METAGZ V2: user mengirim
    // satu pesan, Owner membalas lewat tombol, lalu user dapat membalas lagi.
    if (data === 'ui:livechat_start') {
      if (String(ctx.chat?.type || '') !== 'private') {
        return ctx.answerCallbackQuery({ text: 'Live Chat hanya tersedia di chat pribadi bot.', show_alert: true })
      }
      pendingLiveChat.set(Number(ctx.from?.id || ctx.callbackQuery?.from?.id || 0), { side: 'user', createdAt: Date.now() })
      await ctx.answerCallbackQuery().catch(() => {})
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('message')} LIVE CHAT</h2>
<blockquote>Kirimkan pesan yang ingin kamu sampaikan kepada Owner melalui chat ini. Pesan pertamamu akan otomatis diteruskan.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Membuka Live Chat...'
      })
    }

    if (data.startsWith('ui:livechat_reply:')) {
      const targetUserId = Number(data.slice('ui:livechat_reply:'.length))
      if (Number(ctx.from?.id || ctx.callbackQuery?.from?.id || 0) !== ROOT_OWNER_ID) {
        return ctx.answerCallbackQuery({ text: 'Hanya Owner yang dapat membalas Live Chat.', show_alert: true })
      }
      pendingLiveChat.set(Number(ctx.from?.id || ctx.callbackQuery?.from?.id || 0), { side: 'owner', targetUserId, createdAt: Date.now() })
      await ctx.answerCallbackQuery().catch(() => {})
      return ui.live(safeChatId(), `<h2>${premiumEmoji('message')} BALAS LIVE CHAT</h2><blockquote>Kirim satu pesan balasan untuk user ID <code>${targetUserId}</code>.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Menyiapkan balasan...'
      })
    }

    if (data.startsWith('ui:livechat_user_reply:')) {
      const targetUserId = Number(data.slice('ui:livechat_user_reply:'.length))
      if (Number(ctx.from?.id || ctx.callbackQuery?.from?.id || 0) !== targetUserId) {
        return ctx.answerCallbackQuery({ text: 'Tombol ini bukan untuk akunmu.', show_alert: true })
      }
      pendingLiveChat.set(targetUserId, { side: 'user', createdAt: Date.now() })
      await ctx.answerCallbackQuery().catch(() => {})
      return ui.live(safeChatId(), `<h2>${premiumEmoji('message')} LIVE CHAT</h2><blockquote>Kirim satu pesan balasan untuk Owner melalui chat ini.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Menyiapkan Live Chat...'
      })
    }


    if (data === 'ui:status') return sendStatus(ctx)

    // ── Owner Panel (pola Celine Veyra) ──
    if (data === 'ui:owner_panel') {
      if (!ownerOnly(ctx, access)) return
      const onlineCount = manager.list().length
      const savedCount = (await getUserbots().catch(() => [])).length
      const accessCount = (access.list({ includeExpired: false }) || []).length
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('admin')} OWNER PANEL</h2>
<blockquote>${premiumEmoji('sparkle')} Pusat kontrol owner — broadcast, chat user, kelola userbot, role & database.</blockquote>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Userbot Online</th><td><b>${onlineCount}</b></td></tr>
<tr><th>${premiumEmoji('status')} Session Tersimpan</th><td><b>${savedCount}</b></td></tr>
<tr><th>${premiumEmoji('star')} Akses Aktif</th><td><b>${accessCount}</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Pilih aksi di bawah. Beberapa fitur memakai alur chat interaktif (ketik pesan setelah menekan tombol).</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: {
          inline_keyboard: [
            [
              ui.button('Broadcast User', { callbackData: 'ui:owner_broadcast', style: 'success', emoji: 'rocket' }),
              ui.button('Chat User', { callbackData: 'ui:livechat_start', style: 'primary', emoji: 'message' })
            ],
            [
              ui.button('List Userbot', { callbackData: 'ubot:list', style: 'primary', emoji: 'group' }),
              ui.button('Access List', { callbackData: 'ui:accesslist', style: 'primary', emoji: 'user' })
            ],
            [
              ui.button('Data Akses Trial', { callbackData: 'ui:trials', style: 'primary', emoji: 'time' })
            ],
            [
              ui.button('ROLE USERBOT', { callbackData: 'ui:roles', style: 'primary', emoji: 'admin' }),
              ui.button('Database', { callbackData: 'ui:dbstatus', style: 'primary', emoji: 'chart' })
            ],
            [
              ui.button('List Join', { callbackData: 'ui:fj_list', style: 'primary', emoji: 'list' }),
              ui.button('Add Channel', { callbackData: 'ui:fj_addch', style: 'success', emoji: 'channel' })
            ],
            [
              ui.button('Add Group', { callbackData: 'ui:fj_addgroup', style: 'success', emoji: 'group' }),
              ui.button('Del Join', { callbackData: 'ui:fj_del', style: 'danger', emoji: 'cancel' })
            ],
            [
              ui.button('Force Stop All', { callbackData: 'ui:owner_force_stop', style: 'danger', emoji: 'cancel' }),
              ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })
            ]
          ]
        },
        thinkingText: 'Membuka owner panel...'
      })
    }

    if (data === 'ui:fj_list') {
      if (!ownerOnly(ctx, access)) return
      const d = listForceJoin()
      const ch = (d.channels || []).map((x, i) => `${i + 1}. ${x.username ? '@' + x.username : x.id}`).join('<br>') || '(kosong)'
      const gr = (d.groups || []).map((x, i) => `${i + 1}. ${x.username ? '@' + x.username : x.id}`).join('<br>') || '(kosong)'
      await ctx.answerCallbackQuery().catch(() => {})
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('list')} FORCE JOIN LIST</h2>
<table bordered striped>
<tr><th>${premiumEmoji('channel')} Channels</th><td>${ch}</td></tr>
<tr><th>${premiumEmoji('group')} Groups</th><td>${gr}</td></tr>
</table>
<blockquote>${premiumEmoji('info')} Tambah dengan command: <pre>/addch @channel</pre> atau <pre>/addgroup @group</pre> — hapus: <pre>/deljoin @user</pre></blockquote>`, {
        chatType: 'private',
        replyMarkup: { inline_keyboard: [[
          ui.button('Owner Panel', { callbackData: 'ui:owner_panel', style: 'primary', emoji: 'admin' }),
          ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })
        ]] }
      })
    }

    if (data === 'ui:fj_addch' || data === 'ui:fj_addgroup' || data === 'ui:fj_del') {
      if (!ownerOnly(ctx, access)) return
      await ctx.answerCallbackQuery().catch(() => {})
      const mode = data === 'ui:fj_addch' ? 'addch' : data === 'ui:fj_addgroup' ? 'addgroup' : 'deljoin'
      const title = mode === 'addch' ? 'ADD CHANNEL' : mode === 'addgroup' ? 'ADD GROUP' : 'DELETE JOIN'
      const cmd = mode === 'addch' ? '/addch' : mode === 'addgroup' ? '/addgroup' : '/deljoin'
      const example = mode === 'addch'
        ? '/addch @abtcylnn'
        : mode === 'addgroup'
          ? '/addgroup @mygroup'
          : '/deljoin @abtcylnn'
      const tip = mode === 'deljoin'
        ? 'Salin command di bawah, ganti username, lalu kirim di chat bot ini.'
        : 'Salin command di bawah, ganti username/link channel atau group, lalu kirim di chat bot ini. Bot harus jadi admin di channel/group tersebut.'
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('admin')} FORCE JOIN • ${title}</h2>
<blockquote>${premiumEmoji('sparkle')} ${tip}</blockquote>
<hr>
<h3>${premiumEmoji('code')} CARA PAKAI</h3>
<pre>${cmd} @username</pre>
<pre>${cmd} https://t.me/username</pre>
<pre>${example}</pre>
<blockquote>${premiumEmoji('list')} Lihat daftar: salin &amp; kirim <pre>/listjoin</pre></blockquote>
<blockquote>${premiumEmoji('info')} Pastikan bot sudah jadi <b>admin</b> di channel/group sebelum di-set force join.</blockquote>`, {
        chatType: 'private',
        replyMarkup: { inline_keyboard: [
          [
            ui.button('List Join', { callbackData: 'ui:fj_list', style: 'primary', emoji: 'list' }),
            ui.button('Owner Panel', { callbackData: 'ui:owner_panel', style: 'primary', emoji: 'admin' })
          ],
          [ ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' }) ]
        ] }
      })
    }


    if (data === 'ui:owner_broadcast') {
      if (!ownerOnly(ctx, access)) return
      const st = subscriberStats()
      const mongoState = mongoBackend.isEnabled?.()
        ? (mongoBackend.isReady?.() ? 'TERHUBUNG' : 'OFFLINE (data lokal aman)')
        : 'OFF (set MONGODB_URI)'
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('rocket')} BROADCAST KE PENGGUNA</h2>
<blockquote>${premiumEmoji('info')} Kirim pesan ke semua user yang pernah /start bot ini. Daftar tersimpan di JSON + MongoDB, jadi setelah ganti server user <b>tidak perlu /start ulang</b>.</blockquote>
<table bordered striped>
<tr><th>${premiumEmoji('code')} Cara 1</th><td>Reply pesan lalu ketik <code>/broadcast</code></td></tr>
<tr><th>${premiumEmoji('code')} Cara 2</th><td><code>/broadcast teks pengumuman</code></td></tr>
<tr><th>${premiumEmoji('code')} Batalkan</th><td><code>/bcstop</code></td></tr>
<tr><th>${premiumEmoji('group')} Subscriber</th><td><b>${st.total}</b> (aktif ${st.active} • diblokir ${st.blocked})</td></tr>
<tr><th>${premiumEmoji('database')} Backup Mongo</th><td><b>${mongoState}</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Broadcast berjalan di latar belakang, bot tetap responsif. User yang memblokir bot otomatis dilewati.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: {
          inline_keyboard: [[
            ui.button('Owner Panel', { callbackData: 'ui:owner_panel', style: 'primary', emoji: 'admin' }),
            ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })
          ]]
        },
        thinkingText: 'Menyiapkan broadcast...'
      })
    }

    if (data === 'ui:owner_force_stop') {
      if (!ownerOnly(ctx, access)) return
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('warning')} FORCE STOP SEMUA USERBOT</h2>
<blockquote>${premiumEmoji('info')} Aksi ini akan memutus semua session userbot yang sedang online. Data session tetap tersimpan (bisa reconnect).</blockquote>
<blockquote>${premiumEmoji('cancel')} Gunakan hanya jika diperlukan (maintenance / overload).</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: {
          inline_keyboard: [
            [ui.button('YA, FORCE STOP SEMUA', { callbackData: 'ui:owner_force_stop_confirm', style: 'danger', emoji: 'cancel' })],
            [
              ui.button('Batal', { callbackData: 'ui:owner_panel', style: 'primary', emoji: 'back' }),
              ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })
            ]
          ]
        },
        thinkingText: 'Konfirmasi force stop...'
      })
    }

    if (data === 'ui:owner_force_stop_confirm') {
      if (!ownerOnly(ctx, access)) return
      try {
        const list = manager.list() || []
        let stopped = 0
        for (const item of list) {
          const uid = Number(item?.userId || item?.id || 0)
          if (!uid) continue
          try {
            if (typeof manager.stop === 'function') await manager.stop(uid)
            else if (typeof manager.disconnect === 'function') await manager.disconnect(uid)
            stopped++
          } catch (e) {
            console.error('[force_stop]', uid, e?.message || e)
          }
        }
        return ui.live(safeChatId(), `
<h2>${premiumEmoji('check')} FORCE STOP SELESAI</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Dihentikan</th><td><b>${stopped}</b> userbot</td></tr>
</table>
<blockquote>${premiumEmoji('info')} Session tetap tersimpan. User bisa reconnect dari menu Userbot Saya.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: {
            inline_keyboard: [[
              ui.button('Owner Panel', { callbackData: 'ui:owner_panel', style: 'primary', emoji: 'admin' }),
              ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })
            ]]
          },
          thinkingText: 'Menghentikan userbot...'
        })
      } catch (e) {
        return ui.live(safeChatId(), `
<h2>${premiumEmoji('cancel')} GAGAL FORCE STOP</h2>
<blockquote>${premiumEmoji('info')} ${ui.esc(e.message || 'unknown')}</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: { inline_keyboard: [[ui.button('Owner Panel', { callbackData: 'ui:owner_panel', style: 'primary', emoji: 'admin' })]] },
          thinkingText: 'Gagal force stop...'
        })
      }
    }

    if (data === 'ui:roles') {
      if (!ownerOnly(ctx, access)) return
      return ui.live(safeChatId(), roleMenuHtml(), {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: roleMenuKeyboard(ui),
        thinkingText: 'Membuka role userbot...'
      })
    }
    if (data === 'ui:trials') {
      if (!ownerOnly(ctx, access)) return
      return ui.live(safeChatId(), trialOwnerHtml(access, ui.esc), {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: { inline_keyboard: [[ui.button('ACCESS LIST', { callbackData: 'ui:accesslist', style: 'primary', emoji: 'group' }), ui.button('HOME', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })]] },
        thinkingText: 'Membaca data trial...'
      })
    }
    if (data === 'ui:accesslist') {
      if (!ownerOnly(ctx, access)) return
      const rows = access.list({ includeExpired: false })
      const body = rows.slice(0, 50).map((row, i) => {
        const exp = row.permanent
          ? 'PERMANEN'
          : new Date(row.expiresAt).toLocaleString('id-ID', { timeZone: config.timezone })
        const who = row.username ? `@${ui.esc(row.username)}` : ui.esc(row.displayName || row.userId)
        return `<tr><th>${premiumEmoji(i % 2 ? 'star' : 'user')} ${i + 1}</th><td><b>${who}</b><br><code>${row.userId}</code> • <b>${displayRoleTitle(row)}</b> • ${ui.esc(exp)}</td></tr>`
      }).join('') || `<tr><th>${premiumEmoji('info')} Data</th><td>Kosong.</td></tr>`

      return ui.live(safeChatId(), `
<h2>${premiumEmoji('group')} ACCESS LIST USERBOT</h2>
<table bordered striped>${body}</table>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: {
          inline_keyboard: [[
            ui.button('DATA TRIAL', { callbackData: 'ui:trials', style: 'primary', emoji: 'time' }),
            ui.button('ROLE USERBOT', { callbackData: 'ui:roles', style: 'primary', emoji: 'admin' })
          ], [
            ui.button('HOME', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })
          ]]
        },
        thinkingText: 'Membaca daftar akses...'
      })
    }
    if (data === 'ui:dbstatus') {
      if (!ownerOnly(ctx, access)) return
      const status = getDatabaseStatus()
      const sizeKb = (Number(status.sizeBytes || 0) / 1024).toFixed(2)
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('status')} JSON STORAGE STATUS</h2>
<table bordered striped>
<tr><th>${premiumEmoji('status')} Mode</th><td><b>JSON LOCAL • ONLINE</b></td></tr>
<tr><th>${premiumEmoji('user')} Saved Userbot</th><td><b>${status.userbots || 0}</b></td></tr>
<tr><th>${premiumEmoji('chart')} Size</th><td><b>${sizeKb} KB</b></td></tr>
<tr><th>${premiumEmoji('info')} File</th><td><code>${ui.esc(status.localFile || './data/userbot-db.json')}</code></td></tr>
<tr><th>${premiumEmoji('check')} Auto Reconnect</th><td><b>AKTIF</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} File ditulis secara atomic dan memiliki backup <code>.bak</code>. Tidak ada koneksi database eksternal.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        thinkingText: 'Mengecek penyimpanan JSON...'
      })
    }

    if (data === 'ubot:create') return beginConnect(ctx)
    if (data === 'ubot:status') return sendMyUserbot(ctx)
    if (data === 'ubot:cancel') {
      await cancelFlow(ctx.from?.id)
      return sendHome(ctx)
    }
    if (data === 'ubot:restart') {
      const userId = Number(ctx.from?.id || 0)
      if (!access?.hasAccess(userId)) {
        return ui.live(safeChatId(), `
<h2>${premiumEmoji('cancel')} AKSES EXPIRED / BELUM AKTIF</h2>
<blockquote>${premiumEmoji('info')} Minta owner mengaktifkan title Anda lagi.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          thinkingText: 'Memeriksa akses...'
        })
      }
      try {
        const runtime = await manager.restartOne(userId)
        return ui.live(safeChatId(), `
<h2>${premiumEmoji('check')} USERBOT ONLINE</h2>
<blockquote>${premiumEmoji('sparkle')} ${ui.esc(runtime.self?.displayName || runtime.self?.username || userId)} berhasil diaktifkan ulang.</blockquote>`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          replyMarkup: homeKeyboard(ui, { online: true, saved: true, owner: ownerOnly(ctx, access) }),
          thinkingText: 'Restart userbot Anda...'
        })
      } catch (error) {
        return ui.live(safeChatId(), `
<h2>${premiumEmoji('cancel')} GAGAL RESTART</h2>
<blockquote>${premiumEmoji('info')} ${ui.esc(authErrorCode(error))}</blockquote>
${/DUPLICATED/i.test(String(authErrorCode(error))) ? `<blockquote>${premiumEmoji('warning')} Session sedang dipakai koneksi lain (panel/server lain atau restart tumpang tindih). Session <b>tidak dihapus</b>. Pastikan script hanya hidup di satu panel, tunggu 1-2 menit, lalu coba Restart lagi — atau biarkan bot menyambung ulang otomatis.</blockquote>` : ''}`, {
          chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
          thinkingText: 'Mencoba session tersimpan...'
        })
      }
    }
    if (data === 'ubot:delete') {
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('cancel')} HAPUS USERBOT?</h2>
<blockquote>${premiumEmoji('info')} Runtime dan session userbot Anda akan dihapus dari sistem. Akun Telegram Anda sendiri tidak ikut terhapus.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: { inline_keyboard: [[
          ui.button('Ya, Hapus', { callbackData: 'ubot:delete:confirm', style: 'danger', emoji: 'cancel' }),
          ui.button('Batalkan', { callbackData: 'ui:home', style: 'primary', emoji: 'shop' })
        ]] },
        thinkingText: 'Membuka konfirmasi...'
      })
    }
    if (data === 'ubot:delete:confirm') {
      const userId = Number(ctx.from?.id || 0)
      await manager.removeOne(userId)
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('check')} USERBOT DIHAPUS</h2>
<blockquote>${premiumEmoji('info')} Session userbot ID <code>${userId}</code> sudah dihapus dari runtime dan database.</blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: homeKeyboard(ui, { online: false, saved: false, owner: ownerOnly(ctx, access) }),
        thinkingText: 'Menghapus session...'
      })
    }
    if (data === 'ubot:list') {
      if (!ownerOnly(ctx, access)) return
      const rows = await getUserbots()
      const onlineIds = new Set(manager.list().map((x) => Number(x.userId)))
      const body = rows.slice(0, 30).map((row, index) => {
        const id = Number(row?.user_id || 0)
        const role = access?.get(id)
        return `<tr><th>${index + 1}. ${id}</th><td><b>${onlineIds.has(id) ? 'ONLINE' : 'OFFLINE'}</b> • ${accessTitleOf(role)}</td></tr>`
      }).join('') || `<tr><th>${premiumEmoji('info')} Data</th><td>Belum ada userbot.</td></tr>`
      return ui.live(safeChatId(), `
<h2>${premiumEmoji('group')} LIST USERBOT</h2>
<table bordered striped>
${body}
</table>
<blockquote>${premiumEmoji('chart')} Total tersimpan: <b>${rows.length}</b> • online: <b>${manager.count()}</b></blockquote>`, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: { inline_keyboard: [[ui.button('Home', { callbackData: 'ui:home', style: 'success', emoji: 'shop' })]] },
        thinkingText: 'Membaca daftar userbot...'
      })
    }

    if (data === 'fj:check') {
      const userId = Number(ctx.from?.id || 0)
      const { ok, missing } = await checkUserJoined(ui, userId)
      if (ok) {
        await ctx.answerCallbackQuery({ text: '✅ Verified! Akses dibuka.', show_alert: true }).catch(() => {})
        return sendHelp(ctx, 0)
      }
      await ctx.answerCallbackQuery({ text: 'Belum join semua. Cek lagi.', show_alert: true }).catch(() => {})
      const thumb = String(process.env.FORCE_JOIN_THUMB || process.env.HELP_PHOTO_1 || '').trim()
      const chatId = safeChatId() || userId
      return ui.live(chatId, forceJoinHtml(missing, thumb), {
        chatType: 'private',
        replyMarkup: forceJoinKeyboard(ui, missing)
      })
    }

    if (data.startsWith('ui:help:')) {
      const page = Number(data.split(':')[2] || 0)
      return sendHelp(ctx, page)
    }

    if (data.startsWith('ui:cat:')) {
      // ui:cat:<catIndex>:<page> — support guest/inline (tanpa ctx.chat)
      const parts = data.split(':')
      const catIndex = Number(parts[2] || 0)
      const page = Number(parts[3] || 0)
      const cats = groupModulesByCategory(registry)
      const cat = cats[catIndex]
      if (!cat) {
        return sendHelp(ctx, 0)
      }
      const currentUserId = Number(ctx.from?.id || ctx.callbackQuery?.from?.id || 0)
      const prefixes = await getPrefix(currentUserId).catch(() => [config.defaultPrefix])
      const prefix = userPrefix(prefixes)
      const runtime = currentUserId ? manager.get(currentUserId) : null
      const ubotUsername = String(runtime?.self?.username || ctx.from?.username || '').replace(/^@/, '')
      const viewer = helpViewer(access, currentUserId, {
        userbotUsername: ubotUsername,
        viewerUsername: ubotUsername,
        viewerId: currentUserId
      })
      const dataPage = categoryModulesPage(registry, cat.name, page, prefix, viewer)
      const markup = categoryModulesKeyboard(ui, registry, cat.name, dataPage.page)
      const htmlOut = typeof stripRichMediaTags === 'function' ? stripRichMediaTags(dataPage.html, { keepAudio: true }) : dataPage.html
      const catChatId = safeChatId()
      const inlineId = String(ctx.callbackQuery?.inline_message_id || '')
      await ctx.answerCallbackQuery().catch(() => {})

      const launchCatRgb = (result, chatId, inlineMsgId = '') => {
        if (!config.rgbButtons || !result) return
        const msgId = Number(result?.message_id || result?.messageId || 0)
        if (!msgId && !inlineMsgId) return
        if (chatId) stopAllRgbForChat(chatId)
        startRgbCycle({
          ui,
          chatId: chatId || 0,
          messageId: msgId,
          inlineMessageId: inlineMsgId || '',
          ownerId: currentUserId,
          html: htmlOut,
          buildMarkup: (style, frame) => categoryModulesKeyboard(ui, registry, cat.name, dataPage.page, style, frame),
          styles: config.rgbStyles?.length ? config.rgbStyles : ['primary', 'success', 'danger'],
          delayMs: config.rgbDelayMs || 3500,
          groupDelayMs: config.rgbGroupDelayMs || 3500,
          waveSteps: config.rgbWaveSteps,
          waveStepMs: config.rgbWaveStepMs,
          maxCycles: config.rgbMaxCycles ?? 40
        })
      }

      if (inlineId) {
        try {
          const res = await ui.editRich({
            inlineMessageId: inlineId,
            html: htmlOut,
            replyMarkup: markup,
            retries: 2
          })
          launchCatRgb(res || { message_id: 0 }, 0, inlineId)
          return res
        } catch (e) {
          console.warn('[ui:cat inline]', e?.message || e)
        }
      }
      if (!catChatId) {
        // Guest group: kirim private ke user jika bisa
        if (currentUserId) {
          const res = await ui.live(currentUserId, dataPage.html, {
            chatType: 'private',
            replyMarkup: markup,
            thinkingText: `Membuka kategori ${cat.name}...`
          })
          launchCatRgb(res, currentUserId)
          return res
        }
        await ctx.answerCallbackQuery({ text: 'Buka ulang help / ketik help di private bot.', show_alert: true }).catch(() => {})
        return
      }
      stopAllRgbForChat(catChatId)
      const res = await ui.live(catChatId, dataPage.html, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: markup,
        thinkingText: `Membuka kategori ${cat.name}...`
      })
      launchCatRgb(res, catChatId)
      return res
    }

    if (data.startsWith('ui:module:')) {
      const parts = data.split(':')
      const index = Number(parts[2])
      const backCatIdx = Number(parts[3])
      const backModPage = Number(parts[4] || 0)
      const modules = registry.modules()
      const moduleMeta = modules[index]
      if (!moduleMeta) {
        await ctx.answerCallbackQuery({ text: 'Module tidak ditemukan. Buka Help lagi.', show_alert: true }).catch(() => {})
        return sendHelp(ctx, 0)
      }
      // Jika callback lama tanpa catIdx, cari kategori dari meta
      let resolvedCat = Number.isFinite(backCatIdx) && backCatIdx >= 0 ? backCatIdx : -1
      if (resolvedCat < 0) {
        const cats = groupModulesByCategory(registry)
        resolvedCat = Math.max(0, cats.findIndex((c) => c.name === (moduleMeta.category || c.name)))
      }
      const currentUserId = Number(ctx.from?.id || ctx.callbackQuery?.from?.id || 0)
      const prefixes = await getPrefix(currentUserId).catch(() => [config.defaultPrefix])
      const prefix = userPrefix(prefixes)
      const viewer = {
        viewerId: currentUserId,
        viewerUsername: String(ctx.from?.username || '').replace(/^@/, '')
      }
      const htmlOut = moduleDetailHtml(registry, moduleMeta, prefix, viewer)
      const safeHtml = typeof stripRichMediaTags === 'function' ? stripRichMediaTags(htmlOut, { keepAudio: true }) : htmlOut
      const markup = moduleDetailKeyboard(ui, { catIdx: resolvedCat, modPage: Math.max(0, backModPage || 0) })
      const modChatId = safeChatId()
      const inlineId = String(ctx.callbackQuery?.inline_message_id || '')
      await ctx.answerCallbackQuery().catch(() => {})

      const launchModRgb = (result, chatId, inlineMsgId = '') => {
        if (!config.rgbButtons || !result) return
        const msgId = Number(result?.message_id || result?.messageId || 0)
        if (!msgId && !inlineMsgId) return
        if (chatId) stopAllRgbForChat(chatId)
        startRgbCycle({
          ui,
          chatId: chatId || 0,
          messageId: msgId,
          inlineMessageId: inlineMsgId || '',
          ownerId: currentUserId,
          html: safeHtml,
          buildMarkup: (style, frame) => moduleDetailKeyboard(ui, {
            catIdx: resolvedCat,
            modPage: Math.max(0, backModPage || 0),
            forceStyle: style,
            frame
          }),
          styles: config.rgbStyles?.length ? config.rgbStyles : ['primary', 'success', 'danger'],
          delayMs: config.rgbDelayMs || 3500,
          groupDelayMs: config.rgbGroupDelayMs || 3500,
          waveSteps: config.rgbWaveSteps,
          waveStepMs: config.rgbWaveStepMs,
          maxCycles: Math.min(config.rgbMaxCycles ?? 40, 20)
        })
      }

      if (inlineId) {
        try {
          const res = await ui.editRich({
            inlineMessageId: inlineId,
            html: safeHtml,
            replyMarkup: markup,
            retries: 2
          })
          launchModRgb(res || { message_id: 0 }, 0, inlineId)
          return res
        } catch (e) {
          console.warn('[ui:module inline]', e?.message || e)
        }
      }
      if (!modChatId) {
        if (currentUserId) {
          const res = await ui.live(currentUserId, htmlOut, {
            chatType: 'private',
            replyMarkup: markup,
            thinkingText: `Membuka ${moduleMeta.title}...`
          })
          launchModRgb(res, currentUserId)
          return res
        }
        return
      }
      stopAllRgbForChat(modChatId)
      const res = await ui.live(modChatId, htmlOut, {
        chatType: ctx.chat?.type || ctx.callbackQuery?.message?.chat?.type || 'private',
        replyMarkup: markup,
        thinkingText: `Membuka ${moduleMeta.title}...`
      })
      launchModRgb(res, modChatId)
      return res
    }
  } catch (cbErr) {
    console.error('[BOT ERROR] callback_query:', cbErr?.message || cbErr)
    try {
      await ctx.answerCallbackQuery({
        text: 'Tombol error. Coba lagi atau buka ulang menu.',
        show_alert: true
      }).catch(() => {})
    } catch (_) {}
  }
  })

  bot.richUI = ui
  bot.notifyModuleSubscribers = notifyModuleSubscribers
  bot.sendOwnerArchive = sendOwnerArchive
  bot.scheduleOwnerArchive = scheduleOwnerArchive
  bot.startedUserIds = startedUserIds

  const accessSweep = setInterval(async () => {
    // Peringatan trial sisa <= 24 jam (sekali per user)
    for (const w of access?.trialWarnings?.() || []) {
      await ui.live(w.userId, `
<h2>${premiumEmoji('warning')} AKSES TRIAL TINGGAL ${ui.esc(fmtRemain(w.remainingMs).toUpperCase())}</h2>
<table bordered striped>
<tr><th>${premiumEmoji('star')} Role</th><td><b>${TRIAL_TITLE}</b></td></tr>
<tr><th>${premiumEmoji('time')} Berakhir</th><td><b>${ui.esc(new Date(w.expiresAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }))}</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Sisa waktu kurang dari 24 jam. Setelah habis, userbot dihentikan otomatis dan trial tidak bisa di-claim lagi. Beli akses permanen sekarang agar userbot tetap aktif.</blockquote>`, {
        chatType: 'private',
        replyMarkup: { inline_keyboard: [[ui.button('Beli Akses Ubot', { callbackData: 'ui:beli_akses', style: 'success', emoji: 'shop' })]] },
        thinkingText: 'Peringatan trial...'
      }).catch(() => {})
    }

    const expired = access?.pruneExpired?.() || []
    for (const row of expired) {
      const id = Number(row.userId || 0)
      if (!id) continue
      await manager.removeOne(id).catch(() => {})
      const trial = Boolean(row.isTrial)
      await ui.live(id, `
<h2>${premiumEmoji('time')} ${trial ? 'AKSES TRIAL HABIS' : 'MASA AKTIF USERBOT HABIS'}</h2>
<table bordered striped>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${id}</code></td></tr>
<tr><th>${premiumEmoji('star')} Role</th><td><b>${trial ? TRIAL_TITLE : roleTitle(row.role)}</b></td></tr>
<tr><th>${premiumEmoji('status')} Status</th><td><b>EXPIRED</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Userbot dihentikan otomatis. ${trial ? 'Trial hanya bisa di-claim 1x seumur hidup — beli akses permanen untuk memakai userbot lagi.' : 'Hubungi owner untuk memperpanjang.'}</blockquote>`, {
        chatType: 'private',
        replyMarkup: trial ? { inline_keyboard: [[ui.button('Beli Akses Ubot', { callbackData: 'ui:beli_akses', style: 'success', emoji: 'shop' })]] } : undefined,
        thinkingText: 'Masa aktif berakhir...'
      }).catch(() => {})
    }
  }, 60_000)
  accessSweep.unref?.()

  return bot
}