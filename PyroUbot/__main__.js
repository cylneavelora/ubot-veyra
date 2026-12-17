import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import dns from 'node:dns'
// Force IPv4 first — mencegah getaddrinfo ENOTFOUND Mongo Atlas di host Node 17+/Pterodactyl
try { dns.setDefaultResultOrder('ipv4first') } catch (_) {}
import { fileURLToPath } from 'node:url'
import { config, validateConfig } from './config.js'
import { CommandRegistry } from './core/registry.js'
import {
  connectDatabase,
  closeDatabase,
  getDatabaseStatus
} from './core/database/__init__.js'
import { loadModules, watchModules } from './core/function/plugins.js'
import { hydratePremiumEmojiCatalog } from './core/helpers/rich-ui.js'
import { startOwnerPremiumWatch } from './core/owner-premium.js'
import { UserbotManager } from './core/userbot-manager.js'
import { AccessManager } from './core/access-manager.js'
import { createControlBot, hydrateTrialFromMongo, hydrateForceJoinFromMongo, hydrateSubscribersFromMongo } from './core/control-bot.js'
import os from 'node:os'
import { hydrateAccessFromMongo } from './core/access-manager.js'
import {
  initFirebaseSync,
  startFirebaseSync,
  stopFirebaseSync
} from './core/firebase-sync.js'
import * as mongoBackend from './core/mongo-backend.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const registry = new CommandRegistry()
let manager, bot, moduleWatcher, closing = false
const archiveWatchClosers = []

function compactError(error) {
  return String(
    error?.code ||
    error?.cause?.code ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  ).replace(/\s+/g, ' ').trim().slice(0, 500)
}

function isTransientSocketError(error) {
  const text = [
    error?.code || '',
    error?.cause?.code || '',
    error?.message || '',
    error?.cause?.message || ''
  ].join(' ').toUpperCase()

  return /(?:ECONNRESET|EPIPE|ETIMEDOUT|ENETRESET|ENETUNREACH|EHOSTUNREACH|ECONNREFUSED|ERR_STREAM_DESTROYED|SOCKET.*(?:CLOSED|HANG UP)|BROKEN PIPE|CONNECTION.*(?:RESET|CLOSED|LOST))/i.test(text)
}

function logProcessError(label, error) {
  if (isTransientSocketError(error)) {
    // Lapisan terakhir bila library/HTTP client melepas error socket ke process.
    // Jangan penuhi console dengan stack ratusan baris untuk error jaringan yang
    // memang recoverable dan akan dicoba ulang oleh library masing-masing.
    console.warn(`[${label} NETWORK] recoverable=YES ${compactError(error)}`)
    return
  }
  console.error(`[${label}]`, error)
}

// ── Lease antar-panel (anti AUTH_KEY_DUPLICATED) ───────────────────────────
// Dua panel/server yang menjalankan session yang sama membuat Telegram
// menjawab 406 AUTH_KEY_DUPLICATED. Lease di MongoDB memastikan hanya SATU
// proses yang menyalakan userbot. Dilepas otomatis saat shutdown normal.
const INSTANCE_ID = `${os.hostname()}:${process.pid}:${Date.now().toString(36)}`
const LEASE_COLL = 'instance_lock'
const LEASE_KEY = 'userbot-runtime'
const LEASE_TTL_MS = 45_000
let leaseHeld = true
let leaseTimer = null

function leaseEnabled() {
  if (/^(0|false|off|no)$/i.test(String(process.env.USERBOT_SINGLE_INSTANCE || ''))) return false
  return Boolean(mongoBackend.isEnabled?.())
}

