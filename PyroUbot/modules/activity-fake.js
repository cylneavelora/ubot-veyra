/**
 * Activity Fake — typing / record_voice / upload_video / upload_photo / sticker / game
 * v12: MODE PEMICU (event-driven), seperti ubot lain.
 *   - Fitur "nyala" = siaga selama 60 hari (FAKE_ACTIVITY_DURATION_MS), bukan spam terus-menerus.
 *   - Ada chat masuk di grup/PM yang termasuk target → animasi muncul di chat itu.
 *   - Chat itu sepi > FAKE_ACTIVITY_IDLE_MS → animasi diam (bukan berhenti permanen).
 *   - Ada chat lagi → langsung nyala lagi. Banyak grup bisa menyala bersamaan.
 *   - Pesan dari akun userbot sendiri juga memicu animasi.
 *   - Beberapa akun userbot di grup yang sama muncul bergantian (jeda acak per akun).
 * Persist + auto-resume setelah restart / reconnect.
 */
import fs from 'node:fs'
import path from 'node:path'
import { setMaxListeners } from 'node:events'
import { sendPending, clearPending } from '../core/helpers/pending.js'

try { setMaxListeners(100) } catch {}

export const meta = {
  title: 'Activity Fake',
  description: 'Fake activity Telegram + kontrol + persist 60 hari + auto-resume.',
  usage: '{prefix}faketyping [on|group|all|off]',
  category: 'Activity Fake',
  emoji: 'status'
}

const DATA_FILE = path.resolve(process.cwd(), process.env.FAKE_ACTIVITY_FILE || './data/fake-activity.json')
const REFRESH_MS = Math.max(1500, Number(process.env.FAKE_ACTIVITY_REFRESH_MS || process.env.FAKE_ACTIVITY_PV_MS || 2800))
const CONCURRENCY = Math.min(8, Math.max(1, Number(process.env.FAKE_ACTIVITY_CONCURRENCY || 3)))
const GAP_MS = Math.max(50, Number(process.env.FAKE_ACTIVITY_GAP_MS || 300))
const CALL_TIMEOUT_MS = 10_000
const DAY_MS = 86_400_000
const DURATION_MS = Math.max(
  60_000,
  Number(process.env.FAKE_ACTIVITY_DURATION_MS || 60 * DAY_MS) // 60 hari
)
const DURATION_DAYS = Math.max(1, Math.round(DURATION_MS / DAY_MS))
const WATCHDOG_MS = 60_000
// Lama animasi tetap menyala setelah chat TERAKHIR di sebuah chat (lalu diam sampai ada chat baru)
const IDLE_MS = Math.max(5_000, Number(process.env.FAKE_ACTIVITY_IDLE_MS || 25_000))
// Jeda acak sebelum animasi muncul saat dipicu chat orang lain (efek bergantian antar akun)
const STAGGER_MIN_MS = Math.max(0, Number(process.env.FAKE_ACTIVITY_STAGGER_MIN_MS || 400))
const STAGGER_MAX_MS = Math.max(STAGGER_MIN_MS, Number(process.env.FAKE_ACTIVITY_STAGGER_MAX_MS || 4500))
const TICK_MS = 500

const READY_HOOKS_KEY = Symbol.for('raraa.userbot.ready.hooks.v1')
function readyHooks() {
  const existing = globalThis[READY_HOOKS_KEY]
  if (existing instanceof Map) return existing
  const hooks = new Map()
  globalThis[READY_HOOKS_KEY] = hooks
  return hooks
}

/**
 * Runtime global (selamat dari hot-reload modul).
 * - jobs   : 1 job per (user, jenis) — SATU loop berurutan, bukan ratusan timer
 * - clients: client userbot TERBARU per user (di-update tiap reconnect), job selalu
 *            mengambil client dari sini sehingga tidak "mati" setelah reconnect.
 */
const RUNTIME = globalThis[Symbol.for('meymel.fake.activity.v12')] ||= {
  jobs: new Map(),
  clients: new Map(),
  resuming: new Set(),
  manager: null,
  watchdog: null
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const withTimeout = (p, ms, label = 'TIMEOUT') =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(label)), ms))])

function fmtDate(ts) {
  if (!ts) return '-'
  return new Date(ts).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false }) + ' WIB'
}
function fmtLeft(ms) {
  const m = Math.max(0, Math.floor(ms / 60_000))
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  const mm = m % 60
  if (d) return `${d} hari ${h} jam`
  if (h) return `${h} jam ${mm} menit`
  return `${mm} menit`
}

function esc(v = '') {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function ensureDir() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
}

function readData() {
  try {
    if (!fs.existsSync(DATA_FILE)) return { users: {} }
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) || { users: {} }
  } catch {
    return { users: {} }
  }
}

function writeData(data) {
  ensureDir()
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2))
}

const KINDS = ['typing', 'record', 'upload', 'photo', 'stc', 'game']

// status string untuk mtcute setTyping (yang didukung luas)
const KIND_STATUS = {
  typing: 'typing',
  record: 'record_voice',
  upload: 'upload_video',
  photo: 'upload_photo',
  stc: 'choose_sticker',
  game: 'play_game'
}

