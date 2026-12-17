import path from 'node:path'
import fs from 'node:fs/promises'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { TelegramClient, html as mtHtml } from '@mtcute/node'
import { MemoryStorage } from '@mtcute/core'
import { randomLong } from '@mtcute/core/utils.js'
import { Dispatcher, filters } from '@mtcute/dispatcher'
import { convertFromPyrogramSession } from '@mtcute/convert'
import {
  getPrefix,
  setPrefix,
  getUserbots,
  saveNodeSession,
  saveUserbot,
  removeUserbot
} from './database/__init__.js'
import { parseUserbotCommand } from './helpers/_cmd.js'
import { parseDuration, formatDuration, roleTitle } from './access-manager.js'
import { authErrorCode, isSessionPasswordNeeded, safeAuthDebug } from './helpers/auth-error.js'
import { config } from '../config.js'
import { createRichUI, premiumEmoji, premiumButton } from './helpers/rich-ui.js'
import {
  createRichPayload,
  appendCreditsHtml,
  newRichKey,
  registerInlineSession,
  waitInlineMessageId,
  endInlineSession
} from './rich-bridge.js'
import { startGuestInvocation } from './guest-bridge.js'
import {
  roleAccessHtml,
  roleAccessKeyboard,
  normalizeBotUsername
} from './helpers/presentation.js'


const USERBOT_READY_HOOKS_KEY = Symbol.for('celine.userbot.ready.hooks.v2')

function normalizeAutoJoinTarget(value = '') {
  const raw = String(value || '').trim()
  if (!raw) return ''

  // mtcute joinChat untuk public chat paling aman memakai @username.
  // Contoh: https://t.me/UbotRich -> @UbotRich
  const publicLink = raw.match(
    /^https?:\/\/(?:www\.)?t\.me\/([a-zA-Z0-9_]+)\/?(?:\?.*)?$/i
  )
  if (publicLink?.[1]) {
    return `@${publicLink[1]}`
  }

  // Link invite private tetap dipertahankan apa adanya.
  if (
    /^https?:\/\/(?:www\.)?t\.me\/(?:joinchat\/|\+)/i.test(raw)
  ) {
    return raw
  }

  // Username tanpa @ dibuat menjadi @username.
  if (/^[a-zA-Z0-9_]{5,}$/.test(raw)) {
    return `@${raw}`
  }

  return raw
}

// Target auto-join TIDAK lagi dibekukan saat process start. Nilai utama dibaca
// dari .env dan dipantau berkala, jadi penambahan/penggantian target langsung
// dipakai semua session online tanpa restart panel.
const USERBOT_AUTO_JOIN_DEFAULT = ''

function parseAutoJoinTargets(value = '') {
  const raw = String(value ?? '').trim()
  if (!raw) return []
  return [
    ...new Set(
      raw
        .replace(/^(["'])([\s\S]*)\1$/, '$2')
        .split(/[\s,;]+/)
        .map(normalizeAutoJoinTarget)
        .filter(Boolean)
    )
  ]
}

function envScalarFromText(text = '', key = '') {
  const wanted = String(key || '').trim()
  if (!wanted) return null

  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line || /^\s*#/.test(line)) continue
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
    if (!match || match[1] !== wanted) continue

    let value = String(match[2] ?? '').trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    } else {
      value = value.replace(/\s+#.*$/, '').trim()
    }
    return value
  }

  return null
}

// Kalau join sempat gagal (network/flood/provider), watchdog boleh mencoba lagi
// setelah cooldown. Status sukses dicache supaya watchdog tidak spam join.
const USERBOT_AUTO_JOIN_RETRY_MS = Math.max(
  30_000,
  Number(process.env.USERBOT_AUTO_JOIN_RETRY_MS || 5 * 60_000)
)

function readyHookMap() {
  const current = globalThis[USERBOT_READY_HOOKS_KEY]
  if (current instanceof Map) return current
  const map = new Map()
  globalThis[USERBOT_READY_HOOKS_KEY] = map
  return map
}

function reconnectErrorText(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
}

function reconnectErrorCode(error) {
  const raw =
    error?.code ||
    error?.cause?.code ||
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.name ||
    ''

  return String(raw || '').trim().toUpperCase()
}

function isRecoverableNetworkError(error) {
  const text = [
    reconnectErrorCode(error),
    reconnectErrorText(error),
    error?.cause?.message || '',
    error?.cause?.code || ''
  ]
    .join(' ')
    .toUpperCase()

  return /(?:ECONNRESET|EPIPE|ETIMEDOUT|ESOCKETTIMEDOUT|ENETDOWN|ENETRESET|ENETUNREACH|EHOSTDOWN|EHOSTUNREACH|ECONNREFUSED|ERR_STREAM_DESTROYED|SOCKET[_ ]?(?:CLOSED|HANG UP)|CONNECTION[_ ]?(?:CLOSED|RESET|LOST)|CLIENT_SESSION_ABORTED|WRITE EPIPE|BROKEN PIPE|NETWORK.*(?:ERROR|DOWN)|DISCONNECT(?:ED)?)/i.test(text)
}

function isPermanentSessionError(error) {
  const text = [
    reconnectErrorCode(error),
    reconnectErrorText(error),
    error?.cause?.message || ''
  ]
    .join(' ')
    .toUpperCase()

  // AUTH_KEY_DUPLICATED SENGAJA tidak termasuk di sini. Error itu muncul saat
  // session yang sama dipakai >1 koneksi bersamaan (restart/watchdog tumpang
  // tindih atau panel lain masih hidup). Menghapus session karenanya = user
  // ter-logout permanen padahal session masih bisa dipulihkan. Lihat
  // isDuplicateSessionError() + backoff di _reconnectRow.
  // INPUT_USER_DEACTIVATED = akun TARGET yang dihapus (bukan akun userbot) → BUKAN session mati.
  return /(?:AUTH_KEY_UNREGISTERED|SESSION_REVOKED|SESSION_EXPIRED|(?<!INPUT_)USER_DEACTIVATED(?:_BAN)?|ACCOUNT_DEACTIVATED)/i.test(text)
}

function isDuplicateSessionError(error) {
  const text = [
    reconnectErrorCode(error),
    reconnectErrorText(error),
    error?.cause?.message || ''
  ]
    .join(' ')
    .toUpperCase()

  return /AUTH_KEY_DUPLICATED|AUTHKEYDUPLICATED|CONCURRENT USAGE/i.test(text)
}

function envMs(name, fallback, min = 0, max = 10 * 60_000) {
  const n = Number(process.env[name])
  return Math.max(min, Math.min(max, Number.isFinite(n) && n >= 0 ? n : fallback))
}

function autoJoinErrorClass(error) {
  const text = [
    reconnectErrorCode(error),
    reconnectErrorText(error),
    error?.cause?.message || ''
  ].join(' ').toUpperCase()

  if (/FROZEN_METHOD_INVALID|USER_RESTRICTED|USER_BANNED_IN_CHANNEL/i.test(text)) {
    return 'ACCOUNT_WRITE_RESTRICTED'
  }
  if (/USERNAME_(?:INVALID|NOT_OCCUPIED)|PEER.*USERNAME.*NOT FOUND|PEER_NOT_FOUND/i.test(text)) {
    return 'PEER_NOT_FOUND'
  }
  if (/FLOOD_WAIT|FLOOD_PREMIUM_WAIT|SLOWMODE_WAIT/i.test(text)) {
    return 'FLOOD_WAIT'
  }
  if (isRecoverableNetworkError(error)) return 'NETWORK'
  return 'OTHER'
}

function autoJoinRetryMs(errorClass = 'OTHER') {
  if (errorClass === 'ACCOUNT_WRITE_RESTRICTED') return 6 * 60 * 60_000
  if (errorClass === 'PEER_NOT_FOUND') return 30 * 60_000
  if (errorClass === 'FLOOD_WAIT') return 30 * 60_000
  if (errorClass === 'NETWORK') return Math.max(60_000, USERBOT_AUTO_JOIN_RETRY_MS)
  return USERBOT_AUTO_JOIN_RETRY_MS
}

function autoJoinCandidates(target = '') {
  const clean = String(target || '').trim()
  const out = []
  if (clean) out.push(clean)
  if (/^@[A-Za-z0-9_]{5,}$/.test(clean)) {
    out.push(`https://t.me/${clean.slice(1)}`)
  }
  return [...new Set(out)]
}

function reconnectSleep(ms) {
  return new Promise((resolve) =>
    setTimeout(resolve, Math.max(0, Number(ms) || 0))
  )
}

async function reconnectWithTimeout(promise, timeoutMs, label = 'TIMEOUT') {
  let timer = null
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = new Error(label)
          error.code = label
          reject(error)
        }, Math.max(1000, Number(timeoutMs) || 1000))
        timer.unref?.()
      })
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function prefixLabel(prefix) {
  return String(prefix ?? '') === '' ? 'TANPA PREFIX' : String(prefix)
}

function decodePrefixToken(raw = '') {
  const token = String(raw ?? '').trim()
  if (token === '""' || token === "''") return ''
  return token
}

export class UserbotManager {
  constructor({ registry, dataDir, apiId, apiHash, maxBot = 999, access = null }) {
    this.registry = registry
    this.dataDir = dataDir
    this.apiId = Number(apiId)
    this.apiHash = String(apiHash || '')
    this.maxBot = Math.max(1, Number(maxBot) || 999)
    this.clients = new Map()
    this.prefixCache = new Map()
    this.loginClients = new Map()
    this.access = access
    this.controlBotUsername = ''
    this.controlBotSupportsInline = null
    this.controlBotSupportsGuest = false
    // Renderer disediakan control bot untuk Guest Help maupun Inline fallback.
    this.controlHelpRenderer = null
    // Cache input-user control bot per mtcute client. Tanpa cache, setiap Rich/Help
    // dapat memanggil users.getUsers lagi dan memperbesar risiko FLOOD_WAIT.
    this.inlineBotCache = new WeakMap()
    this.controlUI = createRichUI({
      token: config.botToken,
      enabled: config.liveRich,
      frameMs: Math.max(45, Number(process.env.USERBOT_RICH_FRAME_MS || 65)),
      minVisibleMs: Math.max(60, Number(process.env.USERBOT_RICH_MIN_VISIBLE_MS || 90)),
      maxFrames: Math.max(2, Number(process.env.USERBOT_RICH_MAX_FRAMES || 3))
    })
    this.reconnectTimer = null
    this.reconnectBusy = false
    this.reconnectFailures = new Map()
    this.reconnectOneInFlight = new Map()
    // key: `${userId}:${target}` -> { ok, pending, lastAttempt, error }
    this.autoJoinState = new Map()
    this.autoJoinTargets = parseAutoJoinTargets(
      process.env.USERBOT_AUTO_JOIN_CHATS || USERBOT_AUTO_JOIN_DEFAULT
    )
    this.autoJoinEnvFile = path.resolve(
      process.cwd(),
      String(process.env.USERBOT_ENV_FILE || '.env')
    )
    this.autoJoinEnvTimer = null
    this.autoJoinEnvSignature = this.autoJoinTargets.join('|')
    this.autoJoinEnvRefreshBusy = false
    this.autoJoinConcurrency = Math.max(
      1,
      Math.min(4, Number(process.env.USERBOT_AUTO_JOIN_CONCURRENCY || 2))
    )
    this.autoJoinActive = 0
    this.autoJoinQueue = []
    this.autoJoinJobs = new Map()
    // Background reconnect/auto-join ditahan bila heap mendekati batas V8.
    // start.sh memberi headroom 6 GB; threshold ini menjaga agar pekerjaan
    // non-kritis tidak ikut mendorong process ke OOM saat banyak session aktif.
    this.memoryPressureMb = Math.max(
      1024,
      Number(process.env.USERBOT_MEMORY_PRESSURE_MB || 4800)
    )
    this.memoryPressureLogAt = 0
    this.permanentCleanupInFlight = new Map()
    // MemoryStorage tidak menyimpan state updates (pts/qts/seq). Saat boot,
    // mtcute harus sinkron state Telegram lagi. Puluhan akun yang start bersamaan
    // bisa terlihat connected walau update-loop gagal. Karena itu default dibuat
    // satu akun per waktu, sama seperti Restart manual yang terbukti work.
    this.reconnectConcurrency = Math.max(
      1,
      Math.min(3, Number(process.env.USERBOT_RECONNECT_CONCURRENCY || 1))
    )
    // Anti AUTH_KEY_DUPLICATED: satu start/restart per user pada satu waktu.
    this.startLocks = new Map()
    this.lastShutdownAt = new Map()
    this.duplicateState = new Map()
    this.connectGapMs = envMs('USERBOT_CONNECT_GAP_MS', 4000, 0, 60_000)
    this.duplicateNotifiedAt = new Map()
    this.startupBusy = false
    this.startupPromise = null

    // Startup pool: 2 session paralel adalah default aman untuk puluhan akun.
    // Tidak membuat 72 akun connect bersamaan, tapi juga tidak menunggu satu
    // akun lambat sebelum akun berikutnya mendapat kesempatan start.
    this.startupConcurrency = Math.max(
      1,
      Math.min(4, Number(process.env.USERBOT_STARTUP_CONCURRENCY || 2))
    )
    this.startupStaggerMs = Math.max(
      250,
      Math.min(10000, Number(process.env.USERBOT_STARTUP_STAGGER_MS || 1000))
    )

    // Initial sweep cukup satu attempt per session. Session transient yang gagal
    // tidak dibuang: reconnectFailures + watchdog akan terus mencoba otomatis
    // di background sampai online, tanpa perlu tombol Restart manual.
    this.startupAttempts = Math.max(
      1,
      Math.min(2, Number(process.env.USERBOT_STARTUP_ATTEMPTS || 1))
    )
    this.startupRetryDelayMs = Math.max(
      1500,
      Math.min(30000, Number(process.env.USERBOT_STARTUP_RETRY_MS || 5000))
    )
    this.updatesLoopTimeoutMs = Math.max(
      10000,
      Math.min(120000, Number(process.env.USERBOT_UPDATES_READY_TIMEOUT_MS || 60000))
    )

    // Satu session rusak / FloodWait / koneksi nyangkut tidak boleh menahan
    // seluruh antrean startup userbot.
    this.clientStartTimeoutMs = Math.max(
      10000,
      Math.min(
        120000,
        Number(process.env.USERBOT_CLIENT_START_TIMEOUT_MS || 60000)
      )
    )

    this.importSessionTimeoutMs = Math.max(
      5000,
      Math.min(
        60000,
        Number(process.env.USERBOT_IMPORT_SESSION_TIMEOUT_MS || 25000)
      )
    )

    // mtcute sudah punya reconnect transport internal. Watchdog lokal tidak
    // boleh langsung menghancurkan socket saat ada ECONNRESET/EPIPE sesaat,
    // karena itu justru dapat membuat write yang sedang berjalan berubah jadi
    // broken pipe berantai. Beri mtcute waktu memulihkan koneksinya sendiri.
    this.networkRecoveryGraceMs = Math.max(
      30_000,
      Math.min(
        5 * 60_000,
        Number(process.env.USERBOT_NETWORK_GRACE_MS || 90_000)
      )
    )

    // Throttle log error jaringan agar puluhan akun yang kehilangan koneksi
    // bersamaan tidak memenuhi console / membebani panel.
    this.clientErrorLogCooldownMs = Math.max(
      5_000,
      Math.min(
        120_000,
        Number(process.env.USERBOT_ERROR_LOG_COOLDOWN_MS || 20_000)
      )
    )
    this.clientErrorLogState = new Map()
    this.clientErrorHooks = new WeakSet()

    // Saat CPU panel 100%, timer Node bisa telat jauh. Jangan menjalankan
    // restart massal pada kondisi ini karena reconnect puluhan akun sekaligus
    // justru menambah CPU dan memicu EPIPE/ECONNRESET berantai. Watchdog akan
    // menunggu event-loop pulih, sementara mtcute mempertahankan/recover socket.
    this.eventLoopLagLimitMs = Math.max(
      500,
      Math.min(10_000, Number(process.env.USERBOT_EVENT_LOOP_LAG_LIMIT_MS || 2000))
    )
    this.eventLoopDelay = monitorEventLoopDelay({ resolution: 50 })
    this.eventLoopDelay.enable()
    this.overloadLogAt = 0
    this.overloadLogCooldownMs = Math.max(
      10_000,
      Math.min(120_000, Number(process.env.USERBOT_OVERLOAD_LOG_COOLDOWN_MS || 30_000))
    )

    // Passive incoming hooks (AFK/welcome/bot-response listener) bukan syarat
    // userbot bisa menerima command outgoing. Saat mass-start, hentikan dulu
    // hook ini supaya akun pertama yang berada di group ramai tidak membuat
    // update storm dan menahan startup di 1/N.
    this.pausePassiveDuringStartup = !/^(?:1|true|yes|on)$/i.test(
      String(process.env.USERBOT_PASSIVE_DURING_STARTUP || '')
    )

    this.restartLocks = new Map()
  }

