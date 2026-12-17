import { randomBytes } from 'node:crypto'
import { Bot } from 'grammy'
import {
  premiumButton,
  premiumEmoji
} from '../core/helpers/rich-ui.js'

export const meta = {
  title: 'Search TikTok',
  description: 'Cari video TikTok dan geser hasil dengan tombol kiri / kanan.',
  usage: '{prefix}searchtiktok <kata kunci>',
  category: 'Search',
  emoji: 'search',
  aliases: ['stiktok', 'tiktoksearch', 'ttsearch']
}

const API_ENDPOINT = 'https://api-faa.my.id/faa/tiktok-search'
const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.SEARCHTIKTOK_TIMEOUT_MS || 45000)
)
const SESSION_TTL_MS = Math.max(
  5 * 60 * 1000,
  Number(process.env.SEARCHTIKTOK_SESSION_TTL_MS || 20 * 60 * 1000)
)
const REFRESH_ATTEMPTS = Math.max(
  1,
  Math.min(4, Number(process.env.SEARCHTIKTOK_REFRESH_ATTEMPTS || 2))
)

const STATE_KEY = Symbol.for('celine.searchtiktok.guest.v1')
const BOT_PATCH_KEY = Symbol.for('celine.searchtiktok.bot.patch.v1')

const state = globalThis[STATE_KEY] || (globalThis[STATE_KEY] = {
  manager: null,
  sessions: new Map(),
  api: null
})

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
    .slice(0, 180)
}

function token() {
  return randomBytes(8)
    .toString('base64url')
    .slice(0, 12)
}

function cleanSessions() {
  const now = Date.now()
  for (const [key, row] of state.sessions) {
    if (!row || Number(row.expiresAt || 0) <= now) {
      state.sessions.delete(key)
    }
  }
}

function normalizeItem(raw = {}) {
  const video =
    raw?.url_nowm ||
    raw?.url_no_watermark ||
    raw?.nowm ||
    raw?.play ||
    raw?.video?.url_nowm ||
    raw?.video?.play ||
    raw?.video?.url ||
    raw?.url ||
    ''

  const cover =
    raw?.cover ||
    raw?.origin_cover ||
    raw?.thumbnail ||
    raw?.image ||
    raw?.video?.cover ||
    ''

  const id = String(
    raw?.id ||
    raw?.video_id ||
    raw?.aweme_id ||
    video ||
    ''
  )

  return {
    id,
    title: String(
      raw?.title ||
      raw?.desc ||
      raw?.description ||
      'TikTok Video'
    ).trim(),
    video: String(video || '').trim(),
    cover: String(cover || '').trim(),
    duration: String(raw?.duration || '').trim(),
    region: String(raw?.region || '').trim(),
    takenAt: String(
      raw?.taken_at ||
      raw?.create_time ||
      raw?.created_at ||
      ''
    ).trim()
  }
}

function uniqueItems(items = []) {
  const seen = new Set()
  const out = []

  for (const raw of items) {
    const item = normalizeItem(raw)
    if (!/^https?:\/\//i.test(item.video)) continue

    const key = item.id || item.video
    if (!key || seen.has(key)) continue

    seen.add(key)
    out.push(item)
  }

  return out
}

async function fetchTikTokSearch(query) {
  const url = new URL(API_ENDPOINT)
  url.searchParams.set('q', String(query || '').trim())

  const response = await fetch(url, {
    method: 'GET',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    redirect: 'follow',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      'User-Agent': 'Mozilla/5.0'
    }
  })

  if (!response.ok) {
    const error = new Error(`TIKTOK_HTTP_${response.status}`)
    error.status = response.status
    throw error
  }

  const json = await response.json()
  const rawResult =
    Array.isArray(json?.result)
      ? json.result
      : Array.isArray(json?.data)
        ? json.data
        : json?.result && typeof json.result === 'object'
          ? [json.result]
          : []

  const items = uniqueItems(rawResult)

  if (!items.length) {
    throw new Error('TIKTOK_RESULT_EMPTY')
  }

  return items
}

function formatDuration(value = '') {
  const raw = String(value || '').trim()
  if (!raw) return '-'

  if (/^\d+$/.test(raw)) {
    const total = Math.max(0, Number(raw))
    const min = Math.floor(total / 60)
    const sec = total % 60
    return `${min}:${String(sec).padStart(2, '0')}`
  }

  return raw.slice(0, 40)
}