// TL action murni (pola Celine / Telegram MTProto)
function mapTlAction(kindOrStatus) {
  const k = String(kindOrStatus || '')
  if (k === 'stc' || k === 'choose_sticker') return { _: 'sendMessageChooseStickerAction' }
  if (k === 'game' || k === 'play_game') return { _: 'sendMessageGamePlayAction' }
  if (k === 'record' || k === 'record_voice') return { _: 'sendMessageRecordAudioAction' }
  if (k === 'upload' || k === 'upload_video') return { _: 'sendMessageUploadVideoAction', progress: 45 }
  if (k === 'photo' || k === 'upload_photo') return { _: 'sendMessageUploadPhotoAction', progress: 45 }
  if (k === 'cancel') return { _: 'sendMessageCancelAction' }
  return { _: 'sendMessageTypingAction' }
}

// stc & game: JANGAN lewat setTyping(status string) — mtcute sering "Unknown object undefined"
const FORCE_RAW = new Set(['stc', 'game'])

const KIND_LABEL = {
  typing: 'FAKE TYPING',
  record: 'FAKE RECORD',
  upload: 'FAKE UPLOAD',
  photo: 'FAKE PHOTO',
  stc: 'FAKE STC',
  game: 'FAKE GAME'
}

const KIND_CMD = {
  typing: 'faketyping',
  record: 'fakerecord',
  upload: 'fakeupload',
  photo: 'fakephoto',
  stc: 'fakestc',
  game: 'fakegame'
}

const KIND_DESC = {
  typing: 'mengetik',
  record: 'merekam suara',
  upload: 'mengirim video',
  photo: 'mengirim gambar',
  stc: 'memilih stiker',
  game: 'bermain game'
}

function userState(userId) {
  const data = readData()
  const row = data.users?.[String(userId)] || {}
  const out = {}
  for (const k of KINDS) {
    out[k] = row[k] || { mode: 'off', chats: [], expiresAt: 0 }
  }
  return out
}

function saveKind(userId, kind, state) {
  const data = readData()
  data.users ||= {}
  const cur = data.users[String(userId)] || {}
  cur[kind] = state
  data.users[String(userId)] = cur
  writeData(data)
}

function jobKey(userId, kind) {
  return `${userId}:${kind}`
}

function getClient(userId) {
  try {
    const fromManager = RUNTIME.manager?.clients?.get?.(Number(userId))?.client
    if (fromManager) return fromManager
  } catch {}
  return RUNTIME.clients.get(Number(userId)) || null
}

function rememberClient(userId, client, manager) {
  const id = Number(userId || 0)
  if (!id || !client) return
  RUNTIME.clients.set(id, client)
  if (manager) RUNTIME.manager = manager
}

function stopJob(userId, kind) {
  const key = jobKey(userId, kind)
  const job = RUNTIME.jobs.get(key)
  if (!job) return 0
  const n = Math.max(1, activeTargets(job).length)
  job.alive = false
  RUNTIME.jobs.delete(key)
  return n
}

function stopAllKind(userId, kind) {
  return stopJob(userId, kind)
}

function stopAllUser(userId) {
  let n = 0
  const byKind = {}
  for (const kind of KINDS) {
    const c = stopJob(userId, kind)
    if (c) {
      n += c
      byKind[kind] = c
    }
  }
  return { n, byKind }
}

function activeTargets(job, now = Date.now()) {
  if (!job) return []
  return [...job.targets.values()].filter((t) => t.until > now)
}

/** Jumlah chat yang animasinya sedang menyala SEKARANG. */
function countRunning(userId, kind = null) {
  if (kind) return activeTargets(RUNTIME.jobs.get(jobKey(userId, kind))).length
  let n = 0
  for (const k of KINDS) n += activeTargets(RUNTIME.jobs.get(jobKey(userId, k))).length
  return n
}

function listRunning(userId) {
  const out = {}
  for (const k of KINDS) {
    const job = RUNTIME.jobs.get(jobKey(userId, k))
    out[k] = job ? activeTargets(job).map((t) => ({ chatKey: String(t.id), title: t.title, isGroup: t.isGroup })) : []
  }
  return out
}

const PERMANENT_ERR = /PEER_ID_INVALID|USER_IS_BLOCKED|USER_BANNED_IN_CHANNEL|CHAT_WRITE_FORBIDDEN|CHANNEL_PRIVATE|CHAT_ADMIN_REQUIRED|CHAT_RESTRICTED|USER_DEACTIVATED|INPUT_USER_DEACTIVATED|Unknown object|peer kosong|peer id undefined|USER_PRIVACY|CHANNEL_INVALID|CHAT_ID_INVALID/i

function floodSeconds(msg) {
  const m = String(msg).match(/FLOOD_WAIT_?(\d+)|wait of (\d+) seconds|retry after (\d+)/i)
  return m ? Number(m[1] || m[2] || m[3] || 0) : 0
}

/**
 * Loop ringan per (user, jenis). Tiap TICK_MS hanya mengirim ke chat yang SEDANG aktif
 * (ada pemicu dalam IDLE_MS terakhir). Chat sepi = tidak ada request sama sekali.
 */
