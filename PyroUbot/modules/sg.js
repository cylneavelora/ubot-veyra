export const meta = {
  title: 'SangMata History',
  description: 'Cek riwayat nama/username target melalui @SangMata_beta_bot dari reply, @username, atau ID.',
  usage: '{prefix}sg reply • {prefix}sg @username • {prefix}sg ID',
  category: 'Information',
  emoji: 'search',
  aliases: ['sangmata']
}

const SANGMATA_BOT = '@SangMata_beta_bot'
const FORWARD_WAIT_MS = Math.max(4000, Number(process.env.SANGMATA_FORWARD_WAIT_MS || 7000))
const FALLBACK_WAIT_MS = Math.max(8000, Number(process.env.SANGMATA_TIMEOUT_MS || 18000))

const RUNTIME_KEY = Symbol.for('raraa.module.sangmata.runtime.v1')
const runtime = globalThis[RUNTIME_KEY] ||= {
  pending: new Map()
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)))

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

function messageText(msg) {
  return String(msg?.text || msg?.caption || '').trim()
}

async function peerUsername(msg) {
  const direct = String(
    msg?.chat?.username ||
    msg?.sender?.username ||
    ''
  ).replace(/^@/, '').trim()

  if (direct) return direct.toLowerCase()

  try {
    const sender = await msg.getCompleteSender()
    return String(sender?.username || '')
      .replace(/^@/, '')
      .trim()
      .toLowerCase()
  } catch {
    return ''
  }
}

function pendingKey(userId, botUsername) {
  return `${Number(userId)}:${String(botUsername || '').replace(/^@/, '').toLowerCase()}`
}

function clearPending(key, reason = null) {
  const row = runtime.pending.get(key)
  if (!row) return
  runtime.pending.delete(key)
  clearTimeout(row.timer)
  if (reason && typeof row.reject === 'function') row.reject(reason)
}

function waitBotReply(userId, botUsername, timeoutMs) {
  const key = pendingKey(userId, botUsername)
  clearPending(key, new Error('REQUEST_REPLACED'))

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (runtime.pending.get(key)?.timer === timer) runtime.pending.delete(key)
      reject(new Error('BOT_RESPONSE_TIMEOUT'))
    }, timeoutMs)

    timer.unref?.()
    runtime.pending.set(key, { resolve, reject, timer })
  })
}

function settleBotReply(userId, botUsername, msg) {
  const key = pendingKey(userId, botUsername)
  const row = runtime.pending.get(key)
  if (!row) return false

  const text = messageText(msg)
  if (!text) return false

  runtime.pending.delete(key)
  clearTimeout(row.timer)
  row.resolve({ msg, text })
  return true
}