function mediaBlock(item) {
  if (/^https?:\/\//i.test(item.video)) {
    return `
<figure>
<video src="${esc(item.video)}"></video>
${item.title
  ? `<figcaption>${premiumEmoji('play')} <b>${esc(item.title.slice(0, 180))}</b></figcaption>`
  : ''}
</figure>`
  }

  if (/^https?:\/\//i.test(item.cover)) {
    return `
<figure>
<img src="${esc(item.cover)}"/>
</figure>`
  }

  return ''
}

function resultHtml(session) {
  const item = session.items[session.index]
  const total = session.items.length

  return `
${mediaBlock(item)}

<h2>${premiumEmoji('search')} SEARCH TIKTOK</h2>

<table bordered striped>
<tr>
  <th>${premiumEmoji('code')} Keyword</th>
  <td><code>${esc(session.query)}</code></td>
</tr>
<tr>
  <th>${premiumEmoji('folder')} Result</th>
  <td><b>${session.index + 1} / ${Math.max(1, total)}</b></td>
</tr>
<tr>
  <th>${premiumEmoji('time')} Durasi</th>
  <td><code>${esc(formatDuration(item.duration))}</code></td>
</tr>
${item.region
  ? `<tr><th>${premiumEmoji('info')} Region</th><td><b>${esc(item.region)}</b></td></tr>`
  : ''}
<tr>
  <th>${premiumEmoji('status')} Status</th>
  <td><b>READY</b></td>
</tr>
</table>

<blockquote>${premiumEmoji('sparkle')} Gunakan tombol kiri / kanan untuk berpindah video dengan kata kunci yang sama.</blockquote>`
}

function resultButtons(sessionToken) {
  return {
    inline_keyboard: [
      [
        premiumButton('◀ KIRI', {
          callbackData: `tks:${sessionToken}:p`,
          style: 'primary',
          emoji: 'previous'
        }),
        premiumButton('KANAN ▶', {
          callbackData: `tks:${sessionToken}:n`,
          style: 'primary',
          emoji: 'next'
        })
      ]
    ]
  }
}

function itemKey(item = {}) {
  return String(item.id || item.video || '')
}

async function appendFreshResults(session) {
  const existing = new Set(
    session.items
      .map(itemKey)
      .filter(Boolean)
  )

  for (let attempt = 0; attempt < REFRESH_ATTEMPTS; attempt++) {
    const fresh = await fetchTikTokSearch(session.query)
    const added = fresh.filter((item) => {
      const key = itemKey(item)
      if (!key || existing.has(key)) return false
      existing.add(key)
      return true
    })

    if (added.length) {
      session.items.push(...added)
      return added.length
    }
  }

  return 0
}

async function answerCallback(callbackId, text = '', showAlert = false) {
  const manager = state.manager
  if (!manager?.controlUI || !callbackId) return false

  await manager.controlUI.call('answerCallbackQuery', {
    callback_query_id: callbackId,
    ...(text ? { text } : {}),
    ...(showAlert ? { show_alert: true } : {})
  }).catch(() => {})

  return true
}

async function editCallbackMessage(query, session, sessionToken) {
  const manager = state.manager
  if (!manager?.controlUI) {
    throw new Error('CONTROL_UI_NOT_READY')
  }

  const inlineMessageId = String(
    query?.inline_message_id || ''
  )

  const callbackMessage = query?.message || null
  const chatId = Number(
    callbackMessage?.chat?.id || 0
  )
  const messageId = Number(
    callbackMessage?.message_id || 0
  )

  if (!inlineMessageId && (!chatId || !messageId)) {
    throw new Error('CALLBACK_MESSAGE_NOT_FOUND')
  }

  await manager.controlUI.call('editMessageText', {
    ...(inlineMessageId
      ? { inline_message_id: inlineMessageId }
      : {
          chat_id: chatId,
          message_id: messageId
        }),
    rich_message: {
      html: resultHtml(session)
    },
    reply_markup: resultButtons(sessionToken)
  })
}