async function runJob(job) {
  const { userId, kind } = job
  while (job.alive) {
    if (job.expiresAt && Date.now() >= job.expiresAt) {
      if (RUNTIME.jobs.get(jobKey(userId, kind)) === job) RUNTIME.jobs.delete(jobKey(userId, kind))
      job.alive = false
      saveKind(userId, kind, { mode: 'off', chats: [], expiresAt: 0 })
      console.log(`[FAKE ACTIVITY] user=${userId} kind=${kind} selesai (durasi habis)`)
      return
    }
    const now = Date.now()
    const client = getClient(userId)
    if (!client || now < job.pauseUntil) { await sleepAlive(job, 1000); continue }

    // buang chat lama yang sudah lama sepi (hemat memori) — hanya untuk mode dinamis
    if (job.mode !== 'chat' && job.targets.size > 300) {
      for (const [k, t] of job.targets) if (t.until < now - 600_000) job.targets.delete(k)
    }

    const due = []
    for (const t of job.targets.values()) {
      if (t.until > now && t.startAt <= now && t.nextAt <= now) due.push(t)
    }
    for (let i = 0; i < due.length && job.alive; i += CONCURRENCY) {
      if (Date.now() < job.pauseUntil) break
      const chunk = due.slice(i, i + CONCURRENCY)
      await Promise.all(chunk.map((t) => fireOne(job, client, t)))
      if (due.length > CONCURRENCY) await sleepAlive(job, GAP_MS)
    }
    await sleepAlive(job, TICK_MS)
  }
}

async function sleepAlive(job, ms) {
  const end = Date.now() + ms
  while (job.alive && Date.now() < end) await sleep(Math.min(1000, end - Date.now()))
}

async function fireOne(job, client, t) {
  if (!job.alive) return
  t.nextAt = Date.now() + REFRESH_MS
  try {
    await withTimeout(sendActivity(client, t.peer != null ? t.peer : t.id, job.kind), CALL_TIMEOUT_MS)
    t.fails = 0
    job.stats.sent++
  } catch (e) {
    const msg = String(e?.message || e?.errorMessage || e)
    job.stats.err++
    job.stats.lastErr = msg.slice(0, 100)
    const flood = floodSeconds(msg)
    if (flood) {
      job.pauseUntil = Date.now() + Math.min(flood, 600) * 1000 + 1000
      return
    }
    if (PERMANENT_ERR.test(msg)) {
      t.fails = (t.fails || 0) + 1
      if (t.fails >= 3) {
        // chat ini bermasalah: matikan sementara (tetap bisa dipicu lagi nanti, tapi diberi jeda 10 menit)
        t.until = 0
        t.blockedUntil = Date.now() + 600_000
        t.fails = 0
        job.stats.dropped++
      }
    }
    // error lain (timeout/jaringan) → abaikan, dicoba lagi di siklus berikutnya
  }
}

function startJob(userId, kind, mode, targets, expiresAt) {
  stopJob(userId, kind)
  const job = {
    userId, kind, mode,
    alive: true,
    expiresAt: expiresAt || 0,
    pauseUntil: 0,
    targets: new Map(),
    fixed: new Set(),          // mode "chat": hanya id ini yang boleh memicu
    stats: { sent: 0, err: 0, dropped: 0, lastErr: '' }
  }
  for (const t of targets || []) {
    const id = String(t.id)
    job.fixed.add(id)
    job.targets.set(id, {
      id: t.id,
      peer: t.peer != null ? t.peer : t.id,
      title: t.title || String(t.id),
      isGroup: Boolean(t.isGroup),
      fails: 0, until: 0, startAt: 0, nextAt: 0, blockedUntil: 0
    })
  }
  RUNTIME.jobs.set(jobKey(userId, kind), job)
  runJob(job).catch((e) => console.warn('[FAKE ACTIVITY] job crash', e?.message || e))
  return job
}

/** Apakah chat ini termasuk cakupan job (sesuai mode)? */
function jobAccepts(job, chat) {
  const id = String(chat?.id ?? '')
  if (!id) return false
  if (job.mode === 'chat') return job.fixed.has(id)
  if (chat?.isDeleted) return false
  if (job.mode === 'group') return isGroupChat(chat)
  if (job.mode === 'all') {
    if (chat?.isBot || String(chat?.type || '').toLowerCase() === 'bot') return false
    return isGroupChat(chat) || isPrivateChat(chat)
  }
  return false
}

/**
 * PEMICU: dipanggil tiap ada pesan di sebuah chat.
 * own=true  → pesan dari akun userbot sendiri (animasi langsung muncul)
 * own=false → pesan orang lain (animasi muncul dengan jeda acak agar bergantian antar akun)
 */
function triggerActivity(userId, chat, own = false) {
  if (!chat) return
  const now = Date.now()
  for (const kind of KINDS) {
    const job = RUNTIME.jobs.get(jobKey(userId, kind))
    if (!job || !job.alive) continue
    if (job.expiresAt && now >= job.expiresAt) continue
    if (!jobAccepts(job, chat)) continue
    const id = String(chat.id)
    let t = job.targets.get(id)
    if (!t) {
      t = {
        id: Number(chat.id),
        peer: chat,
        title: String(chat.title || chat.displayName || chat.username || chat.id),
        isGroup: isGroupChat(chat),
        fails: 0, until: 0, startAt: 0, nextAt: 0, blockedUntil: 0
      }
      job.targets.set(id, t)
    }
    if (t.blockedUntil && now < t.blockedUntil) continue
    if (chat && typeof chat === 'object') t.peer = chat      // peer terbaru
    const wasActive = t.until > now
    t.until = now + IDLE_MS
    if (!wasActive) {
      const jitter = STAGGER_MIN_MS + Math.floor(Math.random() * (STAGGER_MAX_MS - STAGGER_MIN_MS + 1))
      t.startAt = now + (own ? 0 : jitter)
      t.nextAt = t.startAt
    } else if (own) {
      t.nextAt = Math.min(t.nextAt, now)    // user sendiri chat → refresh segera
    }
  }
}

