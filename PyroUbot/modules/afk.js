import fs from 'node:fs'
import path from 'node:path'
import { Dispatcher, filters } from '@mtcute/dispatcher'

export const meta = {
  title: 'AFK Premium',
  description: 'Mode AFK per akun userbot dengan auto-notif private, mention, dan reply group.',
  usage: '{prefix}afk [alasan] • {prefix}unfk • {prefix}afkstatus',
  category: 'Utility',
  emoji: 'premium'
}

const DATA_FILE = path.resolve(
  process.cwd(),
  process.env.AFK_DATA_FILE || './data/afk.json'
)

const BACKUP_FILE = `${DATA_FILE}.bak`
const TMP_FILE = `${DATA_FILE}.tmp`

// Auto-balasan AFK muncul setiap pesan masuk (PM / reply / mention).
// Jeda anti-spam sangat pendek hanya untuk menghindari double-fire event yang sama.
const MIN_GAP_MS = Math.max(
  800,
  Number(process.env.AFK_MIN_GAP_MS || 800)
)

// Pesan balasan AFK otomatis dihapus setelah N detik agar tidak menumpuk.
const AUTO_DELETE_MS = Math.max(
  3000,
  Number(process.env.AFK_AUTO_DELETE_SECONDS || 7) * 1000
)

const RUNTIME_KEY = Symbol.for('raraa.afk.runtime.v2')
const runtime = globalThis[RUNTIME_KEY] ||= {
  legacyClients: new WeakSet(),
  cooldown: new Map()
}

const READY_HOOKS_KEY = Symbol.for('raraa.userbot.ready.hooks.v1')
function readyHooks() {
  const existing = globalThis[READY_HOOKS_KEY]
  if (existing instanceof Map) return existing
  const hooks = new Map()
  globalThis[READY_HOOKS_KEY] = hooks
  return hooks
}

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function defaultData() {
  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    users: {}
  }
}

function normalizeRow(row = {}) {
  return {
    enabled: Boolean(row.enabled),
    reason: String(row.reason || ''),
    since: String(row.since || ''),
    username: String(row.username || ''),
    displayName: String(row.displayName || ''),
    repliedCount: Math.max(0, Number(row.repliedCount || 0) || 0),
    channel: String(row.channel || ''),
    audioAfk: String(row.audioAfk || ''),
    photoAfk: String(row.photoAfk || '')
  }
}