async function handleCallback(update) {
  const query = update?.callback_query
  const data = String(query?.data || '')

  if (!data.startsWith('tks:')) {
    return false
  }

  cleanSessions()

  const parts = data.split(':')
  const sessionToken = String(parts[1] || '')
  const action = String(parts[2] || '')
  const callbackId = String(query?.id || '')
  const clickerId = Number(query?.from?.id || 0)
  const session = state.sessions.get(sessionToken)

  if (!session) {
    await answerCallback(
      callbackId,
      'Sesi pencarian sudah habis. Jalankan searchtiktok lagi.',
      true
    )
    return true
  }

  if (clickerId !== Number(session.ownerId || 0)) {
    await answerCallback(
      callbackId,
      'Tombol ini milik userbot lain.',
      true
    )
    return true
  }

  try {
    if (action === 'p') {
      if (session.index > 0) {
        session.index -= 1
      } else if (session.items.length > 1) {
        session.index = session.items.length - 1
      }
    } else if (action === 'n') {
      if (session.index < session.items.length - 1) {
        session.index += 1
      } else {
        const oldLength = session.items.length
        const added = await appendFreshResults(session)

        if (added > 0) {
          session.index = oldLength
        } else {
          await answerCallback(
            callbackId,
            'Belum ada video baru. Tekan kanan lagi untuk request ulang.',
            false
          )
          return true
        }
      }
    } else {
      await answerCallback(
        callbackId,
        'Aksi tidak dikenal.',
        true
      )
      return true
    }

    session.expiresAt = Date.now() + SESSION_TTL_MS
    state.sessions.set(sessionToken, session)

    await editCallbackMessage(
      query,
      session,
      sessionToken
    )

    await answerCallback(callbackId)
    return true
  } catch (error) {
    console.error('[SEARCHTIKTOK CALLBACK]', error)

    await answerCallback(
      callbackId,
      errText(error),
      false
    )
    return true
  }
}

function installBotPatch() {
  if (Bot.prototype[BOT_PATCH_KEY]) {
    return
  }

  const originalHandleUpdate =
    Bot.prototype.handleUpdate

  Bot.prototype.handleUpdate =
    async function (update, ...args) {
      const data = String(
        update?.callback_query?.data || ''
      )

      if (data.startsWith('tks:')) {
        try {
          const handled =
            await globalThis[STATE_KEY]?.api
              ?.handleCallback?.(update)

          if (handled) {
            return
          }
        } catch (error) {
          console.error(
            '[SEARCHTIKTOK BOT PATCH]',
            error
          )
        }
      }

      return originalHandleUpdate.call(
        this,
        update,
        ...args
      )
    }

  Object.defineProperty(
    Bot.prototype,
    BOT_PATCH_KEY,
    {
      value: true,
      configurable: false,
      enumerable: false,
      writable: false
    }
  )
}

state.api = {
  handleCallback
}

installBotPatch()

function usageHtml(rich, prefix) {
  return `
<h2>${rich.emoji('info')} FORMAT SEARCH TIKTOK</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(prefix)}searchtiktok &lt;kata kunci&gt;</code></td>
</tr>
<tr>
  <th>${rich.emoji('info')} Contoh</th>
  <td><code>${esc(prefix)}searchtiktok kicaw mania</code></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Hasil dapat digeser dengan tombol kiri / kanan.</blockquote>`
}

export async function run({
  self,
  rawArgs,
  prefix,
  rich,
  manager
}) {
  state.manager = manager || state.manager
  cleanSessions()

  const query = String(rawArgs || '').trim()

  if (!query) {
    return rich.reply(
      usageHtml(rich, prefix),
      {
        title: 'Search TikTok',
        description: 'Masukkan kata kunci.'
      }
    )
  }

  try {
    const items =
      await fetchTikTokSearch(query)

    const sessionToken = token()

    const session = {
      ownerId: Number(self?.id || 0),
      query,
      items,
      index: 0,
      createdAt: Date.now(),
      expiresAt:
        Date.now() + SESSION_TTL_MS
    }

    state.sessions.set(
      sessionToken,
      session
    )

    return rich.reply(
      resultHtml(session),
      {
        title: `Search TikTok • ${query}`.slice(0, 120),
        description:
          `${items.length} hasil • gunakan tombol kiri / kanan`,
        thumbnailUrl:
          items[0]?.cover || '',
        replyMarkup:
          resultButtons(sessionToken)
      }
    )
  } catch (error) {
    console.error('[SEARCHTIKTOK ERROR]', error)

    return rich.reply(`
<h2>${rich.emoji('cancel')} SEARCH TIKTOK GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Keyword</th>
  <td><code>${esc(query)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
</table>

<blockquote>${rich.emoji('time')} Video belum ditemukan. Coba keyword lain atau ulangi beberapa saat.</blockquote>`, {
      title: 'Search TikTok Gagal',
      description: 'Pencarian gagal.'
    })
  }
}

export default function register({ registry }) {
  registry.register(
    [
      'searchtiktok',
      'stiktok',
      'tiktoksearch',
      'ttsearch'
    ],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
