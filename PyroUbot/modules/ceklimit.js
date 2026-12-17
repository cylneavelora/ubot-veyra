export const meta = {
  title: 'Cek Limit Telegram',
  description: 'Cek status pembatasan akun userbot melalui @SpamBot dengan hasil Rich Message.',
  usage: '{prefix}ceklimit',
  category: 'Account',
  emoji: 'shield',
  aliases: ['limit', 'spamstatus']
}

const SPAM_BOT = '@SpamBot'
const TIMEOUT_MS = Math.max(8000, Number(process.env.CEKLIMIT_TIMEOUT_MS || 18000))

const RUNTIME_KEY = Symbol.for('raraa.module.ceklimit.runtime.v1')
const runtime = globalThis[RUNTIME_KEY] ||= {
  pending: new Map()
}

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

function waitBotReply(userId, botUsername, timeoutMs = TIMEOUT_MS) {
  const key = pendingKey(userId, botUsername)

  clearPending(key, new Error('REQUEST_REPLACED'))

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (runtime.pending.get(key)?.timer === timer) {
        runtime.pending.delete(key)
      }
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

function normalizeStatusText(text = '') {
  return String(text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function classifySpamBot(text = '') {
  const value = normalizeStatusText(text)

  const safeSignals = [
    'kabar baik, akun anda tidak dibatasi',
    'kabar baik, akun anda tidak dibatasi. anda bebas',
    'good news, no limits are currently applied to your account',
    'good news, no limits are currently applied'
  ]

  if (safeSignals.some((needle) => value.includes(needle))) {
    return {
      code: 'SAFE',
      label: 'TIDAK DIBATASI',
      icon: 'success',
      summary: 'Akun dinyatakan tidak memiliki pembatasan oleh @SpamBot.'
    }
  }

  const restrictedSignals = [
    'dibatasi',
    'pembatasan',
    'limited',
    'restriction',
    'restricted',
    'spam report',
    'reported for spam',
    'unfortunately',
    'pelanggaran'
  ]

  if (restrictedSignals.some((needle) => value.includes(needle))) {
    return {
      code: 'RESTRICTED',
      label: 'INDIKASI LIMIT / PELANGGARAN',
      icon: 'warning',
      summary: 'Balasan @SpamBot menunjukkan akun perlu diperiksa karena ada informasi pembatasan/pelanggaran.'
    }
  }

  return {
    code: 'REVIEW',
    label: 'PERLU DIPERIKSA',
    icon: 'info',
    summary: 'Ada balasan dari @SpamBot, tetapi formatnya tidak cocok dengan status aman yang dikenal.'
  }
}

async function runCheck({ client, self, rich }) {
  const userLabel = self?.username
    ? `<b>@${esc(self.username)}</b>`
    : `<code>${Number(self?.id || 0)}</code>`

  const waiter = waitBotReply(self.id, SPAM_BOT)

  try {
    await client.sendText(SPAM_BOT, '/start')
  } catch (error) {
    clearPending(
      pendingKey(self.id, SPAM_BOT),
      new Error(`SPAMBOT_SEND_FAILED: ${errText(error)}`)
    )

    return rich.reply(`
<h2>${rich.emoji('cancel')} CEK LIMIT GAGAL</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Userbot</th><td>${userLabel}</td></tr>
<tr><th>${rich.emoji('robot')} Bot</th><td><b>@SpamBot</b></td></tr>
<tr><th>${rich.emoji('warning')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Userbot belum berhasil menghubungi @SpamBot. Coba ulangi beberapa saat lagi.</blockquote>`, {
      title: 'Cek Limit Gagal',
      description: errText(error)
    })
  }

  try {
    const response = await waiter
    const result = classifySpamBot(response.text)

    return rich.reply(`
<h2>${rich.emoji(result.icon)} CEK LIMIT TELEGRAM</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Userbot</th><td>${userLabel}</td></tr>
<tr><th>${rich.emoji('id')} User ID</th><td><code>${Number(self?.id || 0)}</code></td></tr>
<tr><th>${rich.emoji('robot')} Pemeriksa</th><td><b>@SpamBot</b></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>${esc(result.label)}</b></td></tr>
<tr><th>${rich.emoji('shield')} Kesimpulan</th><td><b>${esc(result.summary)}</b></td></tr>
</table>

<h3>${rich.emoji('message')} BALASAN SPAMBOT</h3>
<blockquote>${rich.emoji('premium')} ${esc(response.text)}</blockquote>`, {
      title: 'Cek Limit Telegram',
      description: result.label
    })
  } catch (error) {
    const timeout = /BOT_RESPONSE_TIMEOUT/i.test(errText(error))

    return rich.reply(`
<h2>${rich.emoji(timeout ? 'warning' : 'cancel')} CEK LIMIT TELEGRAM</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Userbot</th><td>${userLabel}</td></tr>
<tr><th>${rich.emoji('id')} User ID</th><td><code>${Number(self?.id || 0)}</code></td></tr>
<tr><th>${rich.emoji('robot')} Pemeriksa</th><td><b>@SpamBot</b></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>${timeout ? 'TIDAK ADA BALASAN' : 'GAGAL DIPERIKSA'}</b></td></tr>
</table>
<blockquote>${rich.emoji('warning')} ${timeout
      ? 'Tidak ada balasan @SpamBot dalam batas waktu. Ini bisa menjadi indikasi akun/chat bermasalah, tetapi bukan bukti pasti pelanggaran. Coba ulangi lagi untuk memastikan.'
      : `Error: ${esc(errText(error))}`}</blockquote>`, {
      title: 'Cek Limit Telegram',
      description: timeout ? 'Tidak ada balasan SpamBot' : errText(error)
    })
  }
}

export default function register({ registry }) {
  registry.onIncoming(async ({ msg, self }) => {
    const username = await peerUsername(msg)
    if (username !== 'spambot') return
    settleBotReply(self.id, 'spambot', msg)
  }, {
    name: 'ceklimit-spambot-listener'
  })

  registry.register(['ceklimit', 'limit', 'spamstatus'], runCheck, {
    description: 'Cek status limit/pelanggaran akun userbot melalui @SpamBot.',
    usage: '{prefix}ceklimit',
    emoji: 'shield'
  })
}