async function resolvePeerSafe(client, peerOrId) {
  if (peerOrId == null) throw new Error('peer kosong')

  // Sudah input peer TL
  if (typeof peerOrId === 'object' && peerOrId._ && /InputPeer|inputPeer/i.test(peerOrId._)) {
    return peerOrId
  }

  const id = typeof peerOrId === 'object'
    ? (peerOrId.id ?? peerOrId.chatId ?? peerOrId.channelId)
    : peerOrId

  if (id == null) throw new Error('peer id undefined')

  // mtcute resolvePeer
  if (typeof client.resolvePeer === 'function') {
    try {
      const p = await client.resolvePeer(id)
      if (p) return p
    } catch {}
    try {
      const p = await client.resolvePeer(peerOrId)
      if (p) return p
    } catch {}
  }

  // getPeer / getInputPeer
  if (typeof client.getInputPeer === 'function') {
    try {
      const p = await client.getInputPeer(id)
      if (p) return p
    } catch {}
  }

  // fallback: objek chat asli (kadang diterima setTyping)
  if (typeof peerOrId === 'object') return peerOrId
  return id
}

/**
 * Kirim activity. Untuk stc/game: MTProto murni (pola Celine).
 */
async function sendActivity(client, peerOrId, kind) {
  const peer = await resolvePeerSafe(client, peerOrId)
  if (peer == null) throw new Error('Unknown object undefined')

  const status = KIND_STATUS[kind] || 'typing'
  const action = mapTlAction(kind)

  // stc & game: langsung raw — hindari setTyping status string
  if (FORCE_RAW.has(kind)) {
    await client.call({
      _: 'messages.setTyping',
      peer,
      action
    })
    return true
  }

  // Lainnya: coba high-level dulu
  try {
    if (typeof client.setTyping === 'function') {
      await client.setTyping({ peerId: peer, status })
      return true
    }
  } catch {}

  try {
    if (typeof client.setTyping === 'function') {
      await client.setTyping(peer, status)
      return true
    }
  } catch {}

  // Raw fallback
  await client.call({
    _: 'messages.setTyping',
    peer,
    action
  })
  return true
}

/** Channel broadcast murni (bukan supergroup) — tidak ikut mode group */
function isBroadcastChannel(chat) {
  if (!chat) return false
  // mtcute: channel broadcast = isChannel && !isGroup/!isSupergroup
  if (chat.isChannel && !chat.isGroup && !chat.isSupergroup) return true
  const type = String(chat.type || chat.chatType || chat._ || '').toLowerCase()
  if (type === 'channel' || type === 'chattype.channel') return true
  // title-only heuristic: jangan andalkan ini; type di atas cukup
  return false
}

function isGroupChat(chat) {
  if (!chat) return false
  // Channel broadcast tidak dihitung group
  if (isBroadcastChannel(chat)) return false
  if (chat.isGroup || chat.isSupergroup) return true
  // Beberapa client menandai supergroup sebagai isChannel+isGroup
  if (chat.isChannel && chat.isGroup) return true
  const type = String(chat.type || chat.chatType || chat._ || '').toLowerCase()
  if (type.includes('supergroup')) return true
  if (type === 'chat' || type === 'group' || type === 'chattype.group' || type === 'chattype.supergroup') return true
  return false
}

function isPrivateChat(chat) {
  if (!chat) return false
  if (isBroadcastChannel(chat)) return false
  if (chat.isPrivate || chat.isUser) return true
  const type = String(chat.type || chat.chatType || chat._ || '').toLowerCase()
  return type.includes('user') || type.includes('private')
}

function extractChatFromDialog(dialog) {
  return dialog?.peer || dialog?.chat || dialog?.dialog?.peer || dialog
}

async function listDialogChats(client, { groupsOnly = false } = {}) {
  const out = []
  const seen = new Set()

  const push = (chat) => {
    if (!chat) return
    const id = Number(chat.id ?? chat.chatId ?? 0)
    if (!id || seen.has(id)) return
    if (chat.isDeleted) return      // akun terhapus → INPUT_USER_DEACTIVATED
    if (chat.isBot) return
    const group = isGroupChat(chat)
    const priv = isPrivateChat(chat)
    if (groupsOnly && !group) return
    if (!groupsOnly && !group && !priv) return
    seen.add(id)
    out.push({
      id,
      peer: chat,
      isGroup: Boolean(group),
      title: String(chat.title || chat.displayName || chat.username || id)
    })
  }

  try {
    if (typeof client.iterDialogs === 'function') {
      const iterate = (async () => {
        let n = 0
        for await (const dialog of client.iterDialogs({ limit: 500 })) {
          push(extractChatFromDialog(dialog))
          if (++n >= 500) break
        }
      })()
      // Batas 40 detik — kalau lambat, pakai hasil parsial (tidak menggantung di "Menghitung target…")
      await withTimeout(iterate, 40_000, 'DIALOG_TIMEOUT').catch((e) => {
        console.warn('[FAKE ACTIVITY] iterDialogs', e?.message || e)
      })
    }
  } catch (e) {
    console.warn('[FAKE ACTIVITY] iterDialogs', e?.message || e)
  }

  if (!out.length && typeof client.getDialogs === 'function') {
    try {
      const dialogs = await withTimeout(client.getDialogs({ limit: 500 }), 40_000, 'DIALOG_TIMEOUT')
      const list = Array.isArray(dialogs) ? dialogs : (dialogs?.dialogs || dialogs?.items || [])
      for (const d of list) push(extractChatFromDialog(d))
    } catch (e) {
      console.warn('[FAKE ACTIVITY] getDialogs', e?.message || e)
    }
  }

  return out
}

