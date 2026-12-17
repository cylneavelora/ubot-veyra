/**
 * Meymell Userbot - RESETALL (akses saja, tidak menyentuh modules/source).
 * Dibuat untuk PyroUbot MTcute; satu file, tidak perlu helper tambahan.
 * Hanya outgoing Telegram ID 12233551, di chat mana saja.
 * .resetall => preview + kode konfirmasi (3 menit)
 * .resetall HAPUS <kode> => cabut akses user lain + semua WA sender + Firebase backup
 * .delmodule namafile.js => pratinjau + kode konfirmasi
 * .delmodule HAPUS namafile.js <kode> => karantina file modul terkait
 * PERHATIAN: tindakan permanen. Akun Telegram lain yang sudah login di perangkat
 * mereka sendiri tidak otomatis di-logout dari Telegram Devices.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, createHash } from 'node:crypto'
import { getFirebaseSyncStatus, stopFirebaseSync } from '../core/firebase-sync.js'

export const meta = {
  title: 'Reset Akses dan Hapus Modul (Owner)',
  description: 'Dua command khusus owner: resetall untuk akses dan delmodule untuk file fitur.',
  usage: '{prefix}resetall | {prefix}delmodule namafile.js',
  category: 'Owner',
  emoji: 'warning',
  aliases: []
}

const OWNER_ID = 12233551
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url))
const MODULE_ARCHIVE_DIR = path.join(path.resolve(MODULE_DIR, '..', '..'), 'backups', 'deleted-celine-modules')
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const DATA = path.join(ROOT, 'data')
const ROLES = path.join(DATA, 'access-roles.json')
const USERS = path.join(DATA, 'userbot-db.json')
const SUBS = path.join(DATA, 'control-subscribers.json')
const WA = path.join(DATA, 'wa-sender')
const WA_DEVICES = path.join(WA, 'devices.json')
const WA_ACCESS = path.join(WA, 'access.json')
const WA_SESSIONS = path.join(WA, 'sessions')
const TOKEN_TTL_MS = 180_000
const pending = new Map()
const pendingDelete = new Map()
let busy = false
let deleteBusy = false

function obj(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}
function keepOwner(map) {
  const data = obj(map)
  const key = String(OWNER_ID)
  return Object.hasOwn(data, key) ? { [key]: data[key] } : {}
}
function readJson(file, fallback = {}) {
  if (!fs.existsSync(file)) return fallback
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.reset.tmp`
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 })
    fs.renameSync(tmp, file)
    fs.chmodSync(file, 0o600)
  } finally {
    if (fs.existsSync(tmp)) fs.rmSync(tmp, { force: true })
  }
}
function cleanRoles(data) {
  return {
    ...obj(data), version: 2, updatedAt: new Date().toISOString(),
    users: {}, knownUsers: keepOwner(data?.knownUsers)
  }
}
function cleanDb(data) {
  return {
    ...obj(data), version: 2, storage: 'json', updatedAt: new Date().toISOString(),
    ubot: (Array.isArray(data?.ubot) ? data.ubot : [])
      .filter((x) => Number(x?.user_id) === OWNER_ID),
    prefix: keepOwner(data?.prefix),
    varsX: keepOwner(data?.varsX),
    expired: keepOwner(data?.expired)
  }
}
function cleanSubscribers(data) {
  return {
    ...obj(data), updatedAt: new Date().toISOString(), users: keepOwner(data?.users)
  }
}
function cleanWaDevices(data) {
  return { ...obj(data), version: 1, updatedAt: new Date().toISOString(), devices: {} }
}
function cleanWaAccess(data) {
  return { ...obj(data), version: 1, updatedAt: new Date().toISOString(), owners: {}, groups: {} }
}

function preview() {
  const roles = readJson(ROLES)
  const users = readJson(USERS)
  const subscribers = readJson(SUBS)
  const devices = readJson(WA_DEVICES)
  const access = readJson(WA_ACCESS)
  let senderFolders = 0
  try {
    senderFolders = fs.readdirSync(WA_SESSIONS, { withFileTypes: true }).filter(x => x.isDirectory()).length
  } catch {}
  return {
    roles: Object.keys(obj(roles.users)).filter(id => Number(id) !== OWNER_ID).length,
    known: Object.keys(obj(roles.knownUsers)).filter(id => Number(id) !== OWNER_ID).length,
    ubots: (Array.isArray(users.ubot) ? users.ubot : []).filter(x => Number(x?.user_id) !== OWNER_ID).length,
    subscribers: Object.keys(obj(subscribers.users)).filter(id => Number(id) !== OWNER_ID).length,
    devices: Object.keys(obj(devices.devices)).length,
    senderFolders,
    senderGrants: Object.keys(obj(access.owners)).length + Object.keys(obj(access.groups)).length
  }
}
function ensureOwner(ctx) {
  // The userbot dispatcher accepts outgoing Telegram messages only.
  // No dependence on chat ID or config OWNER_ID: only this logged-in account.
  return Number(ctx?.self?.id) === OWNER_ID && ctx?.msg?.out !== false
}
function chatKey(ctx) {
  return String(ctx?.msg?.chat?.id ?? '')
}

async function say(ctx, message) {
  return ctx.client.sendText(ctx.msg.chat.id, String(message), { replyTo: ctx.msg.id })
}

function cloudPreflight() {
  const state = getFirebaseSyncStatus()
  if (!state.enabled || !state.online) {
    throw new Error('Firebase offline/nonaktif. Reset dibatalkan agar data cloud lama tidak tertinggal.')
  }
  if (!/^[a-zA-Z0-9_-]{3,100}$/.test(state.collection || '')) {
    throw new Error('Nama koleksi Firebase tidak aman; reset dibatalkan.')
  }
  const mode = String(process.env.FIREBASE_RESTORE_MODE || 'missing').toLowerCase()
  if (mode === 'always') throw new Error('Set FIREBASE_RESTORE_MODE=never lebih dulu; mode always dapat memulihkan akses lama.')
  return state
}
async function cloudClient(status) {
  const [{ getApps }, { getFirestore }] = await Promise.all([
    import('firebase-admin/app'), import('firebase-admin/firestore')
  ])
  const app = getApps()[0]
  if (!app) throw new Error('Firebase Admin belum terinisialisasi')
  const db = getFirestore(app)
  if (typeof db.recursiveDelete !== 'function') {
    throw new Error('Firestore recursiveDelete tidak didukung oleh SDK yang terpasang')
  }
  const col = db.collection(status.collection)
  await col.doc('state').get() // cek akses Firebase sebelum local reset
  return { db, col }
}
function clearSenderTimers() {
  const rt = globalThis[Symbol.for('celine.wa.sender.runtime.v1')]
  if (!rt || typeof rt !== 'object') return null
  if (rt.reconnectTimers instanceof Map) {
    for (const timer of rt.reconnectTimers.values()) clearTimeout(timer)
    rt.reconnectTimers.clear()
  }
  rt.reconnectAttempts?.clear?.()
  rt.bootstrapped = false
  return rt
}
async function stopSenders() {
  const rt = clearSenderTimers()
  if (!rt) return { closed: 0 }
  // Tunggu pairing yang sedang berjalan sebentar agar tidak membuat ulang session saat dibersihkan.
  if (rt.starts instanceof Map && rt.starts.size) {
    const startWait = await Promise.race([
      Promise.allSettled([...rt.starts.values()]).then(() => 'settled'),
      new Promise(resolve => setTimeout(() => resolve('timeout'), 5000))
    ])
    if (startWait === 'timeout') {
      throw new Error('Proses pairing WA masih berjalan. Tunggu atau restart lalu coba ulang.')
    }
  }
  let closed = 0
  if (rt.sockets instanceof Map) {
    for (const [, row] of rt.sockets) {
      try { row?.sock?.ev?.removeAllListeners?.() } catch {}
      // close socket tanpa memaksa logout Telegram / mengubah modul.
      try { row?.sock?.ws?.close?.() } catch {}
      try { row?.sock?.end?.(new Error('ACCESS_RESET')) } catch {}
      closed++
    }
    rt.sockets.clear()
  }
  clearSenderTimers()
  rt.starts?.clear?.()
  rt.roundRobinCursor?.clear?.()
  rt.targetLocks?.clear?.()
  return { closed }
}
function scrubExistingBackups(cleanedDb, cleanedRoles, cleanedSubs, cleanedWaDevices, cleanedWaAccess) {
  const known = [
    [USERS, cleanedDb], [ROLES, cleanedRoles], [SUBS, cleanedSubs],
    [WA_DEVICES, cleanedWaDevices], [WA_ACCESS, cleanedWaAccess]
  ]
  for (const [file, cleaned] of known) {
    writeJson(file, cleaned)
    if (fs.existsSync(`${file}.bak`)) writeJson(`${file}.bak`, cleaned)
  }
  // Backup manual database utama dan file migrasi berpotensi menyimpan string session lama.
  for (const entry of fs.readdirSync(DATA, { withFileTypes: true })) {
    if (!entry.isFile()) continue
    if (/^userbot-db-backup-[\w.-]+\.json$/.test(entry.name)) {
      writeJson(path.join(DATA, entry.name), cleanedDb)
    }
    if (['local-db.json', 'local-db.json.bak'].includes(entry.name)) {
      writeJson(path.join(DATA, entry.name), cleanedDb)
    }
  }
}
async function resetNow(ctx, status, cloud) {
  const manager = ctx.manager
  if (!manager || typeof manager.removeOne !== 'function') {
    throw new Error('Manager userbot tidak tersedia: tidak aman melakukan reset')
  }
  // Keep this account connected so it can report the result.
  manager.stopAutoReconnect?.()

  // Hentikan semua akun selain ID utama, termasuk login yang sedang berlangsung.
  const ids = new Set()
  for (const row of (await manager.savedRows())) ids.add(Number(row?.user_id || 0))
  for (const id of manager.clients?.keys?.() || []) ids.add(Number(id))
  for (const id of manager.loginClients?.keys?.() || []) ids.add(Number(id))
  ids.delete(OWNER_ID)
  ids.delete(0)
  let removed = 0
  const failures = []
  for (const id of ids) {
    try {
      await manager.removeOne(id)
      removed++
    } catch (error) { failures.push(`${id}: ${String(error?.message || error).slice(0,80)}`) }
  }
  if (failures.length) throw new Error('Sebagian sesi gagal dihentikan: ' + failures.slice(0, 3).join('; '))

  // Jangan biarkan watcher mengambil snapshot data lama saat proses pembersihan.
  await stopFirebaseSync({ flush: false })
  const sender = await stopSenders()

  const cleanedDb = cleanDb(readJson(USERS))
  const cleanedRoles = cleanRoles(readJson(ROLES))
  const cleanedSubs = cleanSubscribers(readJson(SUBS))
  const cleanedDevices = cleanWaDevices(readJson(WA_DEVICES))
  const cleanedAccess = cleanWaAccess(readJson(WA_ACCESS))

  // Tulis lokal lebih dahulu, agar gagal di Firebase tidak memulihkan sesi lewat file lama.
  scrubExistingBackups(cleanedDb, cleanedRoles, cleanedSubs, cleanedDevices, cleanedAccess)
  if (fs.existsSync(WA_SESSIONS)) fs.rmSync(WA_SESSIONS, { recursive: true, force: true })
  fs.mkdirSync(WA_SESSIONS, { recursive: true })

  // Clear seluruh backup snapshot pada KOLEKSI khusus Meymell, termasuk subkoleksi chunks.
  // Jangan hapus collection lain, Firebase Authentication, atau service-account.
  await cloud.db.recursiveDelete(cloud.col)
  const remains = await cloud.col.limit(1).get()
  if (!remains.empty) throw new Error('Firebase masih memiliki dokumen lama setelah purge')

  // Firebase sync sengaja berhenti setelah reset. Restart dari panel mengaktifkan
  // sinkronisasi ulang dengan data owner saja, tanpa snapshot akses lama.
  return { removed, closed: sender.closed, firebaseCollection: status.collection }
}

async function handleResetall(ctx) {
  if (!ensureOwner(ctx)) {
    // Non-owner gets no destructive access, even if they copy confirmation token.
    return
  }
  if (busy) return say(ctx, '⏳ Reset akses sedang berjalan. Tunggu sampai selesai.')

  const args = String(ctx.rawArgs || '').trim().split(/\s+/).filter(Boolean)
  if (args[0]?.toUpperCase() !== 'HAPUS') {
    try {
      const stats = preview()
      const firebase = cloudPreflight()
      await cloudClient(firebase)
      const token = randomBytes(4).toString('hex').toUpperCase()
      pending.set(chatKey(ctx), { token, expiresAt: Date.now() + TOKEN_TTL_MS })
      return say(ctx, [
        '⚠️ RESETALL — PRATINJAU',
        `Session userbot lain: ${stats.ubots}`,
        `Role aktif lain: ${stats.roles} | dikenal: ${stats.known}`,
        `Subscriber control bot lain: ${stats.subscribers}`,
        `Sender WA: ${stats.devices} | folder owner sender: ${stats.senderFolders}`,
        `Izin sender/group: ${stats.senderGrants}`,
        `Firebase: ${firebase.collection} (snapshot lama akan dihapus)`,
        '',
        'ID 12233551, sesi akun utamanya, file modules, config dan token bot TETAP ADA.',
        'Semua sender WA (termasuk milik owner) akan dihapus.',
        'Data yang dihapus tidak bisa dipulihkan otomatis.',
        '',
        `Untuk konfirmasi dalam 3 menit: ${ctx.prefix || '.'}resetall HAPUS ${token}`,
        'Boleh dari chat pribadi, grup, atau Pesan Tersimpan, asalkan dikirim akun ID 12233551.'
      ].join('\n'))
    } catch (error) {
      return say(ctx, `❌ Reset belum siap: ${String(error?.message || error).slice(0,350)}`)
    }
  }

  const expected = pending.get(chatKey(ctx))
  if (!expected || expected.expiresAt < Date.now() ||
      args.length !== 2 || args[1].toUpperCase() !== expected.token) {
    return say(ctx, `❌ Kode konfirmasi salah/kedaluwarsa. Jalankan ${ctx.prefix || '.'}resetall lagi.`)
  }
  pending.delete(chatKey(ctx))
  busy = true
  try {
    const status = cloudPreflight()
    const cloud = await cloudClient(status)
    await say(ctx, '⏳ Mulai reset akses. Jangan restart userbot sampai hasilnya muncul.')
    const result = await resetNow(ctx, status, cloud)
    await say(ctx, [
      '✅ RESETALL SELESAI',
      `Session userbot lain dihentikan: ${result.removed}`,
      `Koneksi sender ditutup: ${result.closed}`,
      `Snapshot Firebase ${result.firebaseCollection}: bersih`,
      'Role, izin sender, subscriber, dan database lokal sudah dibersihkan.',
      'Akun owner & semua file modul tidak dihapus.',
      '',
      '🔁 SEKARANG RESTART USERBOT DI PTERODACTYL agar Firebase membuat snapshot bersih.'
    ].join('\n'))
  } catch (error) {
    console.error('[RESETALL]', error)
    await say(ctx,
      '❌ RESETALL BELUM SELESAI: ' + String(error?.message || error).slice(0,350) +
      '\nJANGAN anggap seluruh Firebase bersih. Cek log, lalu restart dan periksa data; ulangi reset setelah masalah diselesaikan.'
    ).catch(() => {})
  } finally { busy = false }
}

// File removal safety: requires exact filename, only ordinary feature modules,
// and moves to a private archive outside modules (undo remains possible).
const PROTECTED = new Set(['resetall.js', '__init__.js'])
function requestedFilename(raw) {
  const input = String(raw ?? '').trim()
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,110}\.js$/.test(input) ||
      input.includes('..') || input.startsWith('_')) {
    throw new Error('Masukkan nama file tepat, contoh: .delmodule naruto.js (tidak menerima path/helper).')
  }
  if (PROTECTED.has(input.toLowerCase())) {
    throw new Error('File pemulihan/inti tidak boleh dihapus oleh command ini.')
  }
  return input
}
function shaFile(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}
function checkTarget(filename) {
  const full = path.join(MODULE_DIR, filename)
  // The strict filename check above blocks '/' and traversal.
  const stat = fs.lstatSync(full, { throwIfNoEntry: true })
  if (!stat || !stat.isFile() || stat.isSymbolicLink()) {
    throw new Error('Tidak ditemukan file modul biasa bernama ' + filename)
  }
  const real = fs.realpathSync(full)
  if (path.dirname(real) !== fs.realpathSync(MODULE_DIR)) {
    throw new Error('Lokasi file di luar folder modules tidak diizinkan')
  }
  return { full, bytes: stat.size, hash: shaFile(full) }
}
function directDependents(filename) {
  const candidates = [filename, filename.replace(/\.js$/i, '')]
  const refs = []
  for (const entry of fs.readdirSync(MODULE_DIR, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.js') || entry.name === filename) continue
    // Fail-closed: block deletion if any relative import refers to the module.
    const source = fs.readFileSync(path.join(MODULE_DIR, entry.name), 'utf8')
    if (candidates.some(c => source.includes(`'./${c}'`) || source.includes(`"./${c}"`) ||
       source.includes(`'../modules/${c}'`) || source.includes(`"../modules/${c}"`))) {
      refs.push(entry.name)
    }
  }
  return refs
}
async function handleDelmodule(ctx) {
  if (!ensureOwner(ctx)) return
  if (busy || deleteBusy) return say(ctx, '⏳ Ada operasi owner berjalan, coba lagi nanti.')
  const parts = String(ctx.rawArgs || '').trim().split(/\s+/).filter(Boolean)
  try {
    if (!parts.length) return say(ctx,
      '🗂️ Format: .delmodule namafile.js\nContoh: .delmodule naruto.js\n' +
      'Nama harus PERSIS sesuai file dalam PyroUbot/modules. Ada konfirmasi sebelum dipindah.')
    const confirming = parts[0].toUpperCase() === 'HAPUS'
    const filename = requestedFilename(confirming ? parts[1] : parts[0])
    if (parts.length !== (confirming ? 3 : 1)) throw new Error('Format command tidak sesuai')
    const target = checkTarget(filename)
    const dependents = directDependents(filename)
    if (dependents.length) throw new Error('DITOLAK: dipakai oleh ' + dependents.slice(0, 5).join(', ') +
       (dependents.length > 5 ? ` (+${dependents.length - 5} file)` : ''))
    if (!confirming) {
      const token = randomBytes(4).toString('hex').toUpperCase()
      const key = chatKey(ctx)
      pendingDelete.set(key, { token, filename, hash: target.hash,
        expiresAt: Date.now() + TOKEN_TTL_MS })
      return say(ctx, [
        '⚠️ HAPUS MODUL — PRATINJAU',
        `File tepat: ${filename}`,
        `Ukuran: ${target.bytes} byte`,
        `SHA256: ${target.hash.slice(0, 16)}…`,
        'Hanya file ini yang akan dipindah ke karantina, bukan semua modul.',
        'Command terkait akan hilang setelah modul dimuat ulang.',
        '',
        `Konfirmasi dalam 3 menit: ${ctx.prefix || '.'}delmodule HAPUS ${filename} ${token}`
      ].join('\n'))
    }
    const approval = pendingDelete.get(chatKey(ctx))
    if (!approval || approval.expiresAt <= Date.now() || approval.filename !== filename ||
        parts[2].toUpperCase() !== approval.token || approval.hash !== target.hash) {
      throw new Error('Kode salah, kedaluwarsa, atau file berubah. Jalankan .delmodule namafile.js ulang.')
    }
    pendingDelete.delete(chatKey(ctx))
    deleteBusy = true
    try {
      // Recheck immediately before rename, in case another process changed file.
      if (shaFile(target.full) !== approval.hash || directDependents(filename).length) {
        throw new Error('File atau dependensi berubah; pembatalan untuk keamanan.')
      }
      fs.mkdirSync(MODULE_ARCHIVE_DIR, { recursive: true, mode: 0o700 })
      fs.chmodSync(MODULE_ARCHIVE_DIR, 0o700)
      const archiveName = `${Date.now()}-${randomBytes(3).toString('hex')}-${filename}`
      const dest = path.join(MODULE_ARCHIVE_DIR, archiveName)
      fs.renameSync(target.full, dest)
      fs.chmodSync(dest, 0o600)
      console.log(`[DELMODULE] owner=${OWNER_ID} moved ${filename} => ${dest}`)
      return say(ctx, `✅ ${filename} berhasil dinonaktifkan.\n` +
        `Backup: ${dest}\n` +
        'Loader Celine akan memperbarui daftar modul otomatis (atau restart sekali).')
    } finally { deleteBusy = false }
  } catch (err) {
    const msg = String(err?.code === 'ENOENT' ? 'File tidak ditemukan dengan nama PERSIS itu.' :
      err?.message || err).slice(0,500)
    console.error('[DELMODULE]', msg)
    return say(ctx, '❌ ' + msg)
  }
}

export default function register({ registry }) {
  if (!registry.get('resetall')) {
    registry.register(['resetall'], handleResetall, {
      primary: 'resetall', category: 'Owner', title: 'Reset Semua Akses',
      description: 'Hanya ID 12233551; dapat dijalankan dari chat/grup mana saja oleh akun owner.',
      usage: '.resetall', emoji: 'warning'
    })
  } else console.warn('[OWNER] resetall sudah terdaftar di modul lain, tidak diganti.')
  if (!registry.get('delmodule')) {
    registry.register(['delmodule'], handleDelmodule, {
      primary: 'delmodule', category: 'Owner', title: 'Hapus Modul Tepat',
      description: 'Hanya ID 12233551; memindah modul tepat sesuai nama file ke karantina.',
      usage: '.delmodule namafile.js', emoji: 'warning'
    })
  } else console.warn('[OWNER] delmodule sudah terdaftar di modul lain, tidak diganti.')
}