  async refreshAutoJoinTargets({ joinOnline = true, source = 'env-refresh' } = {}) {
    let raw = null
    let envRead = false
    try {
      const text = await fs.readFile(this.autoJoinEnvFile, 'utf8')
      envRead = true
      raw = envScalarFromText(text, 'USERBOT_AUTO_JOIN_CHATS')
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        console.warn(`[UBOT AUTO JOIN ENV] read FAIL: ${reconnectErrorText(error)}`)
      }
    }

    // Kalau key belum ada, pertahankan env process / default agar startup lama
    // tetap kompatibel. Begitu key ada (termasuk nilai kosong), .env menang.
    const next = parseAutoJoinTargets(
      raw === null
        ? (envRead ? '' : (process.env.USERBOT_AUTO_JOIN_CHATS || USERBOT_AUTO_JOIN_DEFAULT))
        : raw
    )
    const signature = next.join('|')
    if (signature === this.autoJoinEnvSignature) return {
      changed: false,
      targets: [...this.autoJoinTargets]
    }

    const before = new Set(this.autoJoinTargets)
    const after = new Set(next)
    const added = next.filter((item) => !before.has(item))
    const removed = this.autoJoinTargets.filter((item) => !after.has(item))

    this.autoJoinTargets = next
    this.autoJoinEnvSignature = signature
    process.env.USERBOT_AUTO_JOIN_CHATS = next.join(',')

    // Target berubah -> cache lama dibuang supaya target yang baru/diubah langsung
    // diperiksa oleh semua runtime online.
    this.autoJoinState.clear()

    console.log(
      `[UBOT AUTO JOIN ENV] source=${source} targets=${next.length} ` +
      `added=${added.join(',') || '-'} removed=${removed.join(',') || '-'}`
    )

    if (joinOnline) {
      await this._ensureAutoJoinForOnlineRuntimes({ force: true }).catch((error) => {
        console.warn(`[UBOT AUTO JOIN ENV] online-apply FAIL: ${reconnectErrorText(error)}`)
      })
    }

    return { changed: true, targets: [...next], added, removed }
  }

  startAutoJoinEnvWatcher(intervalMs = 2000) {
    if (this.autoJoinEnvTimer) return this.autoJoinEnvTimer

    const every = Math.max(1000, Math.min(30_000, Number(intervalMs) || 2000))
    this.refreshAutoJoinTargets({ joinOnline: false, source: 'watcher-start' }).catch(() => {})

    this.autoJoinEnvTimer = setInterval(() => {
      if (this.autoJoinEnvRefreshBusy) return
      this.autoJoinEnvRefreshBusy = true
      this.refreshAutoJoinTargets({ joinOnline: true, source: '.env-hot-reload' })
        .catch((error) => {
          console.warn(`[UBOT AUTO JOIN ENV] refresh FAIL: ${reconnectErrorText(error)}`)
        })
        .finally(() => {
          this.autoJoinEnvRefreshBusy = false
        })
    }, every)
    this.autoJoinEnvTimer.unref?.()

    console.log(
      `[UBOT AUTO JOIN ENV] watcher=ON every=${every}ms file=${this.autoJoinEnvFile} ` +
      `concurrency=${this.autoJoinConcurrency}`
    )
    return this.autoJoinEnvTimer
  }

  stopAutoJoinEnvWatcher() {
    if (this.autoJoinEnvTimer) clearInterval(this.autoJoinEnvTimer)
    this.autoJoinEnvTimer = null
  }

  _autoJoinStateKey(userId, target) {
    return `${Number(userId || 0)}:${String(target || '').toLowerCase()}`
  }

  _memoryPressure() {
    const memory = process.memoryUsage()
    const heapMb = memory.heapUsed / 1024 / 1024
    const rssMb = memory.rss / 1024 / 1024
    return {
      overloaded: heapMb >= this.memoryPressureMb,
      heapMb,
      rssMb,
      limitMb: this.memoryPressureMb
    }
  }

  _queueAutoJoin(client, userId, { force = false, source = 'runtime' } = {}) {
    const id = Number(userId || 0)
    if (!client || !id) return Promise.resolve([])

    const existing = this.autoJoinJobs.get(id)
    if (existing) return existing.promise

    let resolveJob
    const promise = new Promise((resolve) => { resolveJob = resolve })
    const item = { client, userId: id, force, source, resolve: resolveJob, promise }
    this.autoJoinJobs.set(id, item)
    this.autoJoinQueue.push(item)
    this._drainAutoJoinQueue()
    return promise
  }

  _drainAutoJoinQueue() {
    while (
      this.autoJoinActive < this.autoJoinConcurrency &&
      this.autoJoinQueue.length
    ) {
      const item = this.autoJoinQueue.shift()
      if (!item) continue

      this.autoJoinActive++
      Promise.resolve()
        .then(async () => {
          const pressure = this._memoryPressure()
          if (pressure.overloaded && !item.force) {
            const now = Date.now()
            if (now - this.memoryPressureLogAt > 30_000) {
              this.memoryPressureLogAt = now
              console.warn(
                `[UBOT MEMORY] defer auto-join heap=${pressure.heapMb.toFixed(0)}MB ` +
                `rss=${pressure.rssMb.toFixed(0)}MB limit=${pressure.limitMb}MB`
              )
            }
            return []
          }
          return await this._ensureAutoJoinChats(item.client, item.userId, {
            force: item.force
          })
        })
        .catch((error) => {
          console.warn(
            `[UBOT AUTO JOIN] user=${item.userId} source=${item.source} queue FAIL: ` +
            reconnectErrorText(error)
          )
          return []
        })
        .then((result) => item.resolve(result))
        .finally(() => {
          const current = this.autoJoinJobs.get(item.userId)
          if (current === item) this.autoJoinJobs.delete(item.userId)
          this.autoJoinActive = Math.max(0, this.autoJoinActive - 1)
          this._drainAutoJoinQueue()
        })
    }
  }

  async _ensureAutoJoinChats(client, userId, { force = false } = {}) {
    if (!client || !Number(userId) || !this.autoJoinTargets.length) return []

    const out = []

    for (const target of this.autoJoinTargets) {
      const key = this._autoJoinStateKey(userId, target)
      const previous = this.autoJoinState.get(key) || null
      const now = Date.now()

      if (!force && previous?.ok === true) {
        out.push({ target, ok: true, cached: true })
        continue
      }

      const retryAt = Math.max(
        Number(previous?.nextAttempt || 0),
        Number(previous?.lastAttempt || 0) + USERBOT_AUTO_JOIN_RETRY_MS
      )
      if (!force && previous?.lastAttempt && retryAt > now) {
        out.push({
          target,
          ok: false,
          skipped: true,
          retryAfterMs: retryAt - now,
          error: previous.error || 'AUTO_JOIN_COOLDOWN'
        })
        continue
      }

      this.autoJoinState.set(key, {
        ok: false,
        pending: true,
        lastAttempt: now,
        nextAttempt: 0,
        error: ''
      })

      // PENTING: cek membership dengan API read dulu. Akun Telegram yang sedang
      // frozen/restricted sering menolak channels.joinChannel dengan
      // FROZEN_METHOD_INVALID, padahal akun tersebut sudah menjadi member.
      // Kalau sudah member, jangan melakukan write/join lagi.
      try {
        const chat = await reconnectWithTimeout(
          client.getChat(target),
          12_000,
          'AUTO_JOIN_LOOKUP_TIMEOUT'
        )
        if (chat?.isMember === true || chat?.isCreator === true || chat?.isAdmin === true) {
          this.autoJoinState.set(key, {
            ok: true,
            pending: false,
            lastAttempt: Date.now(),
            nextAttempt: 0,
            error: ''
          })
          console.log(
            `[UBOT AUTO JOIN] user=${Number(userId)} target=${target} ALREADY_MEMBER`
          )
          out.push({ target, ok: true, alreadyMember: true })
          continue
        }
      } catch {
        // Private invite atau username yang belum dikenal bisa gagal lookup.
        // Tetap lanjut ke joinChat di bawah.
      }

      let joined = false
      let lastError = null
      for (const candidate of autoJoinCandidates(target)) {
        try {
          await reconnectWithTimeout(
            client.joinChat(candidate),
            20_000,
            'AUTO_JOIN_TIMEOUT'
          )
          joined = true
          break
        } catch (error) {
          lastError = error
          const cls = autoJoinErrorClass(error)
          // Restriction/flood bukan masalah format target, jadi jangan mencoba
          // alias URL kedua dan menambah request yang pasti ditolak.
          if (cls === 'ACCOUNT_WRITE_RESTRICTED' || cls === 'FLOOD_WAIT') break
        }
      }

      if (joined) {
        this.autoJoinState.set(key, {
          ok: true,
          pending: false,
          lastAttempt: Date.now(),
          nextAttempt: 0,
          error: ''
        })
        console.log(`[UBOT AUTO JOIN] user=${Number(userId)} target=${target} JOINED`)
        out.push({ target, ok: true, joined: true })
        continue
      }

      const reason = reconnectErrorText(lastError)
      if (/USER_ALREADY_PARTICIPANT|ALREADY_PARTICIPANT/i.test(reason)) {
        this.autoJoinState.set(key, {
          ok: true,
          pending: false,
          lastAttempt: Date.now(),
          nextAttempt: 0,
          error: ''
        })
        console.log(`[UBOT AUTO JOIN] user=${Number(userId)} target=${target} ALREADY_MEMBER`)
        out.push({ target, ok: true, alreadyMember: true })
        continue
      }

      if (/INVITE_REQUEST_SENT|REQUEST_SENT/i.test(reason)) {
        this.autoJoinState.set(key, {
          ok: true,
          pending: true,
          lastAttempt: Date.now(),
          nextAttempt: 0,
          error: 'INVITE_REQUEST_SENT'
        })
        console.log(`[UBOT AUTO JOIN] user=${Number(userId)} target=${target} REQUEST_SENT`)
        out.push({ target, ok: true, requestSent: true })
        continue
      }

      const errorClass = autoJoinErrorClass(lastError)
      const delayMs = autoJoinRetryMs(errorClass)
      this.autoJoinState.set(key, {
        ok: false,
        pending: false,
        lastAttempt: Date.now(),
        nextAttempt: Date.now() + delayMs,
        error: reason || errorClass
      })

      console.warn(
        `[UBOT AUTO JOIN] user=${Number(userId)} target=${target} FAIL ` +
        `class=${errorClass} retry=${Math.round(delayMs / 1000)}s: ${reason}`
      )
      out.push({ target, ok: false, error: reason, errorClass, retryAfterMs: delayMs })
    }

    return out
  }

  async _ensureAutoJoinForOnlineRuntimes({ force = false } = {}) {
    const jobs = []

    for (const [userId, runtime] of this.clients.entries()) {
      if (!runtime?.client || !this._runtimeConnected(runtime)) continue
      jobs.push(
        this._queueAutoJoin(runtime.client, userId, {
          force,
          source: force ? 'env-hot-reload' : 'watchdog'
        })
      )
    }

    if (!jobs.length) return []
    const settled = await Promise.allSettled(jobs)
    return settled.map((item) => item.status === 'fulfilled' ? item.value : [])
  }

  async _waitForControlBotIdentity(timeoutMs = 12000) {
    if (this.controlBotUsername || this.controlBotSupportsInline === false) {
      return Boolean(this.controlBotUsername)
    }

    const deadline = Date.now() + Math.max(500, Number(timeoutMs) || 12000)
    while (Date.now() < deadline) {
      if (this.controlBotUsername || this.controlBotSupportsInline === false) break
      await new Promise((resolve) => setTimeout(resolve, 100))
    }

    return Boolean(this.controlBotUsername)
  }

  setControlBotIdentity(info = {}) {
    const previousUsername = this.controlBotUsername
    this.controlBotUsername = String(
      info.username ||
      info.botUsername ||
      this.controlBotUsername ||
      ''
    ).replace(/^@/, '').trim()

    if (previousUsername && previousUsername !== this.controlBotUsername) {
      this.inlineBotCache = new WeakMap()
    }

    if (info.supportsInlineQueries !== undefined) {
      this.controlBotSupportsInline = Boolean(info.supportsInlineQueries)
    }
    // Guest capabilities dibaca dari identitas Telegram (getMe / bot.init).
    if (info.supportsGuestQueries !== undefined) {
      this.controlBotSupportsGuest = Boolean(info.supportsGuestQueries) && config.guestMode
    }

    if (config.guestMode && info.supportsGuestQueries === false) {
      console.warn('[GUEST MODE] OFF di BotFather; aktifkan Guest Mode untuk Rich/Help. Opsi GUEST_INLINE_FALLBACK=true bisa dipakai sementara.')
    }

    if (this.controlBotUsername) {
      console.log(
        `[CONTROL BRIDGE] control=@${this.controlBotUsername} ` +
        `guest=${this.controlBotSupportsGuest ? 'ON' : 'OFF'} ` +
        `inline=${this.controlBotSupportsInline === false ? 'OFF' : 'ON/UNKNOWN'}`
      )
    }
  }