function parseMode(args = []) {
  const a = args.map((x) => String(x || '').toLowerCase()).filter(Boolean)
  if (!a.length) return { mode: 'help' }
  if (['on', 'chat', 'here'].includes(a[0])) return { mode: 'chat' }
  if (['off', 'stop'].includes(a[0])) return { mode: 'off' }
  if (['group', 'groups'].includes(a[0])) return { mode: 'group' }
  if (a[0] === 'all') return { mode: 'all' }
  if (a[0] === 'status') return { mode: 'status' }
  return { mode: 'help' }
}

function helpHtml(rich, kind, prefix) {
  const label = KIND_LABEL[kind]
  const cmd = KIND_CMD[kind]
  const p = String(prefix || '.')
  return `
<h2>${rich.emoji('status')} ${esc(label)}</h2>
<p>Indikator <b>${esc(KIND_DESC[kind])}</b> palsu. Aktif nonstop <b>${DURATION_DAYS} hari</b> atau sampai dimatikan.</p>
<pre>${esc(p)}${cmd} on</pre>
<pre>${esc(p)}${cmd} group</pre>
<pre>${esc(p)}${cmd} all</pre>
<pre>${esc(p)}${cmd} off</pre>
<table bordered striped>
<tr><th>Mode</th><th>Keterangan</th></tr>
<tr><td><b>on</b></td><td>Hanya chat ini</td></tr>
<tr><td><b>group</b></td><td>Semua grup (serentak)</td></tr>
<tr><td><b>all</b></td><td>Grup + private</td></tr>
<tr><td><b>off</b></td><td>Matikan</td></tr>
</table>
<blockquote>Kontrol: <code>${esc(p)}activity</code> · matikan semua: <code>${esc(p)}activity off</code></blockquote>`
}

async function activateTargets(client, userId, kind, targets, mode) {
  const startedAt = Date.now()
  const expiresAt = startedAt + DURATION_MS
  const fail = []

  // Mode "chat ini" (1 target): validasi langsung supaya error jelas.
  // Mode group/all: LANGSUNG jalan di background (tanpa menunggu ratusan chat satu-per-satu).
  let list = targets
  if (mode === 'chat') {
    list = []
    for (const t of targets) {
      try {
        await withTimeout(sendActivity(client, t.peer != null ? t.peer : t.id, kind), CALL_TIMEOUT_MS)
        list.push(t)
      } catch (e) {
        const errMsg = String(e?.message || e?.errorMessage || e).slice(0, 120)
        if (/FLOOD|TIMEOUT|NETWORK|WAIT/i.test(errMsg)) list.push(t)
        else fail.push({ ...t, error: errMsg })
      }
    }
  }

  if (list.length) {
    startJob(userId, kind, mode, list, expiresAt)
    saveKind(userId, kind, {
      mode,
      chats: list.map((t) => ({ id: t.id, title: t.title, isGroup: Boolean(t.isGroup) })),
      startedAt,
      expiresAt
    })
  }
  return { ok: list, fail, expiresAt }
}

async function activateDynamic(userId, kind, mode) {
  const startedAt = Date.now()
  const expiresAt = startedAt + DURATION_MS
  startJob(userId, kind, mode, [], expiresAt)
  saveKind(userId, kind, { mode, chats: [], startedAt, expiresAt })
  return { ok: [{ id: 0, title: 'dinamis' }], fail: [], expiresAt }
}