async function ensureInstanceLease() {
  if (!leaseEnabled()) { leaseHeld = true; return true }
  const waitMax = Math.max(0, Number(process.env.USERBOT_LEASE_WAIT_MS || 60_000))
  const started = Date.now()
  let warned = false
  while (true) {
    const res = await mongoBackend.acquireLease(LEASE_COLL, LEASE_KEY, INSTANCE_ID, LEASE_TTL_MS)
    if (res.acquired) {
      leaseHeld = true
      startLeaseHeartbeat()
      if (warned) console.log('[INSTANCE] lease didapat — userbot boleh start')
      return true
    }
    if (!warned) {
      warned = true
      console.warn(
        `[INSTANCE] PROSES/PANEL LAIN masih memegang session (holder=${res.holder}). ` +
        `Menunggu lease habis (maks ${Math.round(waitMax / 1000)}s) agar tidak AUTH_KEY_DUPLICATED...`
      )
    }
    if (Date.now() - started >= waitMax) {
      leaseHeld = false
      console.error(
        `[INSTANCE] Panel lain MASIH AKTIF (holder=${res.holder}). Userbot TIDAK dinyalakan di sini ` +
        `supaya session tidak ter-revoke. Matikan panel lain, bot ini akan otomatis lanjut.`
      )
      try {
        await bot?.api?.sendMessage(
          config.ownerId,
          '⚠️ Panel/server lain masih menjalankan userbot dengan database yang sama. ' +
          'Userbot di panel ini DITUNDA agar session tidak AUTH_KEY_DUPLICATED. ' +
          'Matikan panel lain; panel ini akan otomatis menyala saat lease bebas.'
        )
      } catch {}
      startLeaseWatcher()
      return false
    }
    await sleep(5000)
  }
}

function startLeaseHeartbeat() {
  if (leaseTimer) clearInterval(leaseTimer)
  leaseTimer = setInterval(async () => {
    if (closing || !leaseEnabled()) return
    try {
      const res = await mongoBackend.acquireLease(LEASE_COLL, LEASE_KEY, INSTANCE_ID, LEASE_TTL_MS)
      if (res.acquired) { leaseHeld = true; return }
      // Lease direbut proses lain (heartbeat kita sempat gagal >TTL): berhenti
      // agar tidak ada dua koneksi pada session yang sama.
      leaseHeld = false
      console.error(`[INSTANCE] Lease HILANG ke ${res.holder}. Menghentikan userbot lokal (session aman).`)
      manager?.stopAutoReconnect?.()
      await manager?.stopAll?.().catch(() => {})
      startLeaseWatcher()
    } catch {}
  }, 15_000)
  leaseTimer.unref?.()
}

let leaseWatchTimer = null
function startLeaseWatcher() {
  if (leaseWatchTimer || closing) return
  leaseWatchTimer = setInterval(async () => {
    if (closing) return
    const res = await mongoBackend.acquireLease(LEASE_COLL, LEASE_KEY, INSTANCE_ID, LEASE_TTL_MS)
    if (!res.acquired) return
    clearInterval(leaseWatchTimer)
    leaseWatchTimer = null
    leaseHeld = true
    startLeaseHeartbeat()
    console.log('[INSTANCE] lease bebas — menyalakan userbot')
    try {
      await sleep(3000)
      await manager.startAll()
      manager.startAutoReconnect(Number(process.env.USERBOT_WATCHDOG_MS || 15000))
      manager.startAutoJoinEnvWatcher?.(Number(process.env.USERBOT_ENV_WATCH_MS || 2000))
    } catch (e) {
      console.error('[INSTANCE] start setelah lease gagal:', e?.message || e)
    }
  }, 10_000)
  leaseWatchTimer.unref?.()
}

async function syncUserbots(reason = 'startup') {
  if (!manager) return []
  if (!(await ensureInstanceLease())) {
    return []
  }
  const result = await manager.startAll()
  console.log(`[UBOT SYNC] reason=${reason} online=${manager.list().length} attempted=${result.length}`)
  return result
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)))
}

function archiveWatchEnabled() {
  return /^(?:1|true|yes|on)$/i.test(
    String(process.env.USERBOT_AUTO_ARCHIVE || '')
  )
}

function archiveWatchIgnored(rel = '') {
  const clean = String(rel || '').replaceAll('\\', '/').replace(/^\/+/, '')
  const lower = clean.toLowerCase()
  if (!clean) return true
  if (lower.includes('/node_modules/') || lower.startsWith('node_modules/')) return true
  if (lower.includes('/papayang-cache/')) return true
  if (/\.(?:tmp|bak|swp|log)$/i.test(clean)) return true
  if (/\.(?:zip|tar|tgz|gz|7z|rar)$/i.test(clean)) return true
  return false
}