async function getReplyMessage(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

async function userFromReply(client, msg) {
  const replied = await getReplyMessage(client, msg)
  if (!replied) return { user: null, replied: null }

  try {
    const sender = await replied.getCompleteSender()
    if (sender?.id) return { user: sender, replied }
  } catch {}

  if (replied?.sender?.id) return { user: replied.sender, replied }
  return { user: null, replied }
}

async function resolveTarget(client, msg, rawArgs = '') {
  const fromReply = await userFromReply(client, msg)
  if (fromReply.user?.id) return fromReply

  const raw = String(rawArgs || '').trim()
  if (!raw) return { user: null, replied: null }

  const token = raw.split(/\s+/)[0]
  const candidate = /^\d+$/.test(token)
    ? Number(token)
    : token.replace(/^@/, '')

  try {
    const user = await client.getUser(candidate)
    return { user, replied: null }
  } catch {
    if (typeof candidate === 'string') {
      try {
        const user = await client.getUser(`@${candidate}`)
        return { user, replied: null }
      } catch {}
    }
  }

  if (/^\d+$/.test(token)) {
    return {
      user: {
        id: Number(token),
        username: '',
        displayName: String(token)
      },
      replied: null
    }
  }

  return { user: null, replied: null }
}

function displayName(user) {
  return String(
    user?.displayName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.username ||
    user?.id ||
    '-'
  )
}

async function sendIdFallback(client, targetId) {
  try {
    await client.sendText(SANGMATA_BOT, String(targetId))
    return true
  } catch (firstError) {
    // Kalau dialog bot belum pernah di-start, start sekali lalu ulangi ID.
    try {
      await client.sendText(SANGMATA_BOT, '/start')
      await sleep(900)
      await client.sendText(SANGMATA_BOT, String(targetId))
      return true
    } catch (secondError) {
      throw new Error(
        `SANGMATA_SEND_FAILED: ${errText(firstError)} -> ${errText(secondError)}`
      )
    }
  }
}

async function requestByForward({ client, self, replied }) {
  if (!replied) throw new Error('NO_REPLY_MESSAGE')

  const waiter = waitBotReply(self.id, SANGMATA_BOT, FORWARD_WAIT_MS)

  try {
    await client.forwardMessages({
      messages: [replied],
      toChatId: SANGMATA_BOT
    })
  } catch (error) {
    clearPending(
      pendingKey(self.id, SANGMATA_BOT),
      new Error(`FORWARD_FAILED: ${errText(error)}`)
    )
    throw error
  }

  return waiter
}

async function requestById({ client, self, targetId }) {
  const waiter = waitBotReply(self.id, SANGMATA_BOT, FALLBACK_WAIT_MS)

  try {
    await sendIdFallback(client, targetId)
  } catch (error) {
    clearPending(
      pendingKey(self.id, SANGMATA_BOT),
      new Error(errText(error))
    )
    throw error
  }

  return waiter
}

function trimHistory(text = '') {
  const raw = String(text || '').trim()
  if (raw.length <= 5200) return raw
  return `${raw.slice(0, 5200)}\n\n…hasil dipotong karena terlalu panjang.`
}

async function runSangMata({ client, msg, self, rawArgs, prefix, rich }) {
  const { user, replied } = await resolveTarget(client, msg, rawArgs)

  if (!user?.id || Number(user.id) <= 0) {
    const wm = String(process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra')
    return rich.reply(`
<h2>${rich.emoji('premium')} Cara Pakai .sg</h2>
<p>Cek riwayat nama / username akun Telegram (SangMata).</p>
<pre>${esc(prefix)}sg @username</pre>
<blockquote>${rich.emoji('sparkle')} Atau: <code>${esc(prefix)}sg</code> sambil reply pesan user</blockquote>
<blockquote>${rich.emoji('info')} Contoh ID: <code>${esc(prefix)}sg 123456789</code></blockquote>
<blockquote>${esc(wm)}</blockquote>`, {
      title: 'Cara Pakai .sg',
      description: 'Reply / username / ID'
    })
  }

  const targetId = Number(user.id)
  let method = replied ? 'FORWARD MESSAGE' : 'USER ID'
  let response = null
  let forwardError = ''

  // Prioritas: forward pesan reply agar SangMata mendapat peer asli.
  if (replied) {
    try {
      response = await requestByForward({ client, self, replied })
    } catch (error) {
      forwardError = errText(error)
    }
  }

  // Kalau forward gagal, dilindungi privacy, label tertentu, atau bot tidak merespons,
  // fallback universal: kirim numeric Telegram ID target.
  if (!response) {
    method = replied ? 'ID FALLBACK' : 'USER ID'

    try {
      response = await requestById({ client, self, targetId })
    } catch (error) {
      return rich.reply(`
<h2>${rich.emoji('cancel')} SANGMATA GAGAL</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Target</th><td><b>${esc(displayName(user))}</b></td></tr>
<tr><th>${rich.emoji('id')} User ID</th><td><code>${targetId}</code></td></tr>
<tr><th>${rich.emoji('robot')} Bot</th><td><b>@SangMata_beta_bot</b></td></tr>
<tr><th>${rich.emoji('warning')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
${forwardError ? `<blockquote>${rich.emoji('info')} Forward awal gagal: ${esc(forwardError)}</blockquote>` : ''}`, {
        title: 'SangMata Gagal',
        description: errText(error)
      })
    }
  }

  const history = trimHistory(response?.text || '')

  return rich.reply(`
<h2>${rich.emoji('search')} SANGMATA HISTORY</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Target</th><td><b>${esc(displayName(user))}</b></td></tr>
<tr><th>${rich.emoji('tag')} Username</th><td>${user?.username ? `<b>@${esc(user.username)}</b>` : '<b>-</b>'}</td></tr>
<tr><th>${rich.emoji('id')} User ID</th><td><code>${targetId}</code></td></tr>
<tr><th>${rich.emoji('robot')} Source</th><td><b>@SangMata_beta_bot</b></td></tr>
<tr><th>${rich.emoji('status')} Metode</th><td><b>${esc(method)}</b></td></tr>
</table>

<h3>${rich.emoji('database')} RIWAYAT</h3>
<blockquote>${rich.emoji('premium')} ${esc(history || 'Bot tidak mengembalikan teks riwayat.')}</blockquote>
${forwardError && method === 'ID FALLBACK'
    ? `<blockquote>${rich.emoji('info')} Pesan tidak bisa dipakai langsung, jadi sistem otomatis memakai ID target.</blockquote>`
    : ''}
<blockquote>${esc(String(process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra'))}</blockquote>`, {
    title: 'SangMata History',
    description: `${targetId} • ${method}`
  })
}

export default function register({ registry }) {
  registry.onIncoming(async ({ msg, self }) => {
    const username = await peerUsername(msg)
    if (username !== 'sangmata_beta_bot') return
    settleBotReply(self.id, 'sangmata_beta_bot', msg)
  }, {
    name: 'sangmata-response-listener'
  })

  registry.register(['sg', 'sangmata'], runSangMata, {
    description: 'Cek history nama/username SangMata dari reply, @username, atau ID.',
    usage: '{prefix}sg reply • {prefix}sg @username • {prefix}sg ID',
    emoji: 'search'
  })
}