async function handleKind(ctx, kind) {
  const { client, msg, self, rich, prefix, args, rawArgs } = ctx
  const userId = Number(self?.id || 0)
  rememberClient(userId, client, ctx.manager)
  const chatId = Number(msg?.chat?.id || 0)
  const parsed = parseMode(args?.length ? args : String(rawArgs || '').trim().split(/\s+/))
  const state = userState(userId)[kind] || { mode: 'off', chats: [] }
  const pfx = String(prefix || '.')
  const runningCount = countRunning(userId, kind)

  if (parsed.mode === 'help') {
    return rich.reply(helpHtml(rich, kind, pfx), {
      title: KIND_LABEL[kind],
      description: 'Panduan'
    })
  }

  if (parsed.mode === 'status') {
    const exp = Number(state.expiresAt || 0)
    const job = RUNTIME.jobs.get(jobKey(userId, kind))
    return rich.reply(`
<h2>${rich.emoji('status')} ${esc(KIND_LABEL[kind])}</h2>
<table bordered striped>
<tr><th>Mode</th><td><b>${esc(String(state.mode || 'off').toUpperCase())}</b></td></tr>
<tr><th>Status</th><td><b>${job ? 'NYALA' : 'MATI'}</b></td></tr>
<tr><th>Chat aktif</th><td><b>${runningCount}</b></td></tr>
<tr><th>Target tersimpan</th><td><b>${Array.isArray(state.chats) ? state.chats.length : 0}</b></td></tr>
<tr><th>Selesai</th><td><b>${exp > Date.now() ? esc(fmtDate(exp)) : '-'}</b></td></tr>
<tr><th>Sisa durasi</th><td><b>${exp > Date.now() ? esc(fmtLeft(exp - Date.now())) : '-'}</b></td></tr>
${job ? `<tr><th>Terkirim / error</th><td>${job.stats.sent} / ${job.stats.err}${job.stats.dropped ? ` • ${job.stats.dropped} chat dilewati` : ''}</td></tr>` : ''}
</table>`, { title: KIND_LABEL[kind], description: state.mode })
  }

  if (parsed.mode === 'off') {
    const stopped = stopAllKind(userId, kind)
    saveKind(userId, kind, { mode: 'off', chats: [], expiresAt: 0 })
    if (stopped === 0 && runningCount === 0 && String(state.mode || 'off') === 'off') {
      return rich.reply(`
<h2>${rich.emoji('info')} ${esc(KIND_LABEL[kind])}</h2>
<table bordered striped>
<tr><th>Status</th><td><b>SUDAH MATI</b></td></tr>
</table>
<blockquote>Fitur ini memang tidak nyala dari tadi. Tidak ada yang perlu dimatikan.</blockquote>`, {
        title: KIND_LABEL[kind],
        description: 'Sudah mati'
      })
    }
    return rich.reply(`
<h2>${rich.emoji('check')} ${esc(KIND_LABEL[kind])} OFF</h2>
<table bordered striped>
<tr><th>Status</th><td><b>DIMATIKAN</b></td></tr>
<tr><th>Chat dihentikan</th><td><b>${stopped}</b></td></tr>
</table>`, { title: `${KIND_LABEL[kind]} OFF`, description: 'Dimatikan' })
  }

  const modeLabel = parsed.mode === 'chat' ? 'chat ini' : parsed.mode
  const pending = await sendPending(msg, client, `Menghitung Target ${modeLabel}...`)

  try {
    stopAllKind(userId, kind)
    let targets = []
    if (parsed.mode === 'chat') {
      const type = String(msg?.chat?.type || '').toLowerCase()
      const isGroup = msg?.chat?.isGroup || ['chat', 'group', 'supergroup', 'channel'].includes(type)
      targets = [{
        id: chatId,
        peer: msg?.chat || msg?.peer || chatId,
        isGroup: Boolean(isGroup),
        title: String(msg?.chat?.title || msg?.chat?.username || chatId)
      }]
    } else {
      // group / all: TIDAK perlu hitung dialog — siaga & menunggu pemicu chat masuk.
      targets = [{ id: 0, title: 'dinamis', isGroup: parsed.mode === 'group', dynamic: true }]
    }

    if (!targets.length) {
      await clearPending(client, pending)
      return rich.reply(`
<h2>${rich.emoji('cancel')} ${esc(KIND_LABEL[kind])}</h2>
<p>Tidak ada target untuk mode <b>${esc(parsed.mode)}</b>.</p>`, {
        title: KIND_LABEL[kind],
        description: 'Tidak ada target'
      })
    }

    const dynamic = parsed.mode !== 'chat'
    const { ok, fail, expiresAt } = dynamic
      ? await activateDynamic(userId, kind, parsed.mode)
      : await activateTargets(client, userId, kind, targets, parsed.mode)
    if (!dynamic && ok.length) {
      // chat ini: nyalakan sekali langsung supaya terlihat aktif
      triggerActivity(userId, ok[0].peer && typeof ok[0].peer === 'object' ? ok[0].peer : { id: ok[0].id }, true)
    }
    await clearPending(client, pending)
    if (!ok.length) {
      return rich.reply(`
<h2>${rich.emoji('cancel')} ${esc(KIND_LABEL[kind])} GAGAL</h2>
<p>Tidak ada target yang bisa dikirimi indikator.</p>
${fail.length ? `<blockquote><code>${esc(String(fail[0].error || '').slice(0, 120))}</code></blockquote>` : ''}`, {
        title: KIND_LABEL[kind],
        description: 'Gagal'
      })
    }

    const reportFail = fail.filter((t) => !t.skip).slice(0, 12)
    const skipped = fail.filter((t) => t.skip).length
    const failRows = reportFail.map((t) =>
      `<tr><td>${esc(t.title)}</td><td><code>${esc(t.error || 'gagal')}</code></td></tr>`
    ).join('')
    const days = DURATION_DAYS

    return rich.reply(`
<h2>${rich.emoji('check')} ${esc(KIND_LABEL[kind])} AKTIF</h2>
<table bordered striped>
<tr><th>Mode</th><td><b>${esc(parsed.mode.toUpperCase())}</b></td></tr>
<tr><th>Indikator</th><td><b>${esc(KIND_DESC[kind])}</b></td></tr>
<tr><th>Cakupan</th><td><b>${dynamic ? (parsed.mode === 'group' ? 'Semua grup' : 'Semua grup + private') : '1 chat'}</b></td></tr>
<tr><th>Pola</th><td><b>Siaga — menyala saat ada chat, diam saat sepi (${Math.round(IDLE_MS / 1000)} dtk)</b></td></tr>
${fail.length ? `<tr><th>Gagal</th><td><b>${fail.length}</b></td></tr>` : ''}
<tr><th>Durasi</th><td><b>${days} hari</b></td></tr>
<tr><th>Selesai</th><td><b>${esc(fmtDate(expiresAt))}</b></td></tr>
</table>
${reportFail.length ? `<blockquote>Grup yang gagal (bukan channel).</blockquote>
<table bordered striped>
<tr><th>Grup</th><th>Error</th></tr>
${failRows}
</table>` : ''}
${skipped ? `<blockquote>${skipped} channel/izin admin dilewati (mode group hanya untuk grup).</blockquote>` : ''}
<ul>
<li><input type="checkbox" checked>Pemicu: chat orang lain &amp; chat kamu sendiri</li>
<li><input type="checkbox" checked>Tersimpan di database — auto-nyala lagi setelah restart / reconnect</li>
<li><input type="checkbox" checked>Matikan: <code>${esc(pfx)}${KIND_CMD[kind]} off</code></li>
<li><input type="checkbox" checked>Kontrol semua: <code>${esc(pfx)}activity</code></li>
</ul>`, {
      title: `${KIND_LABEL[kind]} AKTIF`,
      description: `${parsed.mode} · ${days}h`
    })
  } catch (error) {
    await clearPending(client, pending)
    return rich.reply(`
<h2>${rich.emoji('cancel')} ${esc(KIND_LABEL[kind])} GAGAL</h2>
<p><code>${esc(String(error?.message || error).slice(0, 200))}</code></p>`, {
      title: KIND_LABEL[kind],
      description: 'Error'
    })
  }
}

