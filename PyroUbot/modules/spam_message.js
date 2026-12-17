import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const meta = {
  title: 'Spam Message',
  description: 'Ulang pesan/text di chat yang sama dengan delay per-chat.',
  usage: '{prefix}spam <jumlah> [text] atau reply pesan lalu {prefix}spam <jumlah>',
  category: 'Utility',
  emoji: 'message',
  aliases: ['spammsg']
}

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(MODULE_DIR, '..', '..')
const DATA_DIR = path.join(ROOT_DIR, 'data')
const DATA_FILE = path.join(DATA_DIR, 'spam-message.json')

const DEFAULT_DELAY_MS = Math.max(500, Number(process.env.SPAM_DEFAULT_DELAY_MS || 1000))
const MIN_DELAY_MS = Math.max(0, Number(process.env.SPAM_MIN_DELAY_MS || 500))
const MAX_DELAY_MS = Math.max(MIN_DELAY_MS, Number(process.env.SPAM_MAX_DELAY_MS || 3_600_000))
const MAX_COUNT = Math.max(1, Number(process.env.SPAM_MAX_COUNT || 9999999999999999999999999999999999999999999999999))

const STATE_KEY = Symbol.for('celine.spam-message.runtime.v1')
const runtime = globalThis[STATE_KEY] || (globalThis[STATE_KEY] = {
  jobs: new Map()
})
if (!(runtime.jobs instanceof Map)) runtime.jobs = new Map()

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
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260)
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)))
}

function jobKey(selfId, chatId) {
  return `${String(selfId)}:${String(chatId)}`
}

function loadData() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
    if (!parsed || typeof parsed !== 'object') return { delays: {} }
    if (!parsed.delays || typeof parsed.delays !== 'object') parsed.delays = {}
    return parsed
  } catch {
    return { delays: {} }
  }
}