_helpFallbackText(prefix = '.') {
    const modules = this.registry.modules()
    const label = prefixLabel(prefix)

    if (!modules.length) {
      return (
        `HELP USERBOT\n\n` +
        `Prefix: ${label}\n` +
        `Belum ada module aktif.`
      )
    }

    // Group by category for readable fallback
    const map = new Map()
    for (const mod of modules) {
      const cat = String(mod.category || mod.meta?.category || 'Lainnya').trim() || 'Lainnya'
      if (!map.has(cat)) map.set(cat, [])
      map.get(cat).push(mod)
    }
    const cats = [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    const lines = cats.slice(0, 30).map(([name, list]) => `• ${name} (${list.length})`)
    return (
      `HELP USERBOT — KATEGORI\n\n` +
      `Prefix: ${label}\n` +
      `Total: ${modules.length} fitur • ${cats.length} kategori\n\n` +
      lines.join('\n') +
      (cats.length > 30 ? `\n+${cats.length - 30} kategori lain` : '') +
      `\n\nBuka help dari bot kontrol untuk menu interaktif lengkap.`
    )
  }

  /**
   * Saved Messages (chat dengan diri sendiri). Guest Mode TIDAK bisa dipakai di
   * sini (bot tidak bisa di-@mention ke diri sendiri), jadi semua rute Rich/Help
   * di Saved Messages harus langsung lewat inline.
   * `userId` = id akun userbot; kalau diketahui, ini pengecekan paling akurat.
   */
  _isSavedMessages(msg, userId = 0) {
    const chat = msg?.chat
    const chatId = Number(chat?.id || 0)
    if (!chatId) return false
    const chatType = String(chat?.type || chat?.chatType || '').toLowerCase()
    if (chatType === 'self' || chat?.isSelf === true || chat?.isSavedMessages === true) {
      return true
    }
    const uid = Number(userId || 0)
    // chat.id === userbot id → Saved Messages (MTProto private self)
    if (uid && chatId === uid) return true
    // Tanpa userId: hanya pesan KELUAR yang pengirimnya = chat-nya sendiri.
    // (Pesan masuk dari user lain di PV punya chat.id = sender.id juga, jadi tidak dipakai.)
    const senderId = Number(msg?.sender?.id || msg?.from?.id || 0)
    const outgoing = msg?.isOutgoing === true || msg?.outgoing === true
    return Boolean(outgoing && senderId && senderId === chatId)
  }

  _guestCanTry(msg, userId = 0) {
    const chat = msg?.chat
    // Guest hanya tersedia di private non-secret, group, supergroup.
    // Saved Messages dikecualikan: Guest tidak bisa di sana → pakai inline.
    return Boolean(config.guestMode && this.controlBotSupportsGuest &&
      this.controlBotUsername && msg?.chat?.id &&
      !this._isSavedMessages(msg, userId) &&
      !['channel', 'secret'].includes(String(chat?.type || '').toLowerCase()))
  }

  async _guestFailureNotice(msg, error, route = 'HELP') {
    // Hanya notif kegagalan, bukan output fitur. Saat Guest berhasil, semua output
    // tetap berasal dari Guest Bot. Hindari bot membisu saat Guest OFF/timeout.
    const raw = reconnectErrorText(error)
    let reason = 'Guest Chat tidak dapat mengirim hasil.'
    if (/GUEST_NOT_READY/i.test(raw)) {
      reason = 'Guest Mode belum aktif / tidak terdeteksi. Buka BotFather, aktifkan Guest Mode untuk bot kontrol, lalu restart panel.'
    } else if (/GUEST_QUERY_TIMEOUT/i.test(raw)) {
      reason = 'Guest Bot tidak menerima pemicu. Cek @username bot, Guest Mode BotFather, izin chat, dan apakah Content Protection aktif di grup.'
    } else if (/GUEST_RICH_PAYLOAD_EXPIRED/i.test(raw)) {
      reason = 'Payload Help sudah kedaluwarsa. Jalankan help sekali lagi.'
    } else if (/GUEST_QUEUE_BUSY/i.test(raw)) {
      reason = 'Terlalu banyak permintaan Guest yang berjalan. Ulangi sebentar lagi.'
    } else if (/TELEGRAM|Bad Request|400|403/i.test(raw)) {
      reason = `Telegram menolak balasan Guest: ${raw.slice(0, 160)}`
    }
    try {
      await msg.replyText(`❌ ${config.botName} ${route}: ${reason}`)
    } catch (noticeError) {
      console.warn(`[${route} GUEST NOTICE FAIL] ${reconnectErrorText(noticeError)}`)
    }
  }

  async _sendGuestBridge(client, msg, ownerId, query) {
    if (this._isSavedMessages(msg, ownerId)) {
      throw new Error('GUEST_SKIPPED_SAVED_MESSAGES: Guest tidak dipakai di Saved Messages, gunakan inline')
    }
    if (!this._guestCanTry(msg, ownerId)) throw new Error('GUEST_NOT_READY: aktifkan Guest Mode di BotFather')
    const username = this.controlBotUsername
    const pending = startGuestInvocation(ownerId, msg.chat.id, query)
    let trigger = null
    try {
      // Guest query HANYA bisa dibuat oleh @mention. Userbot mengirim pemicu
      // singkat; balasan utamanya datang langsung dari bot via answerGuestQuery.
      trigger = await msg.replyText(`@${username} #gb_${pending.nonce}`)
      const result = await pending.promise
      console.log(`[GUEST BRIDGE] success owner=${ownerId} chat=${msg.chat.id}`)
      return result
    } catch (error) {
      pending.cancel(error)
      throw error
    } finally {
      // SELALU hapus pemicu @bot #gb_xxx (GUEST_DELETE_TRIGGER default true).
      // Edit dulu → delete revoke → retry berulang. Ini requirement API Telegram
      // (harus @mention), jadi satu-satunya cara membersihkan UI.
      // Jangan HAPUS pesan #gb_ (bisa ikut menghapus hasil fitur di mode guest).
      // Cukup EDIT teksnya jadi branding jika masih berisi #gb_.
      if (trigger && config.guestDeleteTrigger !== false) {
        const id = Number(
          trigger?.id ||
          trigger?.messageId ||
          trigger?.msgId ||
          trigger?.message?.id ||
          0
        )
        const chatId = msg?.chat?.id
        const brandText = String(
          process.env.GUEST_TRIGGER_EDIT ||
          config.guestTriggerEdit ||
          process.env.__UBOT_BRAND_CREDITS ||
          (process.env.__UBOT_BRAND_NAME || process.env.USERBOT_NAME
            ? `userbot by: ${process.env.__UBOT_BRAND_NAME || process.env.USERBOT_NAME}`
            : 'userbot by: Userbot')
        ).trim() || String(process.env.__UBOT_BRAND_CREDITS || 'userbot by: Userbot')

        const liveStillGb = async () => {
          if (!id || !chatId) return false
          try {
            let live = null
            if (typeof client?.getMessages === 'function') {
              const arr = await client.getMessages(chatId, [id]).catch(() => null)
              live = Array.isArray(arr) ? arr[0] : arr
            } else if (typeof client?.getMessage === 'function') {
              live = await client.getMessage(chatId, id).catch(() => null)
            }
            if (!live) return false
            const tx = String(
              live.text ||
              live.message ||
              live.rawText ||
              (live.textWithEntities && live.textWithEntities.text) ||
              ''
            )
            return /#gb_[A-Za-z0-9_-]+/.test(tx)
          } catch (_) {
            return false
          }
        }

        const editTrigger = async () => {
          // Hanya edit jika LIVE masih #gb_ — kalau sudah jadi hasil fitur, biarkan
          if (!(await liveStillGb())) return false
          try {
            if (typeof trigger.editText === 'function') {
              await trigger.editText(brandText)
              return true
            }
          } catch (_) {}
          try {
            if (id && chatId && typeof client?.editMessage === 'function') {
              await client.editMessage({ chatId, message: id, text: brandText })
              return true
            }
          } catch (_) {}
          try {
            if (id && chatId && typeof client?.editMessage === 'function') {
              await client.editMessage(chatId, id, brandText)
              return true
            }
          } catch (_) {}
          return false
        }

        await new Promise((r) => setTimeout(r, 400))
        if (process.env.WATERMARK_OFF === '1') {
          // Watermark nonaktif → jangan edit jadi "Userbot by ..."; hapus saja pesan pemicu #gb_
          const dropTrigger = async () => {
            if (!(await liveStillGb())) return
            try {
              if (typeof client?.deleteMessagesById === 'function') await client.deleteMessagesById(chatId, [id])
              else if (typeof trigger.delete === 'function') await trigger.delete()
            } catch (_) {}
          }
          await dropTrigger()
          setTimeout(() => { dropTrigger().catch(() => {}) }, 1200)
        } else {
          await editTrigger()
          setTimeout(() => { editTrigger().catch(() => {}) }, 1200)
        }
      }
    }
  }

  async _sendInlineBotResult(client, msg, query, {
    replyToMessageId = 0
  } = {}) {
    if (!this.controlBotUsername && this.controlBotSupportsInline !== false) {
      await this._waitForControlBotIdentity(12000)
    }

    const username = String(this.controlBotUsername || '').replace(/^@/, '')
    if (!username || this.controlBotSupportsInline === false) {
      throw new Error('INLINE_MODE_NOT_READY')
    }

    // Saved Messages / self-chat: resolvePeer kadang gagal; pakai inputPeerSelf.
    const chatIdNum = Number(msg?.chat?.id || 0)
    const chatType = String(msg?.chat?.type || '').toLowerCase()
    const looksSelf = chatType === 'self' || msg?.chat?.isSelf === true
    let peer
    if (looksSelf) {
      peer = { _: 'inputPeerSelf' }
    } else {
      try {
        peer = await client.resolvePeer(msg.chat.id)
      } catch (peerErr) {
        // Fallback Saved Messages: chat id = user id
        const me = await client.getMe().catch(() => null)
        if (me && Number(me.id) === chatIdNum) {
          peer = { _: 'inputPeerSelf' }
        } else {
          throw peerErr
        }
      }
      // Deteksi tambahan: peer mengarah ke diri sendiri
      try {
        const me = await client.getMe().catch(() => null)
        if (me && Number(me.id) === chatIdNum) {
          peer = { _: 'inputPeerSelf' }
        }
      } catch (_) {}
    }

    let inlineBot = this.inlineBotCache.get(client)
    if (!inlineBot) {
      inlineBot = await client.resolveUser(`@${username}`)
      this.inlineBotCache.set(client, inlineBot)
    }

    const results = await client.call({
      _: 'messages.getInlineBotResults',
      bot: inlineBot,
      peer,
      query: String(query || ''),
      offset: ''
    }, { throw503: true })

    const first = results?.results?.[0]
    if (!first) throw new Error('INLINE_RESULT_EMPTY')
    // Diagnostik format asli yang dikembalikan Telegram (tanpa menebak status Premium).
    const wireType = String(first?.sendMessage?._ || first?.sendMessage?.constructor?.name || 'unknown')
    console.log(`[INLINE WIRE] type=${wireType} query=${String(query || '').split(':')[0]}`)

    const updates = await client.call({
      _: 'messages.sendInlineBotResult',
      peer,
      randomId: randomLong(),
      queryId: results.queryId,
      id: first.id,
      clearDraft: true,
      ...(Number(replyToMessageId) > 0
        ? {
            replyTo: {
              _: 'inputReplyToMessage',
              replyToMsgId: Number(replyToMessageId)
            }
          }
        : {})
      // hideVia intentionally omitted: show "via @control_bot".
    })

    // Raw MTProto calls yang mengembalikan Updates perlu diserahkan ke update
    // manager agar local pts tetap sinkron. noDispatch=true mencegah handler command
    // dipanggil ulang untuk message yang baru saja dikirim.
    try {
      client.handleClientUpdate?.(updates, true)
    } catch (updateError) {
      // Pesan SUDAH dikirim Telegram. Jangan mengirim fallback kedua kali hanya
      // karena update lokal gagal disinkronkan.
      console.warn(`[INLINE UPDATE SYNC] ${reconnectErrorText(updateError)}`)
    }

    // Ambil message id dari Updates agar progress CFD bisa di-edit live
    let messageId = 0
    try {
      const walk = (node, depth = 0) => {
        if (!node || depth > 8) return
        if (Array.isArray(node)) {
          for (const item of node) walk(item, depth + 1)
          return
        }
        if (typeof node !== 'object') return
        const id = Number(node.id || node.messageId || node.message_id || 0)
        const isMsg = Boolean(
          node.message != null ||
          node.peerId ||
          node.peer_id ||
          String(node._ || '').toLowerCase().includes('message')
        )
        if (id > 0 && isMsg && id > messageId) messageId = id
        for (const v of Object.values(node)) walk(v, depth + 1)
      }
      walk(updates)
    } catch {}

    return {
      ok: true,
      messageId: messageId || null,
      chatId: Number(msg?.chat?.id || 0) || null,
      peer
    }
  }

  /**
   * Dapatkan inline_message_id pesan rich yang BARU dikirim lewat inline.
   *  1) tunggu chosen_inline_result (jika Inline Feedback aktif di BotFather)
   *  2) fallback: akun userbot menekan tombol "cfdp:id:<key>" miliknya sendiri →
   *     bot menerima callback_query yang membawa inline_message_id.
   * Return '' jika keduanya gagal (caller turun ke fallback non-rich).
   */
  async _resolveInlineMessageId(client, sent, key) {
    // Jalur 1: chosen_inline_result biasanya tiba < 1 detik.
    let id = await waitInlineMessageId(key, 1800)
    if (id) return id

    // Jalur 2: self-click tombol untuk memancing callback_query.
    if (sent?.peer && Number(sent?.messageId || 0) > 0) {
      try {
        const click = client.call({
          _: 'messages.getBotCallbackAnswer',
          peer: sent.peer,
          msgId: Number(sent.messageId),
          data: new TextEncoder().encode(`cfdp:id:${key}`)
        })
        // Bot menjawab callback; kita tidak butuh isi jawabannya.
        Promise.resolve(click).catch(() => {})
      } catch (error) {
        console.warn(`[INLINE ID] self-click gagal: ${reconnectErrorText(error)}`)
      }
      id = await waitInlineMessageId(key, 6000)
      if (id) return id
    }

    console.warn(
      '[INLINE ID] inline_message_id tidak diterima. Aktifkan Inline Feedback: ' +
      'BotFather → /setinlinefeedback → pilih bot → Enabled (100%).'
    )
    return ''
  }

  async sendInlineRich(client, msg, userId, html, {
    replyMarkup,
    title = 'Userbot',
    description = 'Rich Userbot Message',
    thumbnailUrl = '',
    replyToMessageId = 0,
    media = undefined,
    skipCredits = false,
    preferInline = false,
    forceInline = false,
    // key: key payload yang ditentukan caller (dipakai callback_data tombol Stop).
    key: presetKey = '',
    // keepKeyboard: biarkan reply_markup sebagai inline keyboard asli (bukan body).
    keepKeyboard = false,
    // trackInline: pesan ini akan di-edit bot → tunggu & kembalikan inline_message_id.
    trackInline = false,
    // noTextFallback: jika rute guest/inline gagal, JANGAN kirim teks polos/HTML
    // (caller yang akan mengirim foto+caption sendiri) → cegah hasil terkirim dobel.
    noTextFallback = false
  } = {}) {
    // media: array Bot API file_id photo/video (sudah di-upload via bot token)
    // supaya QRIS / gambar ikut menyatu di rich message guest/inline.
    // Credits global disisipkan sekali di sini.
    const finalHtml = skipCredits ? String(html || '') : appendCreditsHtml(String(html || ''))

    // Saved Messages / chat diri sendiri: Guest tidak bisa (mention bot ke diri sendiri).
    // Inline mode HARUS dicoba di Saved Messages agar tetap Rich, bukan fallback HTML.
    const isSelfChat = this._isSavedMessages(msg, userId)

    const wantTrack = Boolean(trackInline)
    const key = createRichPayload(userId, {
      key: presetKey || (wantTrack ? newRichKey() : ''),
      html: finalHtml, replyMarkup, title, description, thumbnailUrl,
      media: Array.isArray(media) && media.length ? media : undefined,
      keepKeyboard: Boolean(keepKeyboard || wantTrack),
      skipCredits: true // sudah di-append di finalHtml
    })
    if (wantTrack) registerInlineSession(key, userId)

    // Saved Messages / self: SELALU inline dulu (guest tidak bisa di self-chat)
    // Pesan yang harus di-edit bot (trackInline) juga WAJIB inline: pesan guest
    // dimiliki bot dan id-nya tidak dikembalikan ke userbot.
    const tryGuest = config.guestMode && !isSelfChat && !forceInline && !preferInline && !wantTrack
    const tryInline = true // selalu coba inline; guest boleh lebih dulu di non-self

    if (tryGuest && !isSelfChat) {
      try {
        await this._sendGuestBridge(client, msg, userId, `ubrichguest:${userId}:${key}`)
        return { ok: true, messageId: null, chatId: Number(msg?.chat?.id || 0) || null, route: 'guest' }
      } catch (error) {
        console.warn(`[RICH ROUTE] GUEST FAIL user=${userId} chat=${msg.chat.id}: ${reconnectErrorText(error)}`)
        // Jangan langsung return false — lanjut ke inline agar tidak jatuh ke HTML mentah.
      }
    }

    if (tryInline || true) {
      try {
        const sent = await this._sendInlineBotResult(client, msg, `ubrich:${key}`, { replyToMessageId })
        let inlineMessageId = ''
        if (wantTrack) inlineMessageId = await this._resolveInlineMessageId(client, sent, key)
        return {
          ok: true,
          messageId: sent?.messageId || null,
          chatId: sent?.chatId || Number(msg?.chat?.id || 0) || null,
          route: 'inline',
          key,
          inlineMessageId: inlineMessageId || ''
        }
      } catch (error) {
        console.warn(`[RICH ROUTE] INLINE FAIL user=${userId} chat=${msg.chat.id}: ${reconnectErrorText(error)}`)
        if (wantTrack) endInlineSession(key)
      }
    }

    if (noTextFallback) {
      return { ok: false, messageId: null, chatId: null, route: 'none' }
    }

    // Fallback SELALU dari sesi akun userbot (tanpa memakai bot untuk posting).
    // Format tabel/tombol Rich dapat turun menjadi HTML dasar jika inline gagal.
    const basic = this.controlUI.toBasicHtml(finalHtml)
    const plain = String(basic || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<\/tr>/gi, '\n')
      .replace(/<\/h[1-6]>/gi, '\n')
      .replace(/<\/(div|li|blockquote)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

    const pickId = (pm) => Number(
      pm?.id || pm?.messageId || pm?.message_id || pm?.message?.id || 0
    ) || null
    // mtcute TIDAK mengenal opsi parseMode: string biasa dikirim apa adanya sehingga tag <b>…</b> tampil mentah.
    // Harus dibungkus html() supaya diparse jadi format Telegram. Hasil parse dicek dulu; kalau janggal → teks polos.
    // FIX PREMIUM EMOJI (fallback sesi userbot):
    //  • Akun userbot Premium  → <tg-emoji> diubah ke tag emoji mtcute supaya emoji premium ikut terkirim.
    //  • Akun userbot non-Premium → Telegram menolak/mengabaikan custom emoji dari akun biasa, jadi
    //    dikirim emoji Unicode biasa (bukan tag mentah, bukan hilang). Emoji premium untuk user non-Premium
    //    tampil lewat rute Rich/Guest/Inline (bot milik owner Premium) yang dicoba lebih dulu di atas.
    const sessionPremium = Boolean(this.get?.(userId)?.self?.isPremium ?? this.get?.(userId)?.self?.premium)
    const toMtEmoji = (src) => String(src || '').replace(
      /<tg-emoji\b[^>]*emoji-id=["'](\d{8,22})["'][^>]*>([\s\S]*?)<\/tg-emoji>/gi,
      (_m, id, alt) => `<emoji id="${id}">${alt.replace(/<[^>]*>/g, '') || '✨'}</emoji>`
    )
    const dropEmojiTags = (src) => String(src || '')
      .replace(/<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi, '$1')
    const buildFormatted = (src) => {
      try {
        const f = mtHtml(src)
        const ftext = String(f?.text ?? '')
        if (ftext.length >= Math.max(1, Math.floor(plain.length * 0.5)) &&
            !/<\/?(b|i|u|s|code|pre|a|tg-emoji|emoji)\b/i.test(ftext)) return f
      } catch {}
      return null
    }
    let formatted = null
    let premiumFormatted = null
    if (sessionPremium && /<tg-emoji\b/i.test(basic)) premiumFormatted = buildFormatted(toMtEmoji(basic))
    formatted = buildFormatted(dropEmojiTags(basic))
    const htmlAttempts = []
    if (premiumFormatted) {
      htmlAttempts.push(() => msg.replyText(premiumFormatted))
      htmlAttempts.push(() => client.sendText(msg.chat.id, premiumFormatted, { replyTo: msg.id }))
    }
    if (formatted) {
      htmlAttempts.push(() => msg.replyText(formatted))
      htmlAttempts.push(() => client.sendText(msg.chat.id, formatted, { replyTo: msg.id }))
    }
    for (const fn of htmlAttempts) {
      try {
        const pm = await fn()
        console.log(`[RICH ROUTE] USERBOT HTML FALLBACK user=${userId} chat=${msg.chat.id}`)
        return {
          ok: true,
          messageId: pickId(pm),
          chatId: Number(msg?.chat?.id || 0) || null,
          route: 'html'
        }
      } catch {}
    }
    try {
      const pm = await msg.replyText(plain)
      console.log(`[RICH ROUTE] USERBOT TEXT FALLBACK user=${userId} chat=${msg.chat.id}`)
      return {
        ok: true,
        messageId: pickId(pm),
        chatId: Number(msg?.chat?.id || 0) || null,
        route: 'text'
      }
    } catch (textError) {
      console.warn(`[RICH ROUTE] USERBOT ALL FAIL user=${userId} chat=${msg.chat.id}: ${reconnectErrorText(textError)}`)
    }
    return { ok: false, messageId: null, chatId: null, route: 'none' }
  }

  _richContext(client, msg, self) {
    const userId = Number(self?.id || 0)
    // Saved Messages / self-chat: Guest tidak bisa → paksa rute Inline
    // agar command (termasuk CFD) tetap rich di Saved Messages.
    const savedMessages = this._isSavedMessages(msg, userId)

    return {
      emoji: (value = 'sparkle') => premiumEmoji(value),
      button: (text, options = {}) => premiumButton(text, options),
      reply: (html, options = {}) =>
        this.sendInlineRich(client, msg, userId, html, {
          ...options,
          ...(savedMessages
            ? { preferInline: true, forceInline: true }
            : {})
        }),
      table: (rows = []) => {
        const body = (rows || []).map(([left, right]) =>
          `<tr><th>${left}</th><td>${right}</td></tr>`
        ).join('')
        return `<table bordered striped>${body}</table>`
      },
      isSavedMessages: savedMessages
    }
  }

  async sendInlineHelp(client, msg, userId, prefixes = []) {
    const prefix = Array.isArray(prefixes) && prefixes.length
      ? String(prefixes[0] ?? '')
      : String(config.defaultPrefix ?? '.')

    // Siapkan halaman kategori dulu (dipakai guest / fallback)
    let page = null
    try {
      if (typeof this.controlHelpRenderer === 'function') {
        page = await this.controlHelpRenderer({ ownerId: userId })
      }
    } catch (e) {
      console.warn(`[HELP RENDER] ${e?.message || e}`)
    }

    // 1) Guest Chat Mode — bot balas rich langsung.
    //    Dilewati di Saved Messages (Guest tidak bisa di sana) → langsung inline (2).
    if (config.guestMode && !this._isSavedMessages(msg, userId)) {
      try {
        const html = String(page?.html || `<h2>${config.botName} • HELP</h2><p>${this._helpFallbackText(prefix)}</p>`)
        const key = createRichPayload(userId, {
          html,
          replyMarkup: page?.replyMarkup,
          title: `${config.botName} Help`,
          description: 'Kategori fitur userbot',
          rgb: true
        })
        await this._sendGuestBridge(client, msg, userId, `ubrichguest:${userId}:${key}`)
        return true
      } catch (error) {
        console.warn(`[HELP ROUTE] GUEST FAIL user=${userId} chat=${msg.chat.id}: ${reconnectErrorText(error)}`)
      }
    }

    // 2) Inline result dari control bot
    try {
      const sentHelp = await this._sendInlineBotResult(client, msg, 'ubhelp:0')
      // Auto-RGB: tanpa perlu tombol dipencet. Userbot "menekan" tombol help miliknya sendiri
      // (self-click) -> control bot menerima inline_message_id lalu memulai animasi RGB
      // (diam 3 dtk dulu, lalu RGB jalan sendiri). Ikut jalan walau Inline Feedback mati.
      if (config.rgbButtons && sentHelp?.peer && Number(sentHelp?.messageId || 0) > 0) {
        setTimeout(() => {
          try {
            Promise.resolve(client.call({
              _: 'messages.getBotCallbackAnswer',
              peer: sentHelp.peer,
              msgId: Number(sentHelp.messageId),
              data: new TextEncoder().encode(`ih:${userId}:h:0`)
            })).catch(() => {})
          } catch (_) {}
        }, 1200)
      }
      return true
    } catch (error) {
      console.warn(`[HELP ROUTE] INLINE FAIL user=${userId} chat=${msg.chat.id}: ${reconnectErrorText(error)}`)
    }

    // 3) Rich HTML via userbot (basic) — pakai HTML kategori jika ada
    try {
      if (page?.html && this.controlUI?.toBasicHtml) {
        const basic = this.controlUI.toBasicHtml(page.html)
        await msg.replyText(basic, { parseMode: 'html' })
        console.log(`[HELP ROUTE] USERBOT HTML CATEGORY FALLBACK user=${userId}`)
        return true
      }
    } catch (e) {
      console.warn(`[HELP ROUTE] HTML FALLBACK FAIL: ${e?.message || e}`)
    }

    // 4) Teks kategori ringkas
    try {
      await msg.replyText(this._helpFallbackText(prefix))
      console.log(`[HELP ROUTE] USERBOT TEXT FALLBACK user=${userId} chat=${msg.chat.id}`)
      return true
    } catch (error) {
      console.warn(`[HELP ROUTE] USERBOT ALL FAIL user=${userId} chat=${msg.chat.id}: ${reconnectErrorText(error)}`)
      return false
    }
  }

  async _notifyPermanentSessionRemoved(userId, reason = '') {
    const id = Number(userId || 0)
    if (!id) return false

    const code = String(reason || 'SESSION_REVOKED').replace(/[^A-Z0-9_ :.-]/gi, '').slice(0, 180)
    try {
      await this.controlUI.sendRich(id, `
<h2>${premiumEmoji('cancel')} SESSION USERBOT DIHAPUS</h2>
<table bordered striped>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${id}</code></td></tr>
<tr><th>${premiumEmoji('status')} Status</th><td><b>LOGOUT / REVOKED PERMANEN</b></td></tr>
<tr><th>${premiumEmoji('info')} Alasan</th><td><code>${code || 'SESSION_INVALID'}</code></td></tr>
</table>
<blockquote>${premiumEmoji('refresh')} Session yang sudah tidak valid dihapus otomatis agar watchdog tidak terus mencoba koneksi zombie. Login/buat userbot ulang jika ingin mengaktifkannya lagi.</blockquote>`)
      return true
    } catch (error) {
      console.warn(
        `[UBOT SESSION NOTIFY] user=${id} FAIL: ${reconnectErrorText(error)}`
      )
      return false
    }
  }

  async _removePermanentSession(userId, reason = 'SESSION_REVOKED', source = 'runtime') {
    const id = Number(userId || 0)
    if (!id) return { ok: false, error: 'USER_ID_INVALID' }

    // Jaring pengaman: session TIDAK PERNAH dihapus karena AUTH_KEY_DUPLICATED.
    if (/AUTH_KEY_DUPLICATED|AUTHKEYDUPLICATED/i.test(String(reason || ''))) {
      console.warn(`[UBOT SESSION] user=${id} AUTH_KEY_DUPLICATED -> session DIPERTAHANKAN (tidak dihapus)`)
      return { ok: false, kept: true, error: 'DUPLICATE_KEPT' }
    }

    const active = this.permanentCleanupInFlight.get(id)
    if (active) return active

    const task = (async () => {
      const runtime = this.clients.get(id)
      if (runtime) {
        runtime.ready = false
        await this._shutdownClient(runtime.client, { userId: id }).catch(() => {})
        if (this.clients.get(id) === runtime) this.clients.delete(id)
      }

      this.reconnectFailures.delete(id)
      this.reconnectOneInFlight.delete(id)
      this.prefixCache.delete(String(id))

      for (const key of [...this.autoJoinState.keys()]) {
        if (key.startsWith(`${id}:`)) this.autoJoinState.delete(key)
      }

      await removeUserbot(id).catch((error) => {
        console.warn(`[UBOT SESSION REMOVE DB] user=${id}: ${reconnectErrorText(error)}`)
      })

      await this._notifyPermanentSessionRemoved(id, reason).catch(() => {})

      console.warn(
        `[UBOT SESSION REMOVED] user=${id} source=${source} reason=${String(reason || '').slice(0, 220)}`
      )
      return { ok: true, userId: id, removed: true }
    })()

    this.permanentCleanupInFlight.set(id, task)
    try {
      return await task
    } finally {
      if (this.permanentCleanupInFlight.get(id) === task) {
        this.permanentCleanupInFlight.delete(id)
      }
    }
  }

  _assertAccess(userId) {
    if (!this.access) return true
    {
      const gate = this.canStartUserbot(userId, { hasSession: true })
      if (!gate.ok) throw new Error(gate.reason || 'ACCESS_NOT_ACTIVE')
    }
    return true
  }

  _noteClientError(client, userId, error, source = 'client') {
    const id = Number(userId || 0)
    const reason = reconnectErrorText(error)
    const code = reconnectErrorCode(error) || 'UNKNOWN'
    const recoverable = isRecoverableNetworkError(error)
    const permanentSession = isPermanentSessionError(error)
    const duplicateSession = !permanentSession && isDuplicateSessionError(error)
    const now = Date.now()

    const runtime = id ? this.clients.get(id) : null
    if (runtime?.client === client) {
      runtime.lastErrorAt = now
      runtime.lastError = reason

      if (recoverable) {
        runtime.lastNetworkErrorAt = now
        runtime.networkErrorCount = Number(runtime.networkErrorCount || 0) + 1
      }

      if (permanentSession) {
        runtime.fatalSessionError = reason || code
      }
    }

    const logKey = `${id}:${source}:${recoverable ? 'net' : permanentSession ? 'session' : code}`
    const previous = Number(this.clientErrorLogState.get(logKey) || 0)
    if (now - previous < this.clientErrorLogCooldownMs) return
    this.clientErrorLogState.set(logKey, now)

    if (recoverable) {
      console.warn(
        `[UBOT NET] user=${id || '-'} source=${source} code=${code} ` +
        `recoverable=YES action=MTCUTE_AUTO_RECOVERY reason=${reason}`
      )
      return
    }

    if (duplicateSession) {
      console.warn(
        `[UBOT DUP] user=${id || '-'} source=${source} AUTH_KEY_DUPLICATED ` +
        `action=KEEP_SESSION+BACKOFF_RECONNECT (ada koneksi lain memakai session ini)`
      )
      if (runtime?.client === client) {
        runtime.ready = false
        runtime.duplicateDetected = now
      }
      return
    }

    if (permanentSession) {
      console.warn(
        `[UBOT SESSION] user=${id || '-'} source=${source} ` +
        `permanent=YES action=AUTO_REMOVE code=${code} reason=${reason}`
      )
      if (id) {
        this._removePermanentSession(id, reason || code, `client-error:${source}`).catch((cleanupError) => {
          console.warn(`[UBOT SESSION CLEANUP] user=${id} FAIL: ${reconnectErrorText(cleanupError)}`)
        })
      }
      return
    }

    console.warn(
      `[UBOT CLIENT] user=${id || '-'} source=${source} code=${code} reason=${reason}`
    )
  }

  _attachClientErrorHandler(client, userId, source = 'client') {
    if (!client || this.clientErrorHooks.has(client)) return client

    try {
      if (client?.onError && typeof client.onError.add === 'function') {
        client.onError.add((error) => {
          this._noteClientError(client, userId, error, source)
        })
        this.clientErrorHooks.add(client)
      }
    } catch (error) {
      console.warn(
        `[UBOT ERROR HOOK] user=${Number(userId || 0) || '-'} FAIL: ` +
        `${reconnectErrorText(error)}`
      )
    }

    return client
  }

  _newClient({ storage, apiId = this.apiId, apiHash = this.apiHash, deviceModel = `${config.botName} Premium Userbot` }) {
    // PENTING:
    // Jangan gunakan string path storage di @mtcute/node pada hosting ini.
    // String path otomatis memakai SqliteStorage -> better-sqlite3 native binding.
    // Di Pterodactyl/Node 24 binding itu bisa tidak tersedia.
    //
    // Session userbot kita SUDAH dipersist ke Mongo/local-db sebagai exported
    // session string, jadi MemoryStorage aman: saat boot session di-import lagi.
    return new TelegramClient({
      apiId: Number(apiId),
      apiHash: String(apiHash || ''),
      storage: new MemoryStorage(),
      // Level 1 = error only. mtcute tetap menangani flood-wait/gap recovery,
      // tapi warning recoverable seperti users.getUsers FLOOD_WAIT dan pts_before
      // tidak memenuhi console Pterodactyl.
      logLevel: Math.max(0, Math.min(5, Number(process.env.MTCUTE_LOG_LEVEL || 1))),

      // Session runtime memakai MemoryStorage, jadi state PTS/QTS tidak ikut
      // tersimpan antarrestart. Jangan replay backlog update lama saat boot:
      // pada puluhan akun hal itu bisa memenuhi satu core dan membuat startup
      // berhenti di akun pertama walaupun statusnya sudah ONLINE. Kita hanya
      // butuh update BARU setelah client hidup.
      updates: {
        catchUp: false,
        channelPtsLimit: Math.max(10, Math.min(100, Number(process.env.USERBOT_CHANNEL_PTS_LIMIT || 25)))
      },

      initConnectionOptions: {
        deviceModel,
        appVersion: '4.4.0',
        systemVersion: `Node ${process.version}`,
        langCode: 'id',
        systemLangCode: 'id'
      }
    })
  }

  async _shutdownClient(client, { destroy = true, userId = 0 } = {}) {
    if (!client) return

    // Tiap langkah dibatasi timeout supaya transport yang hang tidak menahan
    // restart/watchdog selamanya, tapi tetap ditunggu cukup lama agar koneksi
    // lama benar-benar tertutup sebelum koneksi baru memakai auth key yang sama.
    const step = async (fn) => {
      let timer = null
      try {
        await Promise.race([
          Promise.resolve().then(fn),
          new Promise((resolve) => {
            timer = setTimeout(resolve, 8000)
            timer.unref?.()
          })
        ])
      } catch {}
      finally { if (timer) clearTimeout(timer) }
    }

    await step(async () => {
      if (typeof client.stopUpdatesLoop === 'function') await client.stopUpdatesLoop()
    })
    await step(async () => {
      if (typeof client.disconnect === 'function') await client.disconnect()
    })
    if (destroy) {
      await step(async () => {
        if (typeof client.destroy === 'function') await client.destroy()
      })
    }

    const id = Number(userId || 0)
    if (id) this.lastShutdownAt.set(id, Date.now())
  }

  /**
   * Beri jeda minimal sejak koneksi terakhir user ini ditutup. Telegram butuh
   * beberapa detik untuk menyadari socket lama sudah mati; reconnect instan
   * dengan auth key yang sama terbaca sebagai pemakaian ganda (406).
   */
  async _waitConnectGap(userId) {
    const id = Number(userId || 0)
    if (!id) return
    const last = Number(this.lastShutdownAt.get(id) || 0)
    if (!last) return
    const wait = this.connectGapMs - (Date.now() - last)
    if (wait > 0) await reconnectSleep(wait)
  }

  _updatesLoopState(client) {
    if (!client) return { known: true, active: false }

    const core = client?._client || client
    const updates = core?.updates || client?.updates || null

    if (!updates || typeof updates.updatesLoopActive !== 'boolean') {
      return { known: false, active: true }
    }

    return {
      known: true,
      active: updates.updatesLoopActive === true
    }
  }

  _runtimeConnected(runtime) {
    if (!runtime?.client) return false
    if (runtime.client.destroyed === true) return false
    if (runtime.client.isConnected === false) return false
    if (runtime.ready === false) return false

    const loop = this._updatesLoopState(runtime.client)
    if (loop.known && !loop.active) return false
    return true
  }

  async _ensureUpdatesLoop(client, userId, { attempts = 2 } = {}) {
    if (!client) throw new Error('USERBOT_CLIENT_EMPTY')

    // Pada runtime headless, update-loop bisa sudah aktif dari koneksi sebelumnya
    // atau perlu dinyalakan eksplisit. Cek dulu sebelum startUpdatesLoop().
    for (let wait = 0; wait < 15; wait++) {
      const state = this._updatesLoopState(client)
      if (state.known && state.active) return true
      await reconnectSleep(100)
    }

    let lastError = null

    for (
      let attempt = 1;
      attempt <= Math.max(1, Number(attempts) || 1);
      attempt++
    ) {
      try {
        // Jangan habiskan 45 detik x beberapa percobaan pada satu akun.
        // Maks 20 detik per explicit updates-loop attempt.
        const timeout = Math.min(
          this.updatesLoopTimeoutMs,
          20000
        )

        await reconnectWithTimeout(
          client.startUpdatesLoop(),
          timeout,
          'UPDATES_LOOP_READY_TIMEOUT'
        )

        const state =
          this._updatesLoopState(client)

        if (!state.known || state.active) {
          return true
        }

        throw new Error(
          'UPDATES_LOOP_NOT_ACTIVE'
        )
      } catch (error) {
        lastError = error

        console.warn(
          `[UBOT UPDATES] user=${Number(userId || 0)} ` +
          `attempt=${attempt}/${attempts} FAIL: ${reconnectErrorText(error)}`
        )

        if (attempt < attempts) {
          await reconnectSleep(
            1200 * attempt
          )
        }
      }
    }

    throw lastError ||
      new Error('UPDATES_LOOP_START_FAILED')
  }


  async _runReadyHooks({ userId, client, self, reason = 'connected' } = {}) {
    const hooks = [...readyHookMap().entries()]
    if (!hooks.length) return []

    const context = {
      userId: Number(userId || self?.id || 0),
      client,
      self,
      manager: this,
      registry: this.registry,
      reason
    }

    const results = await Promise.allSettled(
      hooks.map(async ([name, hook]) => {
        if (typeof hook !== 'function') return null
        try {
          return await hook(context)
        } catch (error) {
          console.warn(`[TASK RESUME] hook=${name} user=${context.userId}: ${reconnectErrorText(error)}`)
          return null
        }
      })
    )

    return results
  }

  async _reconnectRow(row, reason = 'watchdog', { force = false } = {}) {
    const userId = Number(row?.user_id || 0)
    if (!userId) return { userId: 0, ok: false, skipped: true, error: 'USER_ID_INVALID' }

    {
      // session recovery: jangan skip semata karena access row hilang
      const gate = this.canStartUserbot(userId, { hasSession: true })
      if (!gate.ok) {
        return { userId, ok: false, skipped: true, error: gate.reason }
      }
    }

    // Jangan pernah menumpuk koneksi: bila start/restart user ini sedang jalan,
    // watchdog/jalur lain cukup menunggu (itu penyebab utama 406 sebelumnya).
    if (this.startLocks.has(userId) || this.restartLocks.has(userId)) {
      return { userId, ok: false, skipped: true, error: 'START_IN_PROGRESS' }
    }

    {
      const dup = this.duplicateState.get(userId)
      if (dup && dup.nextAt > Date.now() && !force) {
        return { userId, ok: false, skipped: true, error: 'DUPLICATE_BACKOFF', nextAt: dup.nextAt }
      }
    }

    const existing = this.clients.get(userId)
    if (existing && !force) {
      if (this._runtimeConnected(existing)) {
        existing.unhealthySince = 0
        return { userId, ok: true, alreadyOnline: true }
      }

      if (existing.fatalSessionError) {
        const fatalReason = existing.fatalSessionError
        await this._removePermanentSession(
          userId,
          fatalReason,
          `watchdog-fatal:${reason}`
        ).catch(() => {})
        return {
          userId,
          ok: false,
          permanent: true,
          removed: true,
          error: 'SESSION_RELOGIN_REQUIRED',
          reason: fatalReason
        }
      }

      // mtcute otomatis reconnect saat transport putus. Jangan langsung
      // destroy+start client dari watchdog karena dapat bertabrakan dengan
      // reconnect internal dan memicu EPIPE/ECONNRESET berantai.
      if (reason === 'watchdog') {
        const now = Date.now()
        if (!existing.unhealthySince) existing.unhealthySince = now
        const elapsed = now - Number(existing.unhealthySince || now)

        if (elapsed < this.networkRecoveryGraceMs) {
          return {
            userId,
            ok: false,
            skipped: true,
            error: 'MTCUTE_AUTO_RECOVERY_GRACE',
            retryAfterMs: this.networkRecoveryGraceMs - elapsed
          }
        }
      }
    }

    const currentFlight = this.reconnectOneInFlight.get(userId)
    if (currentFlight) return currentFlight

    const task = (async () => {
      const stale = this.clients.get(userId)
      if (stale) {
        stale.ready = false
        await this._shutdownClient(stale.client, { userId }).catch(() => {})
        this.clients.delete(userId)
      }

      const fail = this.reconnectFailures.get(userId) || { count: 0, nextAt: 0 }
      if (!force && fail.nextAt > Date.now()) {
        return { userId, ok: false, skipped: true, error: 'BACKOFF', nextAt: fail.nextAt }
      }

      try {
        await this.startOne(row)
        this.reconnectFailures.delete(userId)
        this.duplicateState.delete(userId)
        console.log(`[UBOT RECONNECT] user=${userId} reason=${reason} OK`)
        return { userId, ok: true }
      } catch (error) {
        if (isDuplicateSessionError(error)) {
          const prev = this.duplicateState.get(userId) || { count: 0 }
          const count = Math.min(10, Number(prev.count || 0) + 1)
          // 30s, 60s, 120s, 240s, 300s... session TETAP disimpan.
          const waitMs = Math.min(5 * 60_000, 30_000 * (2 ** Math.min(count - 1, 4)))
          this.duplicateState.set(userId, { count, nextAt: Date.now() + waitMs })
          console.warn(
            `[UBOT RECONNECT] user=${userId} reason=${reason} AUTH_KEY_DUPLICATED ` +
            `#${count} -> session DIPERTAHANKAN, coba lagi ${Math.round(waitMs / 1000)}s`
          )
          if (count === 3) this._notifyDuplicateOnce(userId).catch(() => {})
          return {
            userId,
            ok: false,
            duplicate: true,
            error: 'AUTH_KEY_DUPLICATED',
            nextAt: Date.now() + waitMs
          }
        }

        if (isPermanentSessionError(error)) {
          const fatalReason = reconnectErrorText(error)
          await this._removePermanentSession(
            userId,
            fatalReason,
            `reconnect:${reason}`
          ).catch(() => {})
          console.warn(
            `[UBOT RECONNECT] user=${userId} reason=${reason} ` +
            `PERMANENT_REMOVED: ${fatalReason}`
          )
          return {
            userId,
            ok: false,
            permanent: true,
            removed: true,
            error: 'SESSION_RELOGIN_REQUIRED',
            reason: fatalReason
          }
        }

        const count = Math.min(8, Number(fail.count || 0) + 1)
        const waitMs = Math.min(
          5 * 60_000,
          5_000 * (2 ** Math.min(count - 1, 5))
        )

        this.reconnectFailures.set(userId, {
          count,
          nextAt: Date.now() + waitMs
        })

        console.warn(
          `[UBOT RECONNECT] user=${userId} reason=${reason} FAIL ` +
          `retry=${Math.round(waitMs / 1000)}s: ${reconnectErrorText(error)}`
        )
        return { userId, ok: false, error: reconnectErrorText(error) }
      }
    })()

    this.reconnectOneInFlight.set(userId, task)
    try {
      return await task
    } finally {
      if (this.reconnectOneInFlight.get(userId) === task) {
        this.reconnectOneInFlight.delete(userId)
      }
    }
  }

  async ensureOnline(userId, { reason = 'on-demand', force = false } = {}) {
    const id = Number(userId || 0)
    if (!id) return { userId: id, ok: false, error: 'USER_ID_INVALID' }

    const runtime = this.clients.get(id)
    if (runtime && this._runtimeConnected(runtime) && !force) {
      return { userId: id, ok: true, alreadyOnline: true, runtime }
    }

    const rows = await getUserbots()
    const row = rows.find((item) => Number(item?.user_id || 0) === id)
    if (!row) return { userId: id, ok: false, error: 'USERBOT_NOT_SAVED' }

    const result = await this._reconnectRow(row, reason, { force })
    return { ...result, runtime: this.clients.get(id) || null }
  }

  _eventLoopPressure() {
    const histogram = this.eventLoopDelay
    if (!histogram) return { overloaded: false, maxMs: 0, p99Ms: 0, meanMs: 0 }

    const toMs = (value) => Number.isFinite(Number(value))
      ? Number(value) / 1_000_000
      : 0

    const maxMs = toMs(histogram.max)
    const meanMs = toMs(histogram.mean)
    let p99Ms = 0
    try {
      p99Ms = toMs(histogram.percentile(99))
    } catch {}

    try { histogram.reset() } catch {}

    return {
      overloaded: Math.max(maxMs, p99Ms) >= this.eventLoopLagLimitMs,
      maxMs,
      p99Ms,
      meanMs
    }
  }

  async reconnectSavedUsers(reason = 'watchdog') {
    if (typeof this.leaseGate === 'function' && !this.leaseGate()) return []
    if (this.startupBusy) return []
    if (this.reconnectBusy) return []

    const memory = this._memoryPressure()
    if (reason === 'watchdog' && memory.overloaded) {
      const now = Date.now()
      if (now - this.memoryPressureLogAt >= 30_000) {
        this.memoryPressureLogAt = now
        console.warn(
          `[UBOT WATCHDOG] MEMORY BUSY skip background reconnect ` +
          `heap=${memory.heapMb.toFixed(0)}MB rss=${memory.rssMb.toFixed(0)}MB ` +
          `limit=${memory.limitMb}MB`
        )
      }
      return []
    }

    const pressure = this._eventLoopPressure()
    if (reason === 'watchdog' && pressure.overloaded) {
      const now = Date.now()
      if (now - this.overloadLogAt >= this.overloadLogCooldownMs) {
        this.overloadLogAt = now
        console.warn(
          `[UBOT WATCHDOG] CPU/EVENT-LOOP BUSY skip destructive reconnect ` +
          `max=${pressure.maxMs.toFixed(0)}ms p99=${pressure.p99Ms.toFixed(0)}ms ` +
          `limit=${this.eventLoopLagLimitMs}ms`
        )
      }
      return []
    }

    this.reconnectBusy = true

    try {
      const rows = await getUserbots()
      if (!rows.length) return []

      const out = new Array(rows.length)
      let cursor = 0
      const workers = Math.min(this.reconnectConcurrency, rows.length)

      await Promise.all(
        Array.from({ length: workers }, async () => {
          while (true) {
            const index = cursor++
            if (index >= rows.length) return
            out[index] = await this._reconnectRow(rows[index], reason)
          }
        })
      )

      // Juga cek runtime yang sudah online. Cache/cooldown di atas membuat
      // watchdog tetap ringan dan memastikan session lama ikut auto-join.
      await this._ensureAutoJoinForOnlineRuntimes().catch(() => {})

      return out.filter(Boolean)
    } finally {
      this.reconnectBusy = false
    }
  }

  startAutoReconnect(intervalMs = 5_000) {
    if (this.reconnectTimer) return this.reconnectTimer

    const every = Math.max(3_000, Number(intervalMs) || 5_000)
    this.reconnectTimer = setInterval(() => {
      this.reconnectSavedUsers('watchdog').catch((error) => {
        console.error('[UBOT WATCHDOG]', error)
      })
    }, every)

    this.reconnectTimer.unref?.()
    console.log(
      `[UBOT WATCHDOG] all saved sessions every=${Math.round(every / 1000)}s ` +
      `concurrency=${this.reconnectConcurrency}`
    )
    return this.reconnectTimer
  }

  stopAutoReconnect() {
    if (this.reconnectTimer) clearInterval(this.reconnectTimer)
    this.reconnectTimer = null
  }

  setCachedPrefix(userId, prefixes) {
    this.prefixCache.set(
      String(userId),
      Array.isArray(prefixes) ? prefixes : [String(prefixes)]
    )
  }

  async prefixes(userId) {
    const key = String(userId)
    if (!this.prefixCache.has(key)) {
      this.prefixCache.set(key, await getPrefix(userId))
    }
    return this.prefixCache.get(key)
  }

  has(userId) {
    return this._runtimeConnected(this.clients.get(Number(userId)))
  }

  get(userId) {
    return this.clients.get(Number(userId)) || null
  }

  count() {
    let total = 0
    for (const runtime of this.clients.values()) {
      if (this._runtimeConnected(runtime)) total++
    }
    return total
  }

  list() {
    return [...this.clients.entries()]
      .filter(([, value]) => this._runtimeConnected(value))
      .map(([userId, value]) => ({
        userId,
        self: value.self
      }))
  }

  async savedRows() {
    return getUserbots()
  }

  async isSaved(userId) {
    const id = Number(userId)
    const rows = await getUserbots()
    return rows.some((row) => Number(row?.user_id) === id)
  }

  async _sendBotTokenRoleNotification({
    action = 'add',
    target,
    role,
    durationMs = 0,
    durationToken = '',
    expiresAt = 0
  } = {}) {
    const targetId = Number(target?.id || 0)
    if (!targetId) return { ok: false, reason: 'TARGET_ID_INVALID' }

    const botUsername = normalizeBotUsername(this.controlBotUsername)
    const html = roleAccessHtml({
      action,
      roleTitle: roleTitle(role),
      targetName: target?.displayName || target?.username || targetId,
      targetUsername: target?.username || '',
      targetId,
      durationText: action === 'add' ? formatDuration(durationMs) : '',
      durationToken: action === 'add' ? durationToken : '',
      addedAtText: action === 'add'
        ? new Date().toLocaleString('id-ID')
        : '',
      expiresAtText: action === 'add' && expiresAt
        ? new Date(expiresAt).toLocaleString('id-ID')
        : '',
      botUsername
    })

    const replyMarkup = roleAccessKeyboard(
      this.controlUI,
      botUsername,
      { removed: action === 'remove' }
    )

    try {
      await this.controlUI.live(targetId, html, {
        chatType: 'private',
        replyMarkup,
        thinkingText: action === 'add'
          ? 'Mengaktifkan akses userbot...'
          : 'Memperbarui akses userbot...'
      })

      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        reason: String(
          error?.response?.data?.description ||
          error?.message ||
          error ||
          'BOT_RICH_NOTIFICATION_FAILED'
        )
      }
    }
  }

  _roleCommandSpec(command = '') {
    const map = {
      addprem: { action: 'add', role: 'premium' },
      unprem: { action: 'del', role: 'premium' },
      delprem: { action: 'del', role: 'premium' },
      addseles: { action: 'add', role: 'seller' },
      delseles: { action: 'del', role: 'seller' },
      addadmin: { action: 'add', role: 'admin' },
      deladmin: { action: 'del', role: 'admin' },
      addowner: { action: 'add', role: 'owner' },
      delowner: { action: 'del', role: 'owner' },
      delowenr: { action: 'del', role: 'owner' },
      addceo: { action: 'add', role: 'ceo' },
      delceo: { action: 'del', role: 'ceo' },
      addtk: { action: 'add', role: 'tangan_kanan' },
      deltk: { action: 'del', role: 'tangan_kanan' },
      adddev: { action: 'add', role: 'developer' },
      deldev: { action: 'del', role: 'developer' },
      accesslist: { action: 'list' },
      listaccess: { action: 'list' }
    }
    return map[String(command || '').toLowerCase()] || null
  }

  async _resolveRoleTargetFromUserbot(client, msg, parsed, needDuration = false) {
    const args = Array.isArray(parsed?.args) ? parsed.args : []
    let target = null
    let durationToken = '30d'

    // 1) Reply message -> ambil sender pesan yang direply.
    try {
      const replied = await client.getReplyTo(msg)
      if (replied) {
        let sender = null
        try { sender = await replied.getCompleteSender() } catch {}
        sender ||= replied.sender || null

        const senderId = Number(sender?.id || 0)
        if (senderId > 0) {
          target = {
            id: senderId,
            username: String(sender?.username || ''),
            displayName: String(
              sender?.displayName ||
              [sender?.firstName, sender?.lastName].filter(Boolean).join(' ') ||
              sender?.username ||
              senderId
            )
          }
        }
      }
    } catch {}

    if (target) {
      if (needDuration && args[0]) durationToken = String(args[0])
    } else {
      const rawTarget = String(args[0] || '').trim()

      if (/^\d+$/.test(rawTarget)) {
        const id = Number(rawTarget)
        const known = this.access?.get(id) || null

        target = {
          id,
          username: String(known?.username || ''),
          displayName: String(known?.displayName || id)
        }

        // Coba enrich via Telegram kalau user sudah dikenal account ini.
        try {
          const user = await client.getUser(id)
          if (user?.id) {
            target = {
              id: Number(user.id),
              username: String(user.username || target.username || ''),
              displayName: String(
                user.displayName ||
                user.username ||
                target.displayName ||
                user.id
              )
            }
          }
        } catch {}
      } else if (rawTarget.startsWith('@')) {
        try {
          const user = await client.getUser(rawTarget)
          if (user?.id) {
            target = {
              id: Number(user.id),
              username: String(user.username || ''),
              displayName: String(
                user.displayName ||
                user.username ||
                user.id
              )
            }
          }
        } catch {}
      }

      if (needDuration && args[1]) durationToken = String(args[1])
    }

    if (!target?.id) {
      return {
        target: null,
        duration: null,
        durationToken
      }
    }

    this.access?.observeUser({
      id: target.id,
      username: target.username,
      displayName: target.displayName
    })

    return {
      target,
      duration: needDuration ? parseDuration(durationToken) : null,
      durationToken
    }
  }

  async _handleRoleCommandFromUserbot(client, msg, self, parsed) {
    const spec = this._roleCommandSpec(parsed?.command)
    if (!spec) return false

    const selfId = Number(self?.id || 0)

    // Access list tetap OWNER ke atas. Add/del role memakai hierarki ketat:
    // setiap role hanya boleh mengelola role yang benar-benar DI BAWAH dirinya.
    if (spec.action === 'list' && !this.access?.isOwner(selfId)) {
      await this.sendInlineRich(client, msg, selfId, `
<h2>${premiumEmoji('cancel')} OWNER ONLY</h2>
<blockquote>${premiumEmoji('info')} Access list hanya bisa dibuka Main Owner atau title OWNER/CEO/TANGAN KANAN/DEVELOPER aktif.</blockquote>`, {
        title: 'Owner Only',
        description: 'Akses list ditolak'
      }).catch(() => {})
      return true
    }

    if (spec.action === 'list') {
      const rows = this.access.list({ includeExpired: false })
      const body = rows.slice(0, 50).map((row, i) => {
        const expire = row?.permanent
          ? 'PERMANEN'
          : row?.expiresAt
            ? new Date(row.expiresAt).toLocaleString('id-ID')
            : '-'
        const who = row?.username
          ? `@${this.controlUI.esc(row.username)}`
          : this.controlUI.esc(row?.displayName || row?.userId)

        return `<tr><th>${premiumEmoji(i % 2 ? 'star' : 'user')} ${i + 1}</th><td><b>${who}</b><br><code>${Number(row.userId || 0)}</code> • <b>${roleTitle(row.role)}</b> • ${this.controlUI.esc(expire)}</td></tr>`
      }).join('') || `<tr><th>${premiumEmoji('info')} Data</th><td>Belum ada akses aktif.</td></tr>`

      await this.sendInlineRich(client, msg, selfId, `
<h2>${premiumEmoji('group')} ACCESS LIST USERBOT</h2>
<table bordered striped>${body}</table>`, {
        title: 'Access List Userbot',
        description: `${rows.length} akses aktif`
      }).catch(() => {})

      return true
    }

    const needDuration = spec.action === 'add'
    const { target, duration, durationToken } =
      await this._resolveRoleTargetFromUserbot(
        client,
        msg,
        parsed,
        needDuration
      )

    if (!target) {
      const prefix = String(parsed?.prefix || '.')
      const command = String(parsed?.command || '')
      const duration = needDuration ? ' 30d' : ''

      await this.sendInlineRich(client, msg, selfId, `
<h2>${premiumEmoji('admin')} FORMAT ROLE USERBOT</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Reply</th><td><code>${this.controlUI.esc(`${prefix}${command}${duration}`)}</code></td></tr>
<tr><th>${premiumEmoji('tag')} Username</th><td><code>${this.controlUI.esc(`${prefix}${command} @username${duration}`)}</code></td></tr>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${this.controlUI.esc(`${prefix}${command} 123456789${duration}`)}</code></td></tr>
</table>`, {
        title: 'Format Role Userbot',
        description: command
      }).catch(() => {})

      return true
    }

    const roleDecision = this.access?.roleManagementDecision(
      selfId,
      spec.role,
      target.id
    )

    if (!roleDecision?.ok) {
      const actorRole = roleDecision?.primaryOwner ? 'MAIN OWNER' : roleTitle(roleDecision?.actorRole)
      const requestedRole = roleTitle(spec.role)
      const targetRole = roleDecision?.targetRole ? roleTitle(roleDecision.targetRole) : ''

      let detail = 'Role hanya boleh mengelola role yang rank-nya lebih rendah.'
      if (roleDecision?.reason === 'ACTOR_ACCESS_INACTIVE') {
        detail = 'Akun kamu tidak memiliki role aktif untuk mengelola akses.'
      } else if (roleDecision?.reason === 'ROLE_NOT_BELOW_ACTOR') {
        detail = `Role ${actorRole} hanya boleh mengelola role di bawahnya. ${requestedRole} tidak berada di bawah ${actorRole}.`
      } else if (roleDecision?.reason === 'TARGET_NOT_BELOW_ACTOR') {
        detail = `Target saat ini memiliki role ${targetRole}. User dengan role yang sama atau lebih tinggi tidak boleh diubah.`
      } else if (roleDecision?.reason === 'PRIMARY_OWNER_PROTECTED') {
        detail = 'Main Owner dari OWNER_ID tidak dapat diubah role-nya.'
      } else if (roleDecision?.reason === 'SELF_ROLE_MANAGEMENT_DENIED') {
        detail = 'Kamu tidak dapat mengubah role akunmu sendiri.'
      }

      await this.sendInlineRich(client, msg, selfId, `
<h2>${premiumEmoji('cancel')} AKSES ROLE DITOLAK</h2>
<table bordered striped>
<tr><th>${premiumEmoji('admin')} Role Kamu</th><td><b>${this.controlUI.esc(actorRole)}</b></td></tr>
<tr><th>${premiumEmoji('star')} Role Diminta</th><td><b>${this.controlUI.esc(requestedRole)}</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} ${this.controlUI.esc(detail)}</blockquote>`, {
        title: 'Akses Role Ditolak',
        description: detail
      }).catch(() => {})
      return true
    }

    if (spec.action === 'add') {
      if (!duration) {
        await this.sendInlineRich(client, msg, selfId, `
<h2>${premiumEmoji('cancel')} DURASI TIDAK VALID</h2>
<blockquote>${premiumEmoji('time')} Contoh: <code>30s</code> • <code>30m</code> • <code>12h</code> • <code>30d</code> • <code>1mo</code> • <code>1y</code></blockquote>`, {
          title: 'Durasi Tidak Valid',
          description: 'Gunakan format durasi yang benar'
        }).catch(() => {})
        return true
      }

      const row = this.access.setRole({
        userId: target.id,
        role: spec.role,
        durationMs: duration.ms,
        addedBy: selfId,
        username: target.username,
        displayName: target.displayName
      })

      const expire = new Date(row.expiresAt).toLocaleString('id-ID')
      const notify = await this._sendBotTokenRoleNotification({
        action: 'add',
        target,
        role: spec.role,
        durationMs: duration.ms,
        durationToken,
        expiresAt: row.expiresAt
      })

      const botUsername = normalizeBotUsername(this.controlBotUsername)
      const botLink = botUsername
        ? `https://t.me/${botUsername}?start=connect`
        : ''

      await this.sendInlineRich(client, msg, selfId, `
<h2>${premiumEmoji('check')} AKSES ${roleTitle(spec.role)} AKTIF</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td><b>${this.controlUI.esc(target.username ? `@${target.username}` : target.displayName)}</b></td></tr>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${target.id}</code></td></tr>
<tr><th>${premiumEmoji('star')} Title</th><td><b>${roleTitle(spec.role)}</b></td></tr>
<tr><th>${premiumEmoji('time')} Durasi</th><td><b>${this.controlUI.esc(formatDuration(duration.ms))}</b> • <code>${this.controlUI.esc(durationToken)}</code></td></tr>
<tr><th>${premiumEmoji('time')} Expired</th><td><b>${this.controlUI.esc(expire)}</b></td></tr>
<tr><th>${premiumEmoji('status')} Notif Bot</th><td><b>${notify.ok ? 'TERKIRIM' : 'BELUM TERKIRIM'}</b></td></tr>
</table>
${botUsername ? `<blockquote>${premiumEmoji('rocket')} Control Bot: <b>@${this.controlUI.esc(botUsername)}</b></blockquote>` : ''}`, {
        title: `Akses ${roleTitle(spec.role)} Aktif`,
        description: `${target.id} • ${roleTitle(spec.role)}`
      }).catch(() => {})

      return true
    }

    const result = this.access.removeRole(target.id, spec.role, selfId)

    if (!result.ok) {
      const reason =
        result.reason === 'PRIMARY_OWNER_PROTECTED'
          ? 'Main Owner dari OWNER_ID tidak bisa dihapus.'
          : result.reason === 'ROLE_MISMATCH'
            ? `Role target sekarang ${roleTitle(result.current?.role)}.`
            : 'Akses target tidak ditemukan.'

      await this.sendInlineRich(client, msg, selfId, `
<h2>${premiumEmoji('cancel')} GAGAL HAPUS AKSES</h2>
<blockquote>${premiumEmoji('info')} ${this.controlUI.esc(reason)}</blockquote>`, {
        title: 'Gagal Hapus Akses',
        description: reason
      }).catch(() => {})
      return true
    }

    // Sama seperti control bot: revoke runtime/session bila akses dicabut.
    await this.removeOne(target.id).catch(() => {})

    const notify = await this._sendBotTokenRoleNotification({
      action: 'remove',
      target,
      role: spec.role
    })

    await this.sendInlineRich(client, msg, selfId, `
<h2>${premiumEmoji('cancel')} AKSES ${roleTitle(spec.role)} DIHAPUS</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td><b>${this.controlUI.esc(target.username ? `@${target.username}` : target.displayName)}</b></td></tr>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${target.id}</code></td></tr>
<tr><th>${premiumEmoji('star')} Title</th><td><b>${roleTitle(spec.role)}</b></td></tr>
<tr><th>${premiumEmoji('status')} Runtime</th><td><b>DIHENTIKAN</b></td></tr>
<tr><th>${premiumEmoji('status')} Notif Bot</th><td><b>${notify.ok ? 'TERKIRIM' : 'BELUM TERKIRIM'}</b></td></tr>
</table>`, {
      title: `Akses ${roleTitle(spec.role)} Dihapus`,
      description: `${target.id} • akses dicabut`
    }).catch(() => {})

    return true
  }

  async broadcastModuleUpdate(diff = {}) {
    const added = Array.isArray(diff.added) ? diff.added : []
    const updated = Array.isArray(diff.updated) ? diff.updated : []
    const removed = Array.isArray(diff.removed) ? diff.removed : []

    if (!added.length && !updated.length && !removed.length) {
      return { attempted: 0, sent: 0 }
    }

    const renderNames = (rows, icon) => rows.length
      ? rows
          .slice(0, 25)
          .map((m) =>
            `<tr><th>${premiumEmoji(icon)}</th><td><b>${this.controlUI.esc(m.title || m.name || m.key)}</b><br><code>${this.controlUI.esc(m.file || '')}</code></td></tr>`
          )
          .join('')
      : ''

    const html = `
<h2>${premiumEmoji('refresh')} MODULE AUTO UPDATE</h2>
<table bordered striped>
<tr><th>${premiumEmoji('check')} Ditambah</th><td><b>${added.length}</b></td></tr>
<tr><th>${premiumEmoji('rocket')} Diupdate</th><td><b>${updated.length}</b></td></tr>
<tr><th>${premiumEmoji('cancel')} Dihapus</th><td><b>${removed.length}</b></td></tr>
<tr><th>${premiumEmoji('module')} Total Aktif</th><td><b>${this.registry.modules().length}</b></td></tr>
</table>
${added.length ? `<h3>${premiumEmoji('success')} MODULE BARU</h3><table bordered striped>${renderNames(added, 'check')}</table>` : ''}
${updated.length ? `<h3>${premiumEmoji('refresh')} MODULE DIUPDATE</h3><table bordered striped>${renderNames(updated, 'rocket')}</table>` : ''}
${removed.length ? `<h3>${premiumEmoji('warning')} MODULE DIHAPUS</h3><table bordered striped>${renderNames(removed, 'cancel')}</table>` : ''}
<blockquote>${premiumEmoji('sparkle')} Module sudah direload otomatis tanpa restart panel. Help dan command userbot langsung memakai versi terbaru.</blockquote>`

    const targets = this.list()
      .map((row) => Number(row.userId || 0))
      .filter((id) => id && (!this.access || this.access.hasAccess(id)))

    let sent = 0
    for (const userId of targets) {
      try {
        await this.controlUI.sendRich(userId, html, {
          replyMarkup: this.controlBotUsername
            ? {
                inline_keyboard: [[
                  this.controlUI.button('BUKA HELP', {
                    url: `https://t.me/${this.controlBotUsername}?start=help`,
                    style: 'primary',
                    emoji: 'module'
                  })
                ]]
              }
            : undefined
        })
        sent++
      } catch (error) {
        console.warn(
          `[MODULE BROADCAST] user=${userId}: ${error?.message || error}`
        )
      }

      // Stay well below ordinary Bot API broadcast pacing.
      await new Promise((resolve) => setTimeout(resolve, 70))
    }

    return { attempted: targets.length, sent }
  }


  /**
   * Keputusan start session:
   * - Punya akses aktif → start
   * - Role ada tapi expired/dicabut → SKIP
   * - Role tidak ada (access file/mongo hilang setelah ganti server)
   *   tapi session tersimpan → START recovery (auto nyala)
   * Set USERBOT_REQUIRE_ACCESS=1 untuk mode ketat lama.
   */
  canStartUserbot(userId, { hasSession = true } = {}) {
    const id = Number(userId || 0)
    if (!id) return { ok: false, reason: 'USER_ID_INVALID' }
    if (!this.access) return { ok: true, reason: 'NO_ACCESS_MANAGER' }

    const strict = String(process.env.USERBOT_REQUIRE_ACCESS || '').trim() === '1'
    const row = typeof this.access.get === 'function' ? this.access.get(id) : null

    if (row?.active) return { ok: true, reason: 'ACCESS_ACTIVE' }

    // Ada record role tapi tidak aktif (expired / revoke)
    if (row && row.active === false) {
      return { ok: false, reason: 'ACCESS_EXPIRED_OR_REVOKED' }
    }

    if (!row) {
      if (strict) return { ok: false, reason: 'ACCESS_NOT_FOUND_STRICT' }
      if (hasSession) return { ok: true, reason: 'SESSION_RECOVERY_NO_ACCESS_ROW' }
      return { ok: false, reason: 'ACCESS_NOT_FOUND' }
    }

    if (this.access.hasAccess?.(id)) return { ok: true, reason: 'HAS_ACCESS' }
    if (strict) return { ok: false, reason: 'ACCESS_NOT_ACTIVE' }
    if (hasSession) return { ok: true, reason: 'SESSION_RECOVERY' }
    return { ok: false, reason: 'ACCESS_NOT_ACTIVE' }
  }

  async startAll() {
    if (this.startupPromise) return this.startupPromise

    const task = (async () => {
      this.startupBusy = true
      await fs.mkdir(this.dataDir, { recursive: true })

      const rows = await getUserbots()
      if (!rows.length) return []

      console.log(
        `[UBOT STARTUP] saved=${rows.length} mode=POOL_AUTO_RETRY ` +
        `concurrency=${this.startupConcurrency} stagger=${this.startupStaggerMs}ms ` +
        `attempts=${this.startupAttempts} ` +
        `passive=${this.pausePassiveDuringStartup ? 'PAUSED' : 'ACTIVE'}`
      )

      const out = new Array(rows.length)
      let cursor = 0
      const workers = Math.min(this.startupConcurrency, rows.length)

      const startRow = async (row, index) => {
        const userId = Number(row?.user_id || 0)

        if (!userId) {
          return { userId: 0, ok: false, skipped: true, error: 'USER_ID_INVALID' }
        }

        const sessionOk = Boolean(
          row?.node_session || row?.session_string || row?.session
        )
        const gate = this.canStartUserbot(userId, { hasSession: sessionOk })
        if (!gate.ok) {
          console.log(
            `[UBOT STARTUP] ${index + 1}/${rows.length} user=${userId} SKIP ${gate.reason}`
          )
          return { userId, ok: false, skipped: true, error: gate.reason }
        }
        if (
          gate.reason === 'SESSION_RECOVERY_NO_ACCESS_ROW' ||
          gate.reason === 'SESSION_RECOVERY'
        ) {
          console.log(
            `[UBOT STARTUP] ${index + 1}/${rows.length} user=${userId} ` +
            `RECOVERY start (session ada, access row kosong — auto connect)`
          )
        }

        let lastResult = null

        for (let attempt = 1; attempt <= this.startupAttempts; attempt++) {
          console.log(
            `[UBOT STARTUP] ${index + 1}/${rows.length} user=${userId} ` +
            `START attempt=${attempt}/${this.startupAttempts}`
          )

          // Pakai backend reconnect yang sama dengan watchdog. Jika gagal karena
          // network/timeout, state backoff tersimpan dan akan dilanjutkan otomatis
          // sesudah initial sweep selesai. Tidak perlu Restart manual per akun.
          const result = await this._reconnectRow(
            row,
            `startup-${attempt}`,
            { force: true }
          )
          lastResult = result

          if (result?.ok) {
            const runtime = this.clients.get(userId)
            if (runtime?.client && this._runtimeConnected(runtime)) {
              console.log(
                `[UBOT STARTUP] ${index + 1}/${rows.length} user=${userId} READY+UPDATES`
              )
              return { userId, ok: true, attempt }
            }
          }

          if (result?.error === 'SESSION_RELOGIN_REQUIRED') {
            console.warn(
              `[UBOT STARTUP] user=${userId} session invalid/revoked; relogin required.`
            )
            return {
              userId,
              ok: false,
              permanent: true,
              error: result.error,
              reason: result.reason || ''
            }
          }

          if (attempt < this.startupAttempts) {
            await reconnectSleep(this.startupRetryDelayMs)
          }
        }

        const error = String(lastResult?.error || 'STARTUP_RECONNECT_FAILED')
        console.warn(
          `[UBOT STARTUP] ${index + 1}/${rows.length} user=${userId} ` +
          `PENDING_AUTO_RETRY error=${error}`
        )
        return {
          userId,
          ok: false,
          pendingRetry: true,
          error
        }
      }

      await Promise.all(
        Array.from({ length: workers }, (_, workerIndex) => (async () => {
          // Worker tidak dilepas pada milidetik yang sama agar handshake Telegram
          // dan import session tidak menumpuk tepat saat Node baru boot.
          if (workerIndex > 0 && this.startupStaggerMs > 0) {
            await reconnectSleep(workerIndex * Math.min(this.startupStaggerMs, 1500))
          }

          while (true) {
            const index = cursor++
            if (index >= rows.length) return

            try {
              out[index] = await startRow(rows[index], index)
            } catch (error) {
              const userId = Number(rows[index]?.user_id || 0)
              const permanent = isPermanentSessionError(error)
              out[index] = {
                userId,
                ok: false,
                permanent,
                pendingRetry: !permanent,
                error: permanent ? 'SESSION_RELOGIN_REQUIRED' : reconnectErrorText(error)
              }
              console.warn(
                `[UBOT STARTUP] ${index + 1}/${rows.length} user=${userId} ` +
                `${permanent ? 'RELOGIN_REQUIRED' : 'PENDING_AUTO_RETRY'} ` +
                `error=${reconnectErrorText(error)}`
              )
            }

            if (this.startupStaggerMs > 0) {
              await reconnectSleep(this.startupStaggerMs)
            }
          }
        })())
      )

      const clean = out.filter(Boolean)
      const ok = clean.filter((item) => item?.ok).length
      const failed = clean.filter(
        (item) => item && !item.ok && !item.skipped && !item.pendingRetry
      ).length
      const pending = clean.filter((item) => item?.pendingRetry).length
      const skipped = clean.filter((item) => item?.skipped).length

      console.log(
        `[UBOT STARTUP] DONE online=${ok} pendingRetry=${pending} ` +
        `failed=${failed} skipped=${skipped} total=${rows.length}`
      )

      return clean
    })()

    this.startupPromise = task
    try {
      return await task
    } finally {
      this.startupBusy = false
      if (this.pausePassiveDuringStartup) {
        console.log('[UBOT STARTUP] passive incoming handlers RESUMED')
      }
      if (this.startupPromise === task) this.startupPromise = null

      // Sapu ulang transient failure beberapa detik setelah initial sweep.
      // startAutoReconnect() dari __main__ juga tetap berjalan tiap interval,
      // jadi session yang belum online akan terus dicoba tanpa tindakan manual.
      const followup = setTimeout(() => {
        this.reconnectSavedUsers('startup-followup').catch((error) => {
          console.warn(`[UBOT STARTUP FOLLOWUP] ${reconnectErrorText(error)}`)
        })
      }, 5000)
      followup.unref?.()
    }
  }

  /**
   * Satu start per user pada satu waktu. Panggilan kedua ketika yang pertama
   * masih berjalan (restart + watchdog + startup) memakai hasil yang sama,
   * bukan membuat client kedua dengan auth key yang sama.
   */
  async startOne(row) {
    const uid = Number(row?.user_id)
    if (!uid) return this._startOneInner(row)

    const current = this.startLocks.get(uid)
    if (current) return current

    const task = (async () => {
      await this._waitConnectGap(uid)
      return this._startOneInner(row)
    })()

    this.startLocks.set(uid, task)
    try {
      return await task
    } finally {
      if (this.startLocks.get(uid) === task) this.startLocks.delete(uid)
    }
  }

  async _notifyDuplicateOnce(userId) {
    const id = Number(userId || 0)
    const last = Number(this.duplicateNotifiedAt.get(id) || 0)
    if (!id || Date.now() - last < 30 * 60_000) return
    this.duplicateNotifiedAt.set(id, Date.now())
    try {
      await this.controlUI?.sendRich?.(id, `
<h2>${premiumEmoji('warning')} SESSION DIPAKAI KONEKSI LAIN</h2>
<blockquote>${premiumEmoji('info')} Telegram mendeteksi session userbot Anda aktif di tempat lain (<code>AUTH_KEY_DUPLICATED</code>). Session <b>tidak dihapus</b> dan bot akan mencoba tersambung lagi otomatis. Pastikan script ini hanya berjalan di <b>satu panel/server</b>, lalu tunggu beberapa menit.</blockquote>`)
    } catch {}
  }

  async _startOneInner(row) {
    const userId = Number(row?.user_id)
    const apiId = Number(row?.api_id || this.apiId)
    const apiHash = String(row?.api_hash || this.apiHash || '')

    if (!userId || !apiId || !apiHash) {
      throw new Error('Data userbot/API tidak lengkap')
    }

    this._assertAccess(userId)
    if (this.clients.has(userId)) return this.clients.get(userId)

    await fs.mkdir(this.dataDir, { recursive: true })
    const client = this._newClient({
      apiId,
      apiHash,
      storage: `memory-ubot-${userId}`,
      deviceModel: `${config.botName} Premium Userbot`
    })
    this._attachClientErrorHandler(client, userId, 'runtime')

    let session = row?.node_session || null
    if (!session && row?.session_string) {
      session = convertFromPyrogramSession(String(row.session_string))
    }
    if (!session) throw new Error('Session userbot kosong')

    // Session di-import tepat sebelum koneksi headless supaya storage lama tidak mengambil auth lain.
    // Cache self setelah getMe() agar tiap update tidak memanggil users.getUsers berulang.
    let runtimeSelf = null
    const dp = Dispatcher.for(client)

    if (typeof dp.onError === 'function') {
      dp.onError((error, update) => {
        this._noteClientError(
          client,
          userId,
          error,
          `dispatcher:${String(update?.name || 'unknown')}`
        )
        // Error handler module/filter sudah ditangani di sini agar tidak
        // dipropagasi lagi menjadi "unhandled error" pada client.
        return true
      })
    }

    dp.onNewMessage(filters.incoming, async (msg) => {
      // Boot protection: jangan jalankan passive handlers selama 72 session
      // masih disapu satu-per-satu. Outgoing command handler tetap aktif.
      if (this.startupBusy && this.pausePassiveDuringStartup) return

      const self = runtimeSelf || await client.getMe()
      runtimeSelf ||= self
      const handlers = this.registry.incomingHandlers?.() || []

      for (const row of handlers) {
        try {
          await row.handler({
            client,
            msg,
            self,
            manager: this,
            rich: this._richContext(client, msg, self),
            premiumEmoji,
            premiumButton,
            module: row
          })
        } catch (error) {
          console.error(
            `[INCOMING ${row?.name || row?.module || 'module'}]`,
            error?.stack || error?.message || error
          )
        }
      }
    })

    // Dedupe command: di Saved Messages Telegram kadang mengirim update dengan
    // flag out=false, jadi pesan yang sama bisa lewat handler outgoing DAN
    // handler Saved Messages di bawah. Kunci chat:id memastikan hanya 1x jalan.
    const seenOwnCommands = new Map()
    const claimOwnCommand = (msg) => {
      const k = `${msg?.chat?.id}:${msg?.id}`
      const now = Date.now()
      if (seenOwnCommands.has(k)) return false
      seenOwnCommands.set(k, now)
      if (seenOwnCommands.size > 400) {
        for (const [key, at] of seenOwnCommands) {
          if (now - at > 60_000 || seenOwnCommands.size > 300) seenOwnCommands.delete(key)
          else break
        }
      }
      return true
    }

    const handleOwnCommand = async (msg) => {
      if (!claimOwnCommand(msg)) return
      const self = runtimeSelf || await client.getMe()
      runtimeSelf ||= self
      const prefixes = await this.prefixes(self.id)
      const parsed = parseUserbotCommand(msg.text, prefixes)
      // Teks biasa (bukan command): hanya hook ringan modul (mis. auto-deteksi magic link AM Premium).
      if (!parsed) {
        const hooks = this.registry.ownTextHandlers?.() || []
        if (hooks.length && String(msg?.text || '').trim()) {
          const ctxBase = {
            client, msg, self, manager: this,
            rich: this._richContext(client, msg, self),
            premiumEmoji, premiumButton
          }
          // Tidak di-await: klaim/API bisa lama dan tidak boleh menahan pesan berikutnya.
          for (const row of hooks) {
            Promise.resolve()
              .then(() => row.handler({ ...ctxBase, module: row }))
              .catch((error) => console.error(`[OWNTEXT ${row?.name || 'module'}]`, error?.stack || error?.message || error))
          }
        }
        return
      }

      // Gerbang akses: trial/role habis → userbot tidak bisa dipakai (tanpa menunggu sweep 60 detik)
      try {
        const acc = this.access?.get?.(self.id)
        if (acc && acc.active === false) {
          this._expiredNotice ||= new Map()
          const last = this._expiredNotice.get(self.id) || 0
          if (Date.now() - last > 10 * 60_000) {
            this._expiredNotice.set(self.id, Date.now())
            await msg.replyText(
              acc.isTrial
                ? 'Akses Trial kamu sudah habis. Userbot tidak bisa dipakai lagi — beli akses permanen lewat bot kontrol (Beli Akses Ubot).'
                : 'Masa aktif userbot kamu sudah habis. Hubungi owner untuk memperpanjang.'
            ).catch(() => {})
          }
          return
        }
      } catch {}

      try {
        if (parsed.command === 'prefix') {
          const current = String(prefixes?.[0] ?? config.defaultPrefix)
          await this.sendInlineRich(client, msg, self.id, `
<h2>${premiumEmoji('tag')} PREFIX USERBOT</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Akun</th><td>${self.username ? `<b>@${self.username}</b>` : `<code>${self.id}</code>`}</td></tr>
<tr><th>${premiumEmoji('rocket')} Prefix</th><td><code>${prefixLabel(current)}</code></td></tr>
<tr><th>${premiumEmoji('module')} Help</th><td><code>${current}help</code></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Prefix ini khusus akun userbot ini.</blockquote>`, {
            title: 'Prefix Userbot',
            description: `Prefix ${prefixLabel(current)}`
          })
          return
        }

        if (parsed.command === 'setprefix') {
          const rawToken = String(parsed.rawArgs ?? '').trim()
          const hasToken = rawToken.length > 0
          const requested = decodePrefixToken(rawToken)

          if (!hasToken || /\s/.test(requested) || requested.length > 24) {
            await this.sendInlineRich(client, msg, self.id, `
<h2>${premiumEmoji('cancel')} FORMAT SETPREFIX</h2>
<table bordered striped>
<tr><th>${premiumEmoji('rocket')} Simbol</th><td><code>${parsed.prefix}setprefix !</code></td></tr>
<tr><th>${premiumEmoji('tag')} Huruf</th><td><code>${parsed.prefix}setprefix bot</code></td></tr>
<tr><th>${premiumEmoji('sparkle')} Tanpa Prefix</th><td><code>${parsed.prefix}setprefix ""</code></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Prefix kosong membuat command langsung menjadi <code>help</code>, <code>setprefix !</code>, dan seterusnya.</blockquote>`, {
              title: 'Set Prefix',
              description: 'Format prefix userbot'
            })
            return
          }

          const before = String(prefixes?.[0] ?? config.defaultPrefix)
          const saved = await setPrefix(self.id, requested)
          this.setCachedPrefix(self.id, saved)
          const after = String(saved?.[0] ?? '')

          await this.sendInlineRich(client, msg, self.id, `
<h2>${premiumEmoji('check')} PREFIX BERHASIL DIUBAH</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td>${self.username ? `<b>@${self.username}</b>` : `<code>${self.id}</code>`}</td></tr>
<tr><th>${premiumEmoji('tag')} Sebelum</th><td><code>${prefixLabel(before)}</code></td></tr>
<tr><th>${premiumEmoji('rocket')} Sekarang</th><td><code>${prefixLabel(after)}</code></td></tr>
<tr><th>${premiumEmoji('module')} Help</th><td><code>${after}help</code></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Langsung aktif tanpa restart.</blockquote>`, {
            title: 'Prefix Diubah',
            description: `Prefix ${prefixLabel(after)}`
          })
          return
        }

        if (await this._handleRoleCommandFromUserbot(client, msg, self, parsed)) {
          return
        }

        if (parsed.command === 'help') {
          await this.sendInlineHelp(client, msg, self.id, prefixes)
          return
        }

        const command = this.registry.get(parsed.command)
        if (!command) return

        // Jalankan command di latar belakang. Handler yang lama (cfd/broadcast,
        // addbl menunggu Mongo, download, dll.) tidak boleh menahan dispatcher
        // mtcute — jika ditunggu di sini, SEMUA command berikutnya antre dan akun
        // terlihat "lemot / tidak respon" sampai handler pertama selesai.
        const cmdName = parsed.command
        Promise.resolve()
          .then(() => command.handler({
            client,
            msg,
            self,
            prefixes,
            prefix: parsed.prefix,
            command: parsed.command,
            args: parsed.args,
            rawArgs: parsed.rawArgs,
            manager: this,
            rich: this._richContext(client, msg, self),
            premiumEmoji,
            premiumButton
          }))
          .catch((error) => {
            if (isPermanentSessionError(error)) {
              this._noteClientError(client, userId, error, `cmd:${cmdName}`)
              return
            }
            console.error(`[CMD ${cmdName}]`, error)
          })
      } catch (error) {
        console.error(`[CMD ${parsed.command}]`, error)
      }
    }

    // 1) Pesan keluar biasa (grup, PM, channel, dan Saved Messages bila out=true)
    dp.onNewMessage(filters.and(filters.outgoing, filters.text), handleOwnCommand)

    // 2) Saved Messages (mode inline): pola Celine V260 — terima pesan yang diketik
    //    akun sendiri di chat "Pesan Tersimpan" walau flag out=false.
    //    Syarat ketat: chat = diri sendiri DAN pengirim = diri sendiri, jadi orang
    //    lain tidak bisa memicu command lewat jalur ini.
    dp.onNewMessage(filters.and(filters.incoming, filters.text), async (msg) => {
      try {
        const self = runtimeSelf || await client.getMe()
        runtimeSelf ||= self
        const chatId = Number(msg?.chat?.id || 0)
        const senderId = Number(msg?.sender?.id || msg?.from?.id || 0)
        if (!chatId || chatId !== Number(self.id)) return
        if (senderId && senderId !== Number(self.id)) return
        await handleOwnCommand(msg)
      } catch (error) {
        console.warn(`[SAVED CMD] ${reconnectErrorText(error)}`)
      }
    }, 1) // group 1: handler incoming umum (group 0) menelan update; group terpisah menjamin ini tetap jalan

    try {
      console.log(
        `[UBOT CONNECT] user=${userId} phase=IMPORT_SESSION`
      )

      await reconnectWithTimeout(
        client.importSession(session, true),
        this.importSessionTimeoutMs,
        'IMPORT_SESSION_TIMEOUT'
      )

      console.log(
        `[UBOT CONNECT] user=${userId} phase=HEADLESS_CONNECT`
      )

      // Jangan gunakan client.start() untuk session tersimpan. Di @mtcute/node,
      // start() adalah flow login interaktif; bila session invalid ia dapat
      // jatuh ke prompt terminal `phone >` dan menahan worker sampai timeout.
      // Headless runtime cukup connect + getMe. AUTH_KEY_UNREGISTERED/revoked
      // akan langsung menjadi error dan ditangani cleanup/relogin di bawah.
      await reconnectWithTimeout(
        client.connect(),
        this.clientStartTimeoutMs,
        'CLIENT_CONNECT_TIMEOUT'
      )

      const self = await reconnectWithTimeout(
        client.getMe(),
        Math.min(this.clientStartTimeoutMs, 30_000),
        'GET_ME_TIMEOUT'
      )

      runtimeSelf = self

      console.log(
        `[UBOT CONNECT] user=${userId} phase=HEADLESS_CONNECT_OK`
      )

      const actualId = Number(self?.id || userId)
      if (actualId !== userId) {
        throw new Error(`Session mismatch: database=${userId} telegram=${actualId}`)
      }

      // Session sudah terautentikasi. Pastikan UpdatesManager benar-benar ACTIVE
      // tanpa pernah masuk ke flow login interaktif mtcute.
      await this._ensureUpdatesLoop(client, userId, { attempts: 2 })

      const exported = await client.exportSession()
      await saveNodeSession(userId, exported).catch(() => {})
      await saveUserbot({
        ...row,
        user_id: userId,
        node_session: exported,
        node_session_format: 'mtcute',
        username: String(self?.username || ''),
        display_name: String(self?.displayName || self?.username || userId)
      }).catch(() => {})

      this.access?.observeUser({
        id: userId,
        username: self?.username || '',
        displayName: self?.displayName || ''
      })

      this.setCachedPrefix(userId, await getPrefix(userId))

      const runtime = {
        client,
        dp,
        self,
        ready: true,
        startedAt: Date.now(),
        lastHealthAt: Date.now(),
        unhealthySince: 0,
        lastErrorAt: 0,
        lastError: '',
        lastNetworkErrorAt: 0,
        networkErrorCount: 0,
        fatalSessionError: ''
      }

      this.clients.set(userId, runtime)

      // Bukan syarat command hidup. Jalankan setelah READY supaya antrean startup
      // tidak tertahan auto-join / task-resume puluhan akun.
      this._queueAutoJoin(client, userId, {
        force: true,
        source: 'startup-online'
      }).catch((error) => {
        console.warn(
          `[UBOT AUTO JOIN] user=${userId} startup-check FAIL: ${reconnectErrorText(error)}`
        )
      })

      Promise.resolve()
        .then(() => this._runReadyHooks({
          userId,
          client,
          self,
          reason: 'userbot-online'
        }))
        .catch(() => {})

      const loop = this._updatesLoopState(client)
      console.log(
        `[UBOT] ${userId} ONLINE+UPDATES ` +
        `loop=${loop.known ? (loop.active ? 'ACTIVE' : 'DEAD') : 'UNKNOWN'} ` +
        `as ${self.displayName || self.username || userId}`
      )

      return runtime
    } catch (error) {
      const current =
        this.clients.get(userId)

      if (
        current?.client === client
      ) {
        this.clients.delete(userId)
      }

      console.warn(
        `[UBOT CONNECT] user=${userId} ABORT reason=${reconnectErrorText(error)}`
      )

      // Sangat penting untuk timeout client.start(): walau Promise internal mtcute
      // masih menunggu network, transport langsung dihancurkan supaya percobaan
      // itu tidak berubah menjadi zombie connection beberapa menit kemudian.
      await this._shutdownClient(
        client,
        { userId }
      ).catch(() => {})

      throw error
    }
  }

  async _cleanupLoginStorage(storagePrefix) {
    try {
      const dir = path.dirname(storagePrefix)
      const base = path.basename(storagePrefix)
      const entries = await fs.readdir(dir).catch(() => [])
      await Promise.allSettled(
        entries
          .filter((name) => name === base || name.startsWith(`${base}.`) || name.startsWith(`${base}-`))
          .map((name) => fs.rm(path.join(dir, name), { recursive: true, force: true }))
      )
    } catch {}
  }

  async _disposeLogin(login) {
    if (!login) return
    const key = Number(login.expectedUserId || 0)
    this.loginClients.delete(key)
    await this._shutdownClient(login.client).catch(() => {})
    if (login.storage && !String(login.storage).startsWith('memory-')) {
      await this._cleanupLoginStorage(login.storage)
    }
  }

  async beginLogin({ expectedUserId, phone }) {
    const id = Number(expectedUserId)
    const cleanPhone = String(phone || '').replace(/[\s()-]/g, '')

    if (!id) throw new Error('USER_ID_INVALID')
    if (!/^\+\d{7,16}$/.test(cleanPhone)) throw new Error('PHONE_NUMBER_INVALID')
    this._assertAccess(id)
    if (this.clients.has(id)) throw new Error('USERBOT_ALREADY_ONLINE')

    const rows = await getUserbots()
    if (rows.some((row) => Number(row?.user_id) === id)) {
      throw new Error('USERBOT_ALREADY_SAVED')
    }
    if (rows.length >= this.maxBot) throw new Error('MAX_BOT_REACHED')

    await this.cancelLogin(id)
    await fs.mkdir(this.dataDir, { recursive: true })

    const storage = `memory-login-${id}-${Date.now()}`
    const client = this._newClient({
      storage,
      deviceModel: `${config.botName} Userbot Login`
    })
    this._attachClientErrorHandler(client, id, 'login')

    await client.prepare()
    await client.connect()
    const sentCode = await client.sendCode({ phone: cleanPhone })
    if (!sentCode?.phoneCodeHash) {
      await this._disposeLogin({ expectedUserId: id, client, storage })
      throw new Error('OTP_SEND_FAILED')
    }

    const login = {
      expectedUserId: id,
      phone: cleanPhone,
      phoneCodeHash: sentCode.phoneCodeHash,
      sentCode,
      client,
      storage,
      createdAt: Date.now()
    }
    this.loginClients.set(id, login)
    return login
  }

  async submitCode(login, code) {
    if (!login?.client) throw new Error('LOGIN_SESSION_MISSING')
    const phoneCode = String(code || '').replace(/\D/g, '')
    if (phoneCode.length < 4 || phoneCode.length > 8) {
      throw new Error('PHONE_CODE_INVALID')
    }

    try {
      const self = await login.client.signIn({
        phone: login.phone,
        phoneCode,
        phoneCodeHash: login.phoneCodeHash
      })
      return this._finalizeLogin(login, self)
    } catch (error) {
      // V34 bug: mtcute bisa expose SESSION_PASSWORD_NEEDED sebagai
      // code=401 + typed error. Helper lama memilih `.code` dulu sehingga
      // control bot hanya melihat "401" dan tidak pernah masuk stage 2FA.
      if (isSessionPasswordNeeded(error)) {
        login.twoFaRequired = true
        console.log(`[AUTH] OTP accepted; 2FA required user=${login.expectedUserId}`)
        return { needPassword: true, login }
      }

      console.warn(
        `[AUTH] OTP sign-in failed user=${login.expectedUserId}`,
        safeAuthDebug(error)
      )
      throw error
    }
  }

  async submitPassword(login, password) {
    if (!login?.client) throw new Error('LOGIN_SESSION_MISSING')
    if (!login.twoFaRequired) {
      // Keep compatibility, but make the state explicit.
      login.twoFaRequired = true
    }

    // Do not trim: Telegram 2FA passwords may legally contain spaces.
    const secret = String(password ?? '')
    if (!secret.length) throw new Error('PASSWORD_EMPTY')

    try {
      // mtcute v0.32.x officially accepts either a string or { password }.
      const self = await login.client.checkPassword({ password: secret })
      console.log(`[AUTH] 2FA accepted user=${login.expectedUserId}`)
      return this._finalizeLogin(login, self)
    } catch (error) {
      console.warn(
        `[AUTH] 2FA check failed user=${login.expectedUserId}`,
        safeAuthDebug(error)
      )
      throw error
    }
  }

  async _notifyOwnerConnected({ self, row } = {}) {
    const userId = Number(self?.id || row?.user_id || 0)
    if (!userId || !config.ownerId) return false

    const accessInfo = this.access?.get(userId)
    const prefixes = await getPrefix(userId).catch(() => [config.defaultPrefix])
    const prefix = String(prefixes?.[0] || config.defaultPrefix)
    const username = String(self?.username || row?.username || '')
    const name = String(
      self?.displayName ||
      row?.display_name ||
      username ||
      userId
    )

    const html = `
<h2>${this.controlUI.emoji('check')} USERBOT TERHUBUNG</h2>
<table bordered striped>
<tr><th>${this.controlUI.emoji('user')} Nama</th><td><b>${this.controlUI.esc(name)}</b></td></tr>
<tr><th>${this.controlUI.emoji('tag')} Username</th><td>${username ? `<b>@${this.controlUI.esc(username)}</b>` : '<b>-</b>'}</td></tr>
<tr><th>${this.controlUI.emoji('id')} ID</th><td><code>${userId}</code></td></tr>
<tr><th>${this.controlUI.emoji('star')} Title</th><td><b>${roleTitle(accessInfo?.role)}</b></td></tr>
<tr><th>${this.controlUI.emoji('tag')} Prefix</th><td><code>${this.controlUI.esc(prefix)}</code></td></tr>
<tr><th>${this.controlUI.emoji('status')} Session</th><td><b>TERSIMPAN • AUTO RECONNECT</b></td></tr>
</table>
<blockquote>${this.controlUI.emoji('sparkle')} User berhasil connect. Session JSON tersimpan dan akan reconnect otomatis setelah restart.</blockquote>`

    const botUsername = normalizeBotUsername(this.controlBotUsername)
    const replyMarkup = botUsername
      ? {
          inline_keyboard: [[
            this.controlUI.button('BUKA CONTROL BOT', {
              url: `https://t.me/${botUsername}`,
              style: 'primary',
              emoji: 'rocket'
            })
          ]]
        }
      : undefined

    await this.controlUI.live(config.ownerId, html, {
      chatType: 'private',
      replyMarkup,
      thinkingText: 'Userbot baru terhubung...'
    }).catch((error) => {
      console.warn('[OWNER CONNECT NOTIFY]', error?.message || error)
    })

    return true
  }

  async _finalizeLogin(login, self) {
    const expected = Number(login.expectedUserId)
    const actual = Number(self?.id || 0)

    if (!actual) {
      await this._disposeLogin(login)
      throw new Error('LOGIN_USER_ID_EMPTY')
    }

    // Sama seperti source Python asli: user bot control hanya boleh
    // menghubungkan akun Telegram miliknya sendiri.
    if (actual !== expected) {
      await this._disposeLogin(login)
      throw new Error(`ACCOUNT_MISMATCH:${actual}`)
    }

    const nodeSession = await login.client.exportSession()
    const row = {
      user_id: actual,
      api_id: this.apiId,
      api_hash: this.apiHash,
      node_session: nodeSession,
      node_session_format: 'mtcute',
      phone_hint: login.phone ? `${login.phone.slice(0, 4)}***${login.phone.slice(-3)}` : '',
      username: String(self?.username || ''),
      display_name: String(self?.displayName || self?.username || actual),
      created_at: new Date().toISOString()
    }

    await saveUserbot(row)
    await this._disposeLogin(login)
    const runtime = await this.startOne(row)

    await this._notifyOwnerConnected({
      self: runtime.self,
      row
    }).catch(() => {})

    return {
      ok: true,
      userId: actual,
      self: runtime.self,
      runtime
    }
  }

  async cancelLogin(userId) {
    const id = Number(userId)
    const login = this.loginClients.get(id)
    if (!login) return false
    await this._disposeLogin(login)
    return true
  }

  async resolveUser(input, preferredUserId = 0) {
    const value = String(input || '').trim()
    if (!value) return null

    const ordered = []
    const preferred = this.clients.get(Number(preferredUserId || 0))
    if (preferred?.client) ordered.push(preferred.client)

    for (const runtime of this.clients.values()) {
      if (runtime?.client && !ordered.includes(runtime.client)) ordered.push(runtime.client)
    }

    for (const client of ordered) {
      try {
        const user = await client.getUser(value)
        if (!user?.id) continue
        return {
          id: Number(user.id),
          username: String(user.username || ''),
          displayName: String(user.displayName || user.username || user.id)
        }
      } catch {}
    }

    return null
  }

  async restartOne(userId) {
    const id = Number(userId)
    this._assertAccess(id)

    const current = this.restartLocks.get(id)
    if (current) return current

    const task = (async () => {
      // Tunggu start/reconnect yang sedang berjalan selesai dulu (hindari 2 koneksi).
      const inflight = this.startLocks.get(id) || this.reconnectOneInFlight.get(id)
      if (inflight) await Promise.resolve(inflight).catch(() => {})

      const existing = this.clients.get(id)
      if (existing) {
        existing.ready = false
        await this._shutdownClient(existing.client, { userId: id }).catch(() => {})
        this.clients.delete(id)
      }

      const rows = await getUserbots()
      const row = rows.find((item) => Number(item?.user_id) === id)
      if (!row) throw new Error('USERBOT_NOT_SAVED')

      this.reconnectFailures.delete(id)
      this.duplicateState.delete(id)
      return this.startOne(row)
    })()

    this.restartLocks.set(id, task)
    try {
      return await task
    } finally {
      if (this.restartLocks.get(id) === task) this.restartLocks.delete(id)
    }
  }

  async removeOne(userId) {
    const id = Number(userId)
    await this.cancelLogin(id)

    const existing = this.clients.get(id)
    if (existing) {
      await this._shutdownClient(existing.client, { userId: id }).catch(() => {})
      this.clients.delete(id)
    }

    this.reconnectFailures.delete(id)
    this.duplicateState.delete(id)
    this.prefixCache.delete(String(id))
    await removeUserbot(id)
    console.log(`[UBOT] ${id} removed`)
    return true
  }

  async stopAll() {
    this.stopAutoReconnect()
    this.stopAutoJoinEnvWatcher()
    this.startupBusy = false
    this.startupPromise = null

    await Promise.allSettled(
      [...this.clients.values()].map((value) =>
        this._shutdownClient(value.client)
      )
    )

    await Promise.allSettled(
      [...this.loginClients.values()].map((login) =>
        this._disposeLogin(login)
      )
    )

    this.clients.clear()
    this.loginClients.clear()
    this.reconnectFailures.clear()
    this.permanentCleanupInFlight.clear()
    this.clientErrorLogState.clear()
    try { this.eventLoopDelay?.disable?.() } catch {}
  }
}