function collectCodeWatchDirs(base, maxDepth = 4) {
  const out = []

  function walk(dir, depth) {
    if (depth > maxDepth) return
    out.push(dir)
    let entries = []
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }

    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      if (['node_modules', '.git', '.cache'].includes(entry.name)) continue
      walk(path.join(dir, entry.name), depth + 1)
    }
  }

  walk(base, 0)
  return [...new Set(out)]
}

function startProjectArchiveWatcher() {
  if (!archiveWatchEnabled() || !bot?.scheduleOwnerArchive) {
    console.log('[AUTO ARCHIVE WATCH] OFF')
    return false
  }
  if (archiveWatchClosers.length) return true

  const changeDelayMs = Math.max(
    5000,
    Math.min(5 * 60_000, Number(process.env.USERBOT_AUTO_ARCHIVE_CHANGE_DELAY_MS || 15000))
  )

  const schedule = (label) => {
    if (closing || !archiveWatchEnabled()) return
    bot?.scheduleOwnerArchive?.(`change:${String(label || 'project').slice(0, 120)}`, changeDelayMs)
  }

  // Code watcher: semua folder di PyroUbot dipantau, tetapi tidak seluruh root
  // project agar node_modules/cache tidak membuat ribuan event.
  for (const dir of collectCodeWatchDirs(here, 4)) {
    try {
      const watcher = fs.watch(dir, { persistent: false }, (_event, filename) => {
        const name = String(filename || '')
        const rel = path.relative(root, path.join(dir, name || '.'))
        if (archiveWatchIgnored(rel)) return
        schedule(rel || path.relative(root, dir))
      })
      archiveWatchClosers.push(() => watcher.close())
    } catch (error) {
      console.warn(`[AUTO ARCHIVE WATCH] skip dir=${dir}: ${compactError(error)}`)
    }
  }

  // Root config yang penting untuk restore/deploy.
  const rootFiles = ['.env', 'package.json', 'package-lock.json', 'start.sh', 'installnode.sh']
  for (const name of rootFiles) {
    const file = path.join(root, name)
    const listener = (curr, prev) => {
      if (curr.mtimeMs === prev.mtimeMs && curr.size === prev.size) return
      schedule(name)
    }
    try {
      fs.watchFile(file, { interval: 1500, persistent: false }, listener)
      archiveWatchClosers.push(() => fs.unwatchFile(file, listener))
    } catch {}
  }

  // Perubahan user/role yang memang penting. Data runtime lain (cache/AFK/media)
  // sengaja tidak dipantau agar owner tidak menerima archive setiap beberapa detik.
  for (const rel of ['data/userbot-db.json', 'data/access-roles.json']) {
    const file = path.join(root, rel)
    const listener = (curr, prev) => {
      if (curr.mtimeMs === prev.mtimeMs && curr.size === prev.size) return
      schedule(rel)
    }
    try {
      fs.watchFile(file, { interval: 1500, persistent: false }, listener)
      archiveWatchClosers.push(() => fs.unwatchFile(file, listener))
    } catch {}
  }

  console.log(
    `[AUTO ARCHIVE WATCH] ON dirs=${collectCodeWatchDirs(here, 4).length} ` +
    `owner=${config.ownerId} delay=${Math.round(changeDelayMs / 1000)}s`
  )
  return true
}

function stopProjectArchiveWatcher() {
  while (archiveWatchClosers.length) {
    const close = archiveWatchClosers.pop()
    try { close?.() } catch {}
  }
}

async function initControlBot(manager, registry, access) {
  const control = createControlBot(manager, registry, access)
  let lastError = null

  // Control bot WAJIB siap sebelum reconnect userbot. Jika tidak, userbot bisa
  // menerima command .help saat username/inline identity masih kosong.
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      await control.init()
      const info = control.botInfo
      if (!info?.username) throw new Error('CONTROL_BOT_USERNAME_EMPTY')

      manager.setControlBotIdentity({
        username: info.username || '',
        supportsInlineQueries: Boolean(
          info.supports_inline_queries ??
          info.supportsInlineQueries ??
          false
        ),
        supportsGuestQueries: Boolean(
          info.supports_guest_queries ??
          info.supportsGuestQueries ??
          false
        )
      })

      console.log(
        `[BOT] @${info.username} initialized ` +
        `guest=${(info.supports_guest_queries ?? info.supportsGuestQueries) ? 'ON' : 'OFF'} ` +
        `inline=${(info.supports_inline_queries ?? info.supportsInlineQueries) ? 'ON' : 'OFF'}`
      )
      return control
    } catch (error) {
      lastError = error
      console.error(
        `[BOT INIT] attempt=${attempt}/4 FAIL: ${error?.message || error}`
      )
      if (attempt < 4) await sleep(1500 * attempt)
    }
  }

  throw lastError || new Error('CONTROL_BOT_INIT_FAILED')
}