function saveData(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const tmp = `${DATA_FILE}.tmp`
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`)
  fs.renameSync(tmp, DATA_FILE)
}

function getDelay(selfId, chatId) {
  const data = loadData()
  const value = Number(data.delays?.[jobKey(selfId, chatId)])
  if (!Number.isFinite(value)) return DEFAULT_DELAY_MS
  return Math.max(MIN_DELAY_MS, Math.min(MAX_DELAY_MS, Math.floor(value)))
}

function setDelay(selfId, chatId, ms) {
  const data = loadData()
  data.delays[jobKey(selfId, chatId)] = ms
  saveData(data)
  return ms
}

async function richInfo(rich, {
  title,
  icon = 'info',
  rows = [],
  quote = ''
}) {
  const body = rows.map(([rowIcon, label, value]) => `
<tr>
  <th>${rich.emoji(rowIcon || 'dot')} ${esc(label)}</th>
  <td>${value}</td>
</tr>`).join('')

  return rich.reply(`
<h2>${rich.emoji(icon)} ${esc(title)}</h2>
${body ? `<table bordered striped>${body}</table>` : ''}
${quote ? `<blockquote>${rich.emoji('sparkle')} ${quote}</blockquote>` : ''}`, {
    title,
    description: title
  })
}

async function deleteCommand(client, msg) {
  try {
    await client.deleteMessagesById?.(msg.chat.id, [Number(msg.id)], { revoke: true })
    return
  } catch {}

  try {
    await client.deleteMessages?.(msg.chat.id, [Number(msg.id)], { revoke: true })
  } catch {}
}

async function repliedMessages(client, msg) {
  let replied = null
  try {
    replied = await client.getReplyTo(msg)
  } catch {}

  if (!replied) return []

  // Jika reply adalah album/media group, spam satu album utuh per iterasi.
  try {
    const group = await client.getMessageGroup(replied)
    if (Array.isArray(group) && group.length > 1) {
      return group
        .filter(Boolean)
        .sort((a, b) => Number(a.id || 0) - Number(b.id || 0))
    }
  } catch {}

  return [replied]
}

async function sendCopyOnce(client, chatId, messages) {
  if (!messages.length) throw new Error('SOURCE_MESSAGE_NOT_FOUND')

  if (messages.length > 1 && typeof client.sendCopyGroup === 'function') {
    try {
      return await client.sendCopyGroup({
        messages,
        toChatId: chatId
      })
    } catch {
      // Fallback: copy setiap item jika album sudah tidak valid sebagai group.
    }
  }

  const sent = []
  for (const message of messages) {
    sent.push(await client.sendCopy({
      message,
      toChatId: chatId
    }))
  }
  return sent
}

function parseSpamArgs(rawArgs = '') {
  const raw = String(rawArgs || '').trim()
  const match = raw.match(/^(\d+)(?:\s+([\s\S]+))?$/)
  if (!match) return null

  return {
    count: Number(match[1]),
    text: String(match[2] || '').trim()
  }
}

async function runSpamJob({
  client,
  msg,
  self,
  key,
  state,
  count,
  text,
  messages,
  delayMs
}) {
  try {
    for (let index = 0; index < count; index++) {
      if (state.cancelled || runtime.jobs.get(key) !== state) break

      try {
        if (text) {
          await client.sendText(msg.chat.id, text)
        } else {
          await sendCopyOnce(client, msg.chat.id, messages)
        }
        state.sent++
      } catch (error) {
        state.failed++
        console.error(
          `[SPAM MESSAGE] userbot=${self.id} chat=${msg.chat.id} ` +
          `send=${index + 1}/${count} error=${errText(error)}`
        )

        // FloodWait/rate-limit jangan dipaksa berulang cepat.
        const seconds = Number(
          error?.seconds ||
          error?.retryAfter ||
          error?.retry_after ||
          0
        )
        if (seconds > 0) {
          await sleep(Math.min(seconds * 1000, MAX_DELAY_MS))
        }
      }

      if (
        index < count - 1 &&
        !state.cancelled &&
        runtime.jobs.get(key) === state
      ) {
        await sleep(delayMs)
      }
    }
  } finally {
    if (runtime.jobs.get(key) === state) runtime.jobs.delete(key)

    console.log(
      `[SPAM MESSAGE] done userbot=${self.id} chat=${msg.chat.id} ` +
      `sent=${state.sent} failed=${state.failed} cancelled=${state.cancelled}`
    )
  }
}

async function spamCommand(ctx) {
  const {
    client,
    msg,
    self,
    rawArgs,
    prefix,
    rich
  } = ctx

  const parsed = parseSpamArgs(rawArgs)

  if (!parsed || !Number.isInteger(parsed.count) || parsed.count < 1) {
    return richInfo(rich, {
      title: 'FORMAT SPAM MESSAGE',
      icon: 'warning',
      rows: [
        ['code', 'Reply Pesan', `<code>${esc(prefix)}spam 5</code> sambil reply pesan`],
        ['code', 'Spam Text', `<code>${esc(prefix)}spam 5 halo semuanya</code>`],
        ['time', 'Set Delay', `<code>${esc(prefix)}setspamdelay 20000</code> = 20 detik`],
        ['database', 'Maksimal', `<b>${MAX_COUNT}</b> kali per proses`]
      ],
      quote: 'Reply mode memakai Telegram sendCopy sehingga text, foto, video, sticker, audio, voice, document, GIF dan album dapat dicopy sesuai tipe pesan sumber.'
    })
  }

  if (parsed.count > MAX_COUNT) {
    return richInfo(rich, {
      title: 'JUMLAH SPAM TERLALU BESAR',
      icon: 'warning',
      rows: [
        ['database', 'Diminta', `<b>${parsed.count}</b>`],
        ['shield', 'Maksimal', `<b>${MAX_COUNT}</b>`]
      ],
      quote: 'Batas ini mencegah proses tidak sengaja berjalan terlalu besar. Bisa diubah lewat SPAM_MAX_COUNT.'
    })
  }

  let messages = []
  if (!parsed.text) {
    messages = await repliedMessages(client, msg)
    if (!messages.length) {
      return richInfo(rich, {
        title: 'PESAN SUMBER TIDAK DITEMUKAN',
        icon: 'warning',
        rows: [
          ['code', 'Reply Mode', `<code>${esc(prefix)}spam ${parsed.count}</code> sambil reply pesan`],
          ['code', 'Text Mode', `<code>${esc(prefix)}spam ${parsed.count} text kamu</code>`]
        ]
      })
    }
  }

  const key = jobKey(self.id, msg.chat.id)
  const previous = runtime.jobs.get(key)
  if (previous) previous.cancelled = true

  const delayMs = getDelay(self.id, msg.chat.id)
  const state = {
    cancelled: false,
    sent: 0,
    failed: 0,
    startedAt: Date.now(),
    count: parsed.count,
    delayMs
  }

  runtime.jobs.set(key, state)
  await deleteCommand(client, msg)

  // Background: chat lain/userbot lain tetap responsif.
  void runSpamJob({
    client,
    msg,
    self,
    key,
    state,
    count: parsed.count,
    text: parsed.text,
    messages,
    delayMs
  }).catch((error) => {
    console.error(
      `[SPAM MESSAGE JOB] userbot=${self.id} chat=${msg.chat.id}:`,
      errText(error)
    )
  })

  return true
}

async function setSpamDelayCommand(ctx) {
  const { self, msg, rawArgs, prefix, rich } = ctx
  const raw = String(rawArgs || '').trim()

  if (!/^\d+$/.test(raw)) {
    return richInfo(rich, {
      title: 'FORMAT SET SPAM DELAY',
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(prefix)}setspamdelay 20000</code>`],
        ['time', '20000 ms', '<b>20 DETIK</b>'],
        ['time', '10000 ms', '<b>10 DETIK</b>']
      ],
      quote: 'Delay tersimpan khusus userbot + chat ini, jadi chat lain bisa punya delay berbeda.'
    })
  }

  const requested = Number(raw)
  if (!Number.isSafeInteger(requested)) {
    return richInfo(rich, {
      title: 'SPAM DELAY TIDAK VALID',
      icon: 'cancel',
      rows: [['warning', 'Nilai', `<code>${esc(raw)}</code>`]]
    })
  }

  const delayMs = Math.max(MIN_DELAY_MS, Math.min(MAX_DELAY_MS, requested))
  setDelay(self.id, msg.chat.id, delayMs)

  return richInfo(rich, {
    title: 'SPAM DELAY TERSIMPAN',
    icon: 'success',
    rows: [
      ['id', 'Chat ID', `<code>${esc(msg.chat.id)}</code>`],
      ['time', 'Delay', `<b>${delayMs} ms</b>`],
      ['time', 'Detik', `<b>${(delayMs / 1000).toFixed(delayMs % 1000 ? 3 : 0)} detik</b>`],
      ['database', 'Scope', '<b>PER USERBOT + PER CHAT</b>']
    ],
    quote: requested !== delayMs
      ? `Nilai disesuaikan ke batas ${MIN_DELAY_MS}-${MAX_DELAY_MS} ms.`
      : 'Delay digunakan di antara setiap pengiriman spam berikutnya.'
  })
}