function normalizeData(raw = {}) {
  const users = {}
  for (const [userId, row] of Object.entries(raw?.users || {})) {
    users[String(userId)] = normalizeRow(row)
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

function readOne(file) {
  try {
    if (!fs.existsSync(file)) return null
    return normalizeData(JSON.parse(fs.readFileSync(file, 'utf8')))
  } catch {
    return null
  }
}

function readData() {
  ensureDir()

  const primary = readOne(DATA_FILE)
  if (primary) return primary

  const backup = readOne(BACKUP_FILE)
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

function getAfk(userId) {
  return normalizeRow(
    readData().users[String(userId)] || {}
  )
}

function setAfk(userId, row) {
  updateData((data) => {
    data.users[String(userId)] = normalizeRow(row)
  })
  return getAfk(userId)
}

function clearAfk(userId) {
  const previous = getAfk(userId)

  updateData((data) => {
    data.users[String(userId)] = normalizeRow({
      ...previous,
      enabled: false
    })
  })

  return previous
}

function bumpReplied(userId) {
  let next = 0
  updateData((data) => {
    const cur = normalizeRow(data.users[String(userId)] || {})
    next = (cur.repliedCount || 0) + 1
    data.users[String(userId)] = normalizeRow({
      ...cur,
      repliedCount: next
    })
  })
  return next
}

function formatDuration(ms = 0) {
  const total = Math.max(0, Math.floor(Number(ms) || 0))
  const seconds = Math.floor(total / 1000)
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  const parts = []
  if (days) parts.push(`${days} hari`)
  if (hours) parts.push(`${hours} jam`)
  if (minutes) parts.push(`${minutes} menit`)
  if (!parts.length || secs) parts.push(`${secs} detik`)

  return parts.slice(0, 3).join(' ')
}

function sinceText(value = '') {
  if (!value) return '-'
  const time = new Date(value)
  if (Number.isNaN(time.getTime())) return '-'

  return time.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta'
  })
}

function senderName(msg) {
  const sender = msg?.sender
  if (sender?.username) return `@${sender.username}`

  return String(
    sender?.displayName ||
    [sender?.firstName, sender?.lastName].filter(Boolean).join(' ') ||
    sender?.id ||
    'Telegram User'
  )
}

function isPrivateChat(msg) {
  const type = String(msg?.chat?.type || '').toLowerCase()
  return Boolean(
    type === 'user' ||
    type === 'private' ||
    msg?.chat?.isPrivate === true
  )
}

function isGroupChat(msg) {
  const type = String(msg?.chat?.type || '').toLowerCase()
  return Boolean(
    msg?.chat?.isGroup === true ||
    type === 'chat' ||
    type === 'group' ||
    type === 'supergroup'
  )
}

/** Saved Messages / chat dengan diri sendiri — jangan kirim auto-AFK di sini. */
function isSavedMessages(msg, selfId) {
  const chatId = Number(msg?.chat?.id || 0)
  const self = Number(selfId || 0)
  if (!chatId || !self) return false
  if (chatId === self) return true
  const type = String(msg?.chat?.type || '').toLowerCase()
  if (type === 'self' || type === 'saved') return true
  if (msg?.chat?.isSelf === true) return true
  return false
}

function isBotChat(msg) {
  if (msg?.sender?.isBot === true || msg?.sender?.bot === true) return true
  if (msg?.chat?.isBot === true || msg?.chat?.bot === true) return true
  const type = String(msg?.chat?.type || '').toLowerCase()
  if (type === 'bot') return true
  return false
}

async function repliedToSelf(client, msg, selfId) {
  try {
    const replied = await client.getReplyTo(msg)
    if (!replied) return false

    let sender = null
    try {
      sender = await replied.getCompleteSender()
    } catch {}

    sender ||= replied.sender || null
    return Number(sender?.id || 0) === Number(selfId)
  } catch {
    return false
  }
}

function mentionedSelf(msg, self) {
  const selfId = Number(self?.id || 0)
  const username = String(self?.username || '').replace(/^@/, '').toLowerCase()
  if (!selfId && !username) return false

  // mtcute: mentionedUsers / entities
  const mentioned = msg?.mentionedUsers || msg?.mentioned || []
  for (const u of mentioned) {
    if (Number(u?.id || 0) === selfId) return true
    if (username && String(u?.username || '').toLowerCase() === username) return true
  }

  const entities = msg?.entities || msg?.textWithEntities?.entities || []
  for (const ent of entities) {
    const type = String(ent?.type || ent?._ || '').toLowerCase()
    if (type.includes('mention')) {
      const offset = Number(ent.offset || 0)
      const length = Number(ent.length || 0)
      const text = String(msg?.text || msg?.rawText || '')
      const slice = text.slice(offset, offset + length).replace(/^@/, '').toLowerCase()
      if (username && slice === username) return true
    }
    if (type.includes('text_mention') || type.includes('textmention')) {
      if (Number(ent?.userId || ent?.user?.id || 0) === selfId) return true
    }
  }

  // Fallback: plain text contains @username
  if (username) {
    const text = String(msg?.text || msg?.rawText || '')
    if (new RegExp(`(^|\\s)@${username}\\b`, 'i').test(text)) return true
  }

  return false
}

function cooldownKey(selfId, msg) {
  // Per pesan — hindari double event pada message_id yang sama
  return [
    Number(selfId || 0),
    Number(msg?.chat?.id || 0),
    Number(msg?.id || msg?.messageId || 0)
  ].join(':')
}

function shouldNotify(selfId, msg) {
  const key = cooldownKey(selfId, msg)
  const last = Number(runtime.cooldown.get(key) || 0)
  const now = Date.now()

  if (now - last < MIN_GAP_MS) return false

  runtime.cooldown.set(key, now)

  // Bersihkan cache lama agar tidak membengkak
  if (runtime.cooldown.size > 5000) {
    for (const [k, ts] of runtime.cooldown) {
      if (now - Number(ts) > 60_000) runtime.cooldown.delete(k)
    }
  }

  return true
}

function profileButton(rich, self) {
  const username = String(self?.username || '').replace(/^@/, '')
  if (!username) return undefined

  return {
    inline_keyboard: [[
      rich.button('BUKA PROFIL USERBOT', {
        url: `https://t.me/${username}`,
        style: 'primary',
        emoji: 'premium'
      })
    ]]
  }
}

function displayUsername(self) {
  return self?.username
    ? `@${esc(self.username)}`
    : `<code>${self?.id || '-'}</code>`
}

function channelLabel(row) {
  if (row.channel) return esc(row.channel)
  return '0 · URL akun 0'
}

function mediaLabel(value, empty = 'belum diset') {
  return value ? esc(value) : empty
}

/** Kartu saat .afk dijalankan */
function enableAfkHtml(rich, self, row, prefix) {
  return `
<h2>${rich.emoji('premium')} Mode AFK Aktif</h2>
<table bordered striped>
<tr><th>Info</th><th>Nilai</th></tr>
<tr><td>${rich.emoji('status')} Status</td><td><b>AFK</b></td></tr>
<tr><td>${rich.emoji('info')} Alasan</td><td>${esc(row.reason)}</td></tr>
<tr><td>${rich.emoji('time')} Sejak</td><td><code>${esc(sinceText(row.since))} WIB</code></td></tr>
<tr><td>${rich.emoji('user')} Akun</td><td>${displayUsername(self)}</td></tr>
</table>
<ul>
<li><input type="checkbox" checked>PM dan mention dibalas dengan Rich Message</li>
<li><input type="checkbox" checked>Balasan otomatis setiap pesan masuk / reply / tag</li>
<li><input type="checkbox" checked>Pesan AFK otomatis hilang dalam 7 detik</li>
<li><input type="checkbox" checked>AFK aktif sampai Anda kirim ${esc(prefix)}unafk</li>
</ul>`
}

/** Balasan otomatis AFK — hanya checklist di dalam DETAIL OFFLINE */
function afkReplyHtml(rich, self, row, msg, trigger) {
  const since = row.since ? new Date(row.since).getTime() : Date.now()
  const duration = formatDuration(Date.now() - since)
  const uname = self?.username
    ? `https://t.me/${self.username}`
    : String(self?.id || '-')
  const linkLabel = self?.username
    ? `${esc(self.username)}.t.me`
    : esc(String(self?.id || '-'))

  return `
<table bordered striped>
<tr><th>Info</th><th>Detail</th></tr>
<tr><td>${rich.emoji('status')} AKUN TELEGRAM</td><td><a href="${esc(uname)}">${linkLabel}</a></td></tr>
</table>
<details>
<summary>DETAIL OFFLINE</summary>
<ul>
<li><input type="checkbox" checked>TUNGGU SAMPAI ${self?.username ? esc(self.username) : 'USERBOT'} ONLINE</li>
<li><input type="checkbox" checked>NANTI AKAN DI BALAS KOK</li>
<li><input type="checkbox" checked>MOHON UNTUK TIDAK SPAM</li>
</ul>
</details>
<table bordered striped>
<tr><th>Info</th><th>Detail</th></tr>
<tr><td>${rich.emoji('cancel')} SEDANG OFFLINE</td><td>MOHON TUNGGU SEBENTAR</td></tr>
<tr><td>${rich.emoji('info')} ALASAN</td><td>${esc(row.reason || 'Tidak ada alasan.')}</td></tr>
<tr><td>${rich.emoji('time')} SUDAH AFK</td><td>${esc(duration)}</td></tr>
</table>`
}

/** Kartu saat .unafk — layout AFK Dimatikan */
function disableAfkHtml(rich, self, previous, durationText) {
  return `
<h2>${rich.emoji('check')} AFK Dimatikan</h2>
<table bordered striped>
<tr><th>Info</th><th>Nilai</th></tr>
<tr><td>${rich.emoji('chart')} Status</td><td><b>Kembali aktif</b></td></tr>
<tr><td>${rich.emoji('time')} Lama AFK</td><td><b>${esc(durationText)}</b></td></tr>
<tr><td>${rich.emoji('cancel')} Alasan</td><td>${esc(previous.reason || 'Tidak ada alasan.')}</td></tr>
<tr><td>${rich.emoji('module')} Chat dibalas</td><td><b>${Number(previous.repliedCount || 0)}</b></td></tr>
<tr><td>${rich.emoji('user')} Akun</td><td>${displayUsername(self)}</td></tr>
</table>`
}

async function safeDeleteMessage(client, msgOrChatId, messageId) {
  const chatId = typeof msgOrChatId === 'object'
    ? Number(msgOrChatId?.chat?.id || msgOrChatId?.chatId || 0)
    : Number(msgOrChatId || 0)
  const id = Number(messageId || 0)
  if (!chatId || !id) return false

  try {
    if (typeof client.deleteMessagesById === 'function') {
      await client.deleteMessagesById(chatId, [id], { revoke: true })
      return true
    }
  } catch {}

  try {
    if (typeof client.deleteMessages === 'function') {
      await client.deleteMessages(chatId, [id], { revoke: true })
      return true
    }
  } catch {}

  try {
    if (typeof client.deleteMessagesById === 'function') {
      await client.deleteMessagesById(chatId, [id])
      return true
    }
  } catch {}

  return false
}

function scheduleAutoDelete(client, sent, chatId) {
  const id = Number(
    sent?.id ||
    sent?.messageId ||
    sent?.msgId ||
    sent?.message?.id ||
    0
  )
  if (!id) return

  setTimeout(() => {
    safeDeleteMessage(client, chatId, id).catch(() => {})
  }, AUTO_DELETE_MS)
}

async function sendAfkReply(client, msg, self, manager, rich, state, trigger) {
  const html = afkReplyHtml(rich, self, state, msg, trigger)
  const chatId = Number(msg?.chat?.id || 0)
  const selfId = Number(self?.id || 0)

  // WAJIB lewat sendInlineRich agar tetap Rich Message (bukan HTML mentah).
  // forceInline: pesan dikirim dari sesi userbot (via bot) di chat yang sama,
  // sehingga tidak pindah ke chat bot dan bisa dihapus otomatis.
  try {
    await manager.sendInlineRich(
      client,
      msg,
      selfId,
      html,
      {
        title: 'Userbot AFK',
        description: state.reason || 'Userbot sedang AFK',
        replyMarkup: profileButton(rich, self),
        replyToMessageId: Number(msg.id || 0) || 0,
        forceInline: true
      }
    )
  } catch (error) {
    console.warn(`[AFK REPLY] ${error?.message || error}`)
    return null
  }

  // Best-effort auto-delete: cari pesan terakhir dari userbot di chat ini
  // (hasil sendInlineBotResult) lalu hapus setelah AFK_AUTO_DELETE_SECONDS.
  setTimeout(async () => {
    try {
      if (typeof client.getHistory !== 'function' && typeof client.getMessages !== 'function') return
      let recent = []
      if (typeof client.getHistory === 'function') {
        recent = await client.getHistory(chatId, { limit: 8 }).catch(() => [])
      }
      const list = Array.isArray(recent) ? recent : (recent?.messages || [])
      for (const m of list) {
        const fromId = Number(m?.sender?.id || m?.from?.id || 0)
        if (fromId !== selfId) continue
        // Hanya hapus yang terlihat sebagai balasan AFK / via inline
        const tx = String(m?.text || m?.message || '')
        if (/SEDANG OFFLINE|DETAIL OFFLINE|SUDAH AFK/i.test(tx) || m?.viaBot || m?.via_bot) {
          await safeDeleteMessage(client, chatId, m.id || m.messageId)
          break
        }
      }
    } catch (_) {}
  }, AUTO_DELETE_MS)

  return true
}

async function incomingAfkHandler({
  client,
  msg,
  self,
  manager,
  rich
}) {
  const selfId = Number(self?.id || 0)
  if (!selfId) return

  const state = getAfk(selfId)
  if (!state.enabled) return

  // Jangan respon pesan sendiri / outgoing
  if (msg?.outgoing === true || Number(msg?.sender?.id || 0) === selfId) {
    return
  }

  // Jangan balas di Saved Messages / chat bot
  if (isSavedMessages(msg, selfId)) return
  if (isBotChat(msg)) return

  // Skip service / empty
  if (msg?.isService || msg?.action) return

  let trigger = ''

  if (isPrivateChat(msg)) {
    trigger = 'PRIVATE CHAT'
  } else if (isGroupChat(msg)) {
    const replied = await repliedToSelf(client, msg, selfId)
    const tagged = mentionedSelf(msg, self)
    if (!replied && !tagged) return
    trigger = replied
      ? 'REPLY PESAN USERBOT DI GROUP'
      : 'MENTION USERBOT DI GROUP'
  } else {
    return
  }

  if (!shouldNotify(selfId, msg)) return

  await sendAfkReply(client, msg, self, manager, rich, state, trigger)
  bumpReplied(selfId)
}

function ensureLegacyPassive({
  client,
  self,
  manager
}) {
  if (!client || !self?.id || !manager) return
  if (runtime.legacyClients.has(client)) return

  runtime.legacyClients.add(client)

  const dp = Dispatcher.for(client)
  dp.onNewMessage(filters.incoming, async (msg) => {
    const rich = manager._richContext(client, msg, self)

    await incomingAfkHandler({
      client,
      msg,
      self,
      manager,
      rich
    }).catch((error) => {
      console.warn(
        `[AFK PASSIVE] user=${self.id}: ${error?.message || error}`
      )
    })
  })
}

async function enableAfk(ctx) {
  const {
    client,
    self,
    rawArgs,
    rich,
    manager,
    prefix
  } = ctx

  ensureLegacyPassive({
    client,
    self,
    manager
  })

  const reason = String(rawArgs || '').trim() || 'Tidak ada alasan.'
  const previous = getAfk(self.id)

  const row = setAfk(self.id, {
    enabled: true,
    reason,
    since: new Date().toISOString(),
    username: String(self.username || ''),
    displayName: String(
      self.displayName ||
      self.username ||
      self.id
    ),
    repliedCount: 0,
    channel: previous.channel || '',
    audioAfk: previous.audioAfk || '',
    photoAfk: previous.photoAfk || ''
  })

  const pfx = String(prefix ?? '.')

  return rich.reply(enableAfkHtml(rich, self, row, pfx), {
    title: 'Mode AFK Aktif',
    description: row.reason,
    replyMarkup: profileButton(rich, self)
  })
}

async function disableAfk(ctx) {
  const {
    self,
    rich
  } = ctx

  const previous = clearAfk(self.id)

  if (!previous.enabled) {
    return rich.reply(`
<h2>${rich.emoji('info')} AFK BELUM AKTIF</h2>
<table bordered striped>
<tr><th>Info</th><th>Nilai</th></tr>
<tr><td>${rich.emoji('status')} Status</td><td><b>ONLINE</b></td></tr>
<tr><td>${rich.emoji('user')} Userbot</td><td>${displayUsername(self)}</td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Akun userbot saat ini tidak sedang AFK.</blockquote>`, {
      title: 'AFK Status',
      description: 'Userbot online'
    })
  }

  const since = previous.since
    ? new Date(previous.since).getTime()
    : Date.now()
  const durationText = formatDuration(Date.now() - since)

  return rich.reply(disableAfkHtml(rich, self, previous, durationText), {
    title: 'AFK Dimatikan',
    description: 'Kembali aktif'
  })
}

async function afkStatus(ctx) {
  const {
    client,
    self,
    rich,
    manager
  } = ctx

  ensureLegacyPassive({
    client,
    self,
    manager
  })

  const row = getAfk(self.id)

  if (!row.enabled) {
    return rich.reply(`
<h2>${rich.emoji('status')} AFK STATUS</h2>
<table bordered striped>
<tr><th>Info</th><th>Nilai</th></tr>
<tr><td>${rich.emoji('user')} Userbot</td><td>${displayUsername(self)}</td></tr>
<tr><td>${rich.emoji('check')} Status</td><td><b>ONLINE</b></td></tr>
</table>`, {
      title: 'AFK Status',
      description: 'ONLINE'
    })
  }

  const since = row.since
    ? new Date(row.since).getTime()
    : Date.now()

  return rich.reply(`
<h2>${rich.emoji('premium')} AFK STATUS</h2>
<table bordered striped>
<tr><th>Info</th><th>Nilai</th></tr>
<tr><td>${rich.emoji('user')} Userbot</td><td>${displayUsername(self)}</td></tr>
<tr><td>${rich.emoji('status')} Status</td><td><b>AFK</b></td></tr>
<tr><td>${rich.emoji('info')} Alasan</td><td>${esc(row.reason || 'Tidak ada alasan.')}</td></tr>
<tr><td>${rich.emoji('time')} Sejak</td><td><code>${esc(sinceText(row.since))}</code></td></tr>
<tr><td>${rich.emoji('time')} Durasi</td><td><b>${esc(formatDuration(Date.now() - since))}</b></td></tr>
<tr><td>${rich.emoji('module')} Chat dibalas</td><td><b>${Number(row.repliedCount || 0)}</b></td></tr>
</table>`, {
    title: 'AFK Status',
    description: row.reason || 'AFK'
  })
}

export default function register({ registry }) {
  registry.register('afk', enableAfk, {
    description: 'Aktifkan AFK dengan alasan dan auto-notif private/group reply/mention.',
    usage: '{prefix}afk [alasan]',
    emoji: 'premium'
  })

  registry.register(['unfk', 'unafk'], disableAfk, {
    description: 'Matikan AFK dan kembali online.',
    usage: '{prefix}unfk',
    emoji: 'success'
  })

  registry.register(['afkstatus', 'cekafk'], afkStatus, {
    description: 'Lihat status AFK akun userbot.',
    usage: '{prefix}afkstatus',
    emoji: 'status'
  })

  if (typeof registry.onIncoming === 'function') {
    registry.onIncoming(incomingAfkHandler, {
      name: 'afk-passive'
    })
  }

  readyHooks().set('afk-premium', async ({ client, self, manager }) => {
    const state = getAfk(self?.id)
    if (!state.enabled) return false

    if (typeof registry.onIncoming !== 'function') {
      ensureLegacyPassive({ client, self, manager })
    }

    console.log(
      `[AFK RESUME] user=${Number(self?.id || 0)} ` +
      `since=${state.since || '-'} reason=${state.reason || '-'}`
    )
    return true
  })
}