async function main() {
  validateConfig()
  console.log(`[BOOT] Node ${process.version}`)

  const emojiHydrate = await hydratePremiumEmojiCatalog(config.botToken)
  console.log(
    `[EMOJI] hydrate=${emojiHydrate.ok ? 'OK' : 'SKIP'} ` +
    `resolved=${emojiHydrate.count || 0}` +
    `${emojiHydrate.reason ? ` reason=${emojiHydrate.reason}` : ''}`
  )

  // Firebase = backup/sync remote. JSON lokal tetap menjadi sumber operasional
  // utama agar userbot tidak mati saat Firebase/network bermasalah. Restore dari
  // cloud hanya otomatis jika userbot-db.json lokal hilang (atau dipaksa via env).
  const firebase = await initFirebaseSync({
    dataDir: path.join(root, 'data')
  })

  console.log(
    `[FIREBASE] boot=${firebase.online ? 'ONLINE' : 'LOCAL-FALLBACK'} ` +
    `encrypted=${firebase.encrypted ? 'YES' : 'NO'} ` +
    `${firebase.lastError ? `error=${firebase.lastError}` : ''}`
  )

  await connectDatabase()
  const initialDb = getDatabaseStatus()
  console.log(
    `[DB] boot mode=${initialDb.mode.toUpperCase()} ` +
    `file=${initialDb.localFile}`
  )

  // MongoDB Atlas (opsional) — dual storage untuk trial claims & data penting
  // Set MONGODB_URI di .env agar aktif. JSON lokal tetap sumber utama.
  try {
    const mongoOk = await mongoBackend.connect()
    if (mongoOk) {
      const n = await hydrateTrialFromMongo().catch(() => 0)
      const fj = await hydrateForceJoinFromMongo().catch(() => null)
      const subs = await hydrateSubscribersFromMongo().catch(() => null)
      if (subs?.ok) console.log(`[MONGO] subscribers restored total=${subs.total} (mongo=${subs.fromMongo} pushed=${subs.pushed})`)
      console.log(`[MONGO] ready=YES trial_hydrated=${n} force_join=${fj ? `ch=${(fj.channels||[]).length}/gr=${(fj.groups||[]).length}` : 'skip'}`)
      // access hydrate dilakukan setelah AccessManager dibuat (lihat di bawah)
    } else {
      console.log('[MONGO] ready=NO (JSON-only mode)')
    }
  } catch (e) {
    console.warn('[MONGO] boot skip:', e?.message || e)
  }

  // Firebase watcher/backup sengaja BELUM dimulai di sini. Saat puluhan userbot
  // reconnect, snapshot + gzip + ribuan file session WA dapat merebut CPU/IO.
  // Sinkronisasi remote baru diaktifkan setelah sweep userbot selesai.
  console.log('[FIREBASE SYNC] deferred until userbot startup completes')

  const moduleResult = await loadModules({ registry, config }, path.join(here, 'modules'))
  console.log(`[MODULE] scanned=${moduleResult.scanned} active=${moduleResult.active} empty=${moduleResult.empty} loaded=${moduleResult.loaded}`)

  const access = new AccessManager({
    file: path.join(root, 'data', 'access-roles.json'),
    ownerId: config.ownerId
  })
  // Restore role/akses dari Mongo SEBELUM startAll (penting setelah ganti server/panel)
  if (mongoBackend.isReady()) {
    await hydrateAccessFromMongo(access).catch((e) => {
      console.warn('[access] hydrate skip:', e?.message || e)
    })
  } else if (mongoBackend.isEnabled?.()) {
    // Coba connect ulang singkat lalu hydrate
    try {
      await mongoBackend.connect?.(2)
      if (mongoBackend.isReady()) {
        await hydrateAccessFromMongo(access).catch(() => {})
      }
    } catch {}
  }
  try {
    const listed = access.list?.({ includeExpired: true }) || []
    const active = listed.filter((x) => x?.active).length
    console.log(`[access] loaded roles total=${listed.length} active=${active}`)
  } catch {}

  manager = new UserbotManager({
    registry,
    dataDir: path.join(root, 'data', 'sessions'),
    apiId: config.apiId,
    apiHash: config.apiHash,
    maxBot: config.maxBot,
    access
  })
  manager.leaseGate = () => leaseHeld

  // FIX V2: start control bot PERTAMA. Sebelumnya startup menunggu semua userbot
  // reconnect dahulu. Satu session lambat/FloodWait bisa membuat /start dan .help
  // tidak merespons karena controlBotUsername belum pernah diset.
  bot = await initControlBot(manager, registry, access)

  bot.start({
    drop_pending_updates: true,
    // Guest Mode update wajib ikut polling; dipakai agar control bot dapat
    // mem-post Rich Help sebagai bot di private/group meski bukan member.
    // chosen_inline_result WAJIB ikut: dari sinilah bot mendapat inline_message_id
    // pesan rich "via @bot" supaya progress CFD bisa di-edit real-time.
    // (BotFather → /setinlinefeedback → Enabled/100%. Jika belum aktif, sistem
    // otomatis memakai fallback self-click tombol agar id tetap didapat.)
    allowed_updates: ['message', 'callback_query', 'inline_query', 'chosen_inline_result', 'guest_message'],
    onStart: (i) => {
      manager.setControlBotIdentity({
        username: i.username || '',
        supportsInlineQueries: Boolean(
          i.supports_inline_queries ??
          i.supportsInlineQueries ??
          false
        ),
        supportsGuestQueries: Boolean(
          i.supports_guest_queries ??
          i.supportsGuestQueries ??
          false
        )
      })
      console.log(
        `[BOT] @${i.username || 'control'} polling ` +
        `guest=${(i.supports_guest_queries ?? i.supportsGuestQueries) ? 'ON' : 'OFF'} ` +
        `inline=${(i.supports_inline_queries ?? i.supportsInlineQueries) ? 'ON' : 'OFF'}`
      )
    }
  }).catch((error) => {
    console.error('[BOT POLLING FATAL]', error?.message || error)
  })

  // Sinkronkan status Premium pemilik bot → menentukan emoji premium aktif/tidak.
  startOwnerPremiumWatch(manager, config.ownerId)

  // Hot reload USERBOT_AUTO_JOIN_CHATS langsung dari .env. Initial refresh
  // dilakukan sebelum startAll supaya session yang boot pertama pun memakai
  // target terbaru tanpa restart panel.
  await manager.refreshAutoJoinTargets({
    joinOnline: false,
    source: 'startup-before-userbots'
  }).catch(() => {})
  manager.startAutoJoinEnvWatcher(
    Number(process.env.USERBOT_ENV_WATCH_MS || 2000)
  )

  // Auto archive KHUSUS module baru / command fitur baru.
  // Tidak archive saat boot, config berubah, session/role berubah, bugfix module,
  // update text, atau penghapusan module. /backup manual tetap tersedia.
  const autoArchiveEnabled = archiveWatchEnabled()
  console.log(
    `[AUTO ARCHIVE] mode=NEW_MODULE_OR_FEATURE_ONLY enabled=${autoArchiveEnabled ? 'YES' : 'NO'}`
  )

  moduleWatcher = watchModules(
    { registry, config },
    path.join(here, 'modules'),
    {
      debounceMs: 650,
      pollMs: 10000,
      onReload: async (result) => {
        const changed = (
          result.diff.added.length +
          result.diff.updated.length +
          result.diff.removed.length
        )
        if (!changed) return

        const notify = bot?.notifyModuleSubscribers
          ? await bot.notifyModuleSubscribers(result.diff)
          : await manager.broadcastModuleUpdate(result.diff)
        console.log(
          `[MODULE BROADCAST] attempted=${notify.attempted} sent=${notify.sent} ` +
          `failed=${notify.failed || 0}`
        )

        // Auto archive HANYA untuk module baru atau command fitur baru.
        const newModules = Array.isArray(result.diff.added)
          ? result.diff.added
          : []
        const newFeatures = Array.isArray(result.diff.featuresAdded)
          ? result.diff.featuresAdded
          : []

        if (autoArchiveEnabled && (newModules.length || newFeatures.length)) {
          const reason = newModules.length
            ? `module-new:${newModules.map((m) => m.key || m.name || 'module').slice(0, 6).join(',')}`
            : `feature-new:${newFeatures.map((f) => `${f.moduleKey}:${f.command}`).slice(0, 8).join(',')}`

          bot?.scheduleOwnerArchive?.(reason, 60_000)
        } else if (autoArchiveEnabled) {
          console.log(
            `[AUTO ARCHIVE] skip=no-new-module-or-feature ` +
            `updated=${result.diff.updated.length} removed=${result.diff.removed.length}`
          )
        }
      }
    }
  )

  // Project-wide watcher sengaja tidak dijalankan. Archive otomatis hanya
  // berasal dari diff module/fitur baru pada watcher module di atas.

  // Control bot sudah polling, jadi menu tetap hidup selama bootstrap.
  // Watchdog baru dimulai SESUDAH startup sweep selesai agar tidak menyalakan
  // client yang sama dari dua jalur sekaligus.
  const startupSync = syncUserbots(
    'startup-sequential-updates-ready'
  ).catch((error) => {
    console.error('[UBOT STARTUP SYNC]', error?.message || error)
    return []
  })

  startupSync.finally(() => {
    manager.startAutoReconnect(
      Number(process.env.USERBOT_WATCHDOG_MS || 15000)
    )

    // Tandai bahwa bootstrap Telegram selesai. Module WhatsApp menunggu event ini
    // sehingga Baileys tidak lagi ikut makan CPU saat 72 session Telegram start.
    const waDelay = Math.max(5000, Math.min(300000,
      Number(process.env.WA_BOOT_AFTER_UBOT_DELAY_MS || 30000)
    ))
    const waTimer = setTimeout(() => {
      if (closing) return
      globalThis[Symbol.for('celine.telegram.ready.v1')] = true
      process.emit('celine:userbots-ready')
      console.log(`[BOOT SERVICES] WhatsApp sender release after=${waDelay}ms`)
    }, waDelay)
    waTimer.unref?.()

    // Firebase backup diberi jeda lebih panjang lagi. Userbot sudah online dulu,
    // baru watcher/snapshot remote hidup. Ini menghindari boot storm CPU/IO.
    const firebaseDelay = Math.max(30000, Math.min(600000,
      Number(process.env.FIREBASE_START_AFTER_UBOT_MS || 120000)
    ))
    const firebaseTimer = setTimeout(() => {
      if (closing) return
      try {
        startFirebaseSync()
        console.log(`[BOOT SERVICES] Firebase sync started after=${firebaseDelay}ms`)
      } catch (error) {
        console.error('[FIREBASE DEFERRED START]', error?.message || error)
      }
    }, firebaseDelay)
    firebaseTimer.unref?.()
  })
}