async function stopSpamCommand(ctx) {
  const { self, msg, rich } = ctx
  const key = jobKey(self.id, msg.chat.id)
  const state = runtime.jobs.get(key)

  if (!state) {
    return richInfo(rich, {
      title: 'SPAM TIDAK BERJALAN',
      icon: 'info',
      rows: [['status', 'Status', '<b>IDLE</b>']]
    })
  }

  state.cancelled = true
  runtime.jobs.delete(key)

  return richInfo(rich, {
    title: 'SPAM DIHENTIKAN',
    icon: 'success',
    rows: [
      ['check', 'Terkirim', `<b>${state.sent}</b>`],
      ['warning', 'Gagal', `<b>${state.failed}</b>`],
      ['status', 'Status', '<b>STOPPED</b>']
    ]
  })
}

export default function register({ registry }) {
  registry.register(['spam', 'spammsg'], spamCommand, {
    description: 'Spam/repeat text atau copy reply message/media di chat yang sama.',
    usage: '{prefix}spam <jumlah> [text] atau reply pesan lalu {prefix}spam <jumlah>',
    emoji: 'message'
  })

  registry.register(['setspamdelay', 'spamdelay'], setSpamDelayCommand, {
    description: 'Atur delay spam dalam milidetik khusus per-chat.',
    usage: '{prefix}setspamdelay 20000',
    emoji: 'time'
  })

  registry.register(['stopspam'], stopSpamCommand, {
    description: 'Hentikan proses spam yang sedang berjalan di chat ini.',
    usage: '{prefix}stopspam',
    emoji: 'cancel'
  })
}