async function resumeUser(client, userId) {
  if (!client || !userId) return
  rememberClient(userId, client)
  if (RUNTIME.resuming.has(userId)) return
  RUNTIME.resuming.add(userId)
  try {
    const state = userState(userId)
    const now = Date.now()

    for (const kind of KINDS) {
      const st = state[kind]
      if (!st || st.mode === 'off') continue
      const exp = Number(st.expiresAt || 0)
      if (exp && exp <= now) {
        saveKind(userId, kind, { mode: 'off', chats: [], expiresAt: 0 })
        continue
      }
      if (RUNTIME.jobs.has(jobKey(userId, kind))) continue   // job hidup & otomatis memakai client terbaru

      const saved = Array.isArray(st.chats) ? st.chats : []
      let targets = []
      if (st.mode === 'chat') {
        targets = saved.map((c) => ({
          id: Number(c.id || c),
          peer: Number(c.id || c),
          isGroup: Boolean(c.isGroup),
          title: String(c.title || c.id || c)
        }))
        if (!targets.length) continue
      }
      if (RUNTIME.jobs.has(jobKey(userId, kind))) continue
      startJob(userId, kind, st.mode, targets, exp || (now + DURATION_MS))
      console.log(`[FAKE ACTIVITY] RESUME user=${userId} kind=${kind} mode=${st.mode} targets=${targets.length} selesai=${fmtDate(exp)}`)
    }
  } finally {
    RUNTIME.resuming.delete(userId)
  }
}

/** Watchdog: kalau job hilang (restart proses) tapi masih ada di database & belum habis → nyalakan lagi. */
function ensureWatchdog() {
  if (RUNTIME.watchdog) return
  const tick = async () => {
    try {
      const data = readData()
      for (const [uid, row] of Object.entries(data.users || {})) {
        const userId = Number(uid)
        const needs = KINDS.some((k) => row?.[k] && row[k].mode && row[k].mode !== 'off' && !RUNTIME.jobs.has(jobKey(userId, k)))
        if (!needs) continue
        const client = getClient(userId)
        if (client) await resumeUser(client, userId)
      }
    } catch (e) {
      console.warn('[FAKE ACTIVITY] watchdog', e?.message || e)
    }
  }
  RUNTIME.watchdog = setInterval(tick, WATCHDOG_MS)
  RUNTIME.watchdog.unref?.()
}