async function shutdown(sig) {
  if (closing) return
  closing = true
  console.log(`[STOP] ${sig}`)
  if (moduleWatcher) moduleWatcher.close()
  stopProjectArchiveWatcher()
  if (bot) await bot.stop().catch(() => {})
  if (manager) await manager.stopAll().catch(() => {})
  if (leaseTimer) clearInterval(leaseTimer)
  if (leaseWatchTimer) clearInterval(leaseWatchTimer)
  if (leaseEnabled()) {
    await Promise.race([
      mongoBackend.releaseLease(LEASE_COLL, LEASE_KEY, INSTANCE_ID),
      sleep(3000)
    ]).catch(() => {})
  }

  // Sesudah semua runtime berhenti, flush perubahan JSON terakhir ke Firebase.
  await stopFirebaseSync({ flush: true }).catch((error) => {
    console.error('[FIREBASE STOP]', error?.message || error)
  })

  await closeDatabase().catch(() => {})
  process.exit(0)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('unhandledRejection', (e) => logProcessError('UNHANDLED', e))
process.on('uncaughtException', (e) => logProcessError('UNCAUGHT', e))

main().catch(async (e) => {
  console.error('[FATAL]', e)
  await stopFirebaseSync({ flush: false }).catch(() => {})
  await closeDatabase().catch(() => {})
  process.exit(1)
})