async function handleControl(ctx) {
  const { client, self, rich, prefix, args, rawArgs } = ctx
  const userId = Number(self?.id || 0)
  rememberClient(userId, client, ctx.manager)
  const pfx = String(prefix || '.')
  const a = (args?.length ? args : String(rawArgs || '').trim().split(/\s+/))
    .map((x) => String(x || '').toLowerCase())
    .filter(Boolean)

  // pastikan resume dulu
  try { await resumeUser(client, userId) } catch {}

  if (a[0] === 'off' || a[0] === 'stop' || a[0] === 'stopall') {
    const { n, byKind } = stopAllUser(userId)
    const data = readData()
    const cur = data.users?.[String(userId)] || {}
    for (const k of KINDS) cur[k] = { mode: 'off', chats: [], expiresAt: 0 }
    data.users = data.users || {}
    data.users[String(userId)] = cur
    writeData(data)

    if (n === 0) {
      return rich.reply(`
<h2>${rich.emoji('info')} ACTIVITY CONTROL</h2>
<table bordered striped>
<tr><th>Status</th><td><b>SEMUA SUDAH MATI</b></td></tr>
</table>
<blockquote>Tidak ada activity yang nyala dari tadi.</blockquote>`, {
        title: 'Activity Control',
        description: 'Semua mati'
      })
    }

    const rows = Object.entries(byKind).map(([k, c]) =>
      `<tr><td>${esc(KIND_LABEL[k] || k)}</td><td><b>${c}</b></td></tr>`
    ).join('')

    return rich.reply(`
<h2>${rich.emoji('check')} SEMUA ACTIVITY DIMATIKAN</h2>
<table bordered striped>
<tr><th>Total chat dihentikan</th><td><b>${n}</b></td></tr>
</table>
<table bordered striped>
<tr><th>Jenis</th><th>Dihentikan</th></tr>
${rows}
</table>`, { title: 'Activity Control', description: `${n} dihentikan` })
  }

  const running = listRunning(userId)
  const state = userState(userId)
  let total = 0
  // Layout vertikal (tabel 2 kolom per jenis) biar teks tanggal/mode
  // punya ruang penuh — tidak bertumpuk seperti tabel 7 kolom di mobile.
  const blocks = []
  for (const k of KINDS) {
    const list = running[k] || []
    total += list.length
    const saved = state[k] || {}
    const mode = saved.mode || 'off'
    const targetCount = Array.isArray(saved.chats) ? saved.chats.length : list.length
    const exp = Number(saved.expiresAt || 0)
    const active = exp > Date.now() && mode !== 'off'
    const left = active ? fmtLeft(exp - Date.now()) : '-'
    const until = active ? fmtDate(exp) : '-'
    const status = list.length ? 'NYALA' : 'MATI'
    const label = KIND_LABEL[k] || k
    blocks.push(`
<table bordered striped>
<tr><th colspan="2">${esc(label)}</th></tr>
<tr><th>Status</th><td><b>${status}</b></td></tr>
<tr><th>Mode</th><td>${esc(mode)}</td></tr>
<tr><th>Total target</th><td><b>${targetCount}</b></td></tr>
<tr><th>Chat aktif</th><td>${list.length}</td></tr>
<tr><th>Selesai</th><td>${esc(until)}</td></tr>
<tr><th>Sisa</th><td>${esc(left)}</td></tr>
</table>`.trim())
  }

  return rich.reply(`
<h2>${rich.emoji('status')} ACTIVITY CONTROL</h2>
<p>Ringkasan fake activity. Kolom <b>Chat aktif</b> = jumlah chat yang sedang dikirimi indikator. Durasi default <b>${DURATION_DAYS} hari</b>.</p>
${blocks.join('\n')}
<pre>${esc(pfx)}activity off</pre>
<blockquote>Total chat aktif: <b>${total}</b> · Auto-resume setelah restart / reconnect selama belum off & belum melewati waktu selesai.</blockquote>`, {
    title: 'Activity Control',
    description: `${total} chat aktif`
  })
}

export default function register({ registry }) {
  const map = [
    ['faketyping', 'typing', ['ftyping']],
    ['fakerecord', 'record', ['frecord']],
    ['fakeupload', 'upload', ['fupload']],
    ['fakephoto', 'photo', ['fphoto']],
    ['fakestc', 'stc', ['fsticker', 'fakesticker']],
    ['fakegame', 'game', ['fgame']]
  ]

  for (const [cmd, kind, aliases] of map) {
    registry.register([cmd, ...aliases], (ctx) => handleKind(ctx, kind), {
      description: `${KIND_LABEL[kind]} — ${KIND_DESC[kind]} (${DURATION_DAYS} hari, persist)`,
      usage: `{prefix}${cmd} [on|group|all|off]`,
      category: 'Activity Fake',
      emoji: 'status'
    })
  }

  registry.register(['activity', 'fakeactivity', 'actctrl', 'celactivity'], (ctx) => handleControl(ctx), {
    description: 'Lihat & matikan semua fake activity',
    usage: '{prefix}activity [off]',
    category: 'Activity Fake',
    emoji: 'status'
  })

  ensureWatchdog()

  // Resume setiap kali userbot online (start, restart, reconnect) — tidak bergantung pada pesan masuk
  readyHooks().set('activity-fake-resume', async ({ client, self, manager, userId }) => {
    const uid = Number(userId || self?.id || 0)
    rememberClient(uid, client, manager)
    setTimeout(() => { resumeUser(client, uid).catch((e) => console.warn('[FAKE ACTIVITY] resume', e?.message || e)) }, 4000).unref?.()
    return true
  })

  // PEMICU utama: setiap pesan masuk (orang lain) di grup/PM → nyalakan animasi di chat itu
  if (typeof registry.registerIncoming === 'function') {
    registry.registerIncoming(async (ctx) => {
      try {
        const uid = Number(ctx?.self?.id || 0)
        if (!uid) return
        rememberClient(uid, ctx.client, ctx.manager)
        const chat = ctx?.msg?.chat
        if (!chat || Number(chat.id) === uid) return          // abaikan Saved Messages
        triggerActivity(uid, chat, false)
      } catch (e) {
        console.warn('[FAKE ACTIVITY] incoming', e?.message || e)
      }
    }, { name: 'activity-fake-trigger' })
  }

  // PEMICU: akun userbot sendiri mengetik/chat (teks biasa, bukan command) → animasi juga muncul
  if (typeof registry.registerOwnText === 'function') {
    registry.registerOwnText(async (ctx) => {
      try {
        const uid = Number(ctx?.self?.id || 0)
        const chat = ctx?.msg?.chat
        if (!uid || !chat || Number(chat.id) === uid) return
        triggerActivity(uid, chat, true)
      } catch {}
    }, { name: 'activity-fake-own' })
  }
}
