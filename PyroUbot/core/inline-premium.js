// Emoji premium untuk hasil inline ("via @bot") yang dikirim akun NON-Premium.
//  1. answerInlineQuery dikirim TANPA emoji premium (biasa).
//  2. Saat chosen_inline_result tiba, BOT mengedit pesan itu dengan versi premium.
//  3. Cadangan bila Inline Feedback mati: tombol "Muat emoji premium".
// Syarat: bot punya username Fragment. Premium pemilik bot saja TIDAK cukup untuk inline.
// Aktifkan dengan INLINE_PREMIUM=true.
import { randomBytes } from 'node:crypto'
import { emojifyUnicodeToPremium, premiumEmojiEnabled } from './helpers/rich-ui.js'

const TTL = 30 * 60_000
const MAX = 1000
const PREFIX = 'emu:'
const jobs = new Map()    // token -> job
const byResult = new Map() // `${userId}:${resultId}` -> token
const askers = new Map()   // inline_query_id -> userId

const TG_EMOJI = /<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi
const HAS_EMOJI = /<tg-emoji\b|custom_emoji|icon-emoji-id|\p{Extended_Pictographic}/u

const plainHtml = (s) => String(s).replace(TG_EMOJI, '$1').replace(/\s+icon-emoji-id\s*=\s*(["'])[^"']*\1/gi, '')

export function toPlain(node) {
  if (typeof node === 'string') return plainHtml(node)
  if (Array.isArray(node)) return node.map(toPlain)
  if (!node || typeof node !== 'object') return node
  if (node.type === 'custom_emoji') return node.alternative_text || '✨'
  const out = {}
  for (const [k, v] of Object.entries(node)) {
    if (k !== 'icon_custom_emoji_id') out[k] = toPlain(v)
  }
  return out
}

function premiumContent(result) {
  const c = result.input_message_content
  const extra = c ? {} : { parse_mode: result.parse_mode }
  if (c?.rich_message) {
    const rich = c.rich_message
    return { rich_message: rich.html ? { ...rich, html: emojifyUnicodeToPremium(rich.html) } : rich }
  }
  if (c?.message_text) {
    const html = String(c.parse_mode || '').toUpperCase() === 'HTML'
    return {
      text: html ? emojifyUnicodeToPremium(c.message_text) : c.message_text,
      ...(c.parse_mode ? { parse_mode: c.parse_mode } : {}),
      ...(c.entities ? { entities: c.entities } : {}),
      ...(c.link_preview_options ? { link_preview_options: c.link_preview_options } : {})
    }
  }
  if (!c && result.caption) {
    const html = String(extra.parse_mode || '').toUpperCase() === 'HTML'
    return {
      caption: html ? emojifyUnicodeToPremium(result.caption) : result.caption,
      ...(extra.parse_mode ? { parse_mode: extra.parse_mode } : {})
    }
  }
  return null
}

function prune() {
  const now = Date.now()
  for (const [token, job] of jobs) {
    if (now - job.at <= TTL && jobs.size <= MAX) break
    jobs.delete(token)
    if (byResult.get(job.key) === token) byResult.delete(job.key)
  }
}

// Kembalikan versi "polos" dari satu InlineQueryResult dan simpan versi premiumnya.
export function deferResult(result, userId) {
  if (!premiumEmojiEnabled() || !userId || !result?.id) return result
  const markup = result.reply_markup
  // Progress CFD diedit sendiri oleh bot: jangan ditimpa.
  if (JSON.stringify(markup || {}).includes('cfdp:')) return result
  if (!HAS_EMOJI.test(JSON.stringify(result))) return result
  const content = premiumContent(result)
  if (!content) return result

  prune()
  const token = randomBytes(8).toString('base64url')
  const key = `${userId}:${result.id}`
  jobs.set(token, { key, userId: Number(userId), content, markup, at: Date.now() })
  byResult.set(key, token)

  const plain = { ...result }
  if (plain.input_message_content) plain.input_message_content = toPlain(plain.input_message_content)
  if (plain.caption) plain.caption = plainHtml(plain.caption)
  // Tombol wajib ada: tanpa inline keyboard, Telegram tidak memberi inline_message_id.
  const rows = toPlain(markup?.inline_keyboard || [])
  plain.reply_markup = {
    inline_keyboard: [...rows, [{ text: '✨ Muat emoji premium', callback_data: PREFIX + token }]]
  }
  return plain
}

export async function applyUpgrade(ui, token, inlineId) {
  const job = jobs.get(token)
  if (!job || !inlineId) return false
  if (job.running) return job.running
  const method = 'caption' in job.content ? 'editMessageCaption' : 'editMessageText'
  job.running = (async () => {
    try {
      await ui.call(method, {
        inline_message_id: inlineId,
        ...job.content,
        reply_markup: job.markup || { inline_keyboard: [] }
      })
    } catch (error) {
      if (!/not modified/i.test(error?.message || '')) {
        console.warn('[INLINE PREMIUM] edit gagal:', error?.message || error)
        return false
      }
    }
    jobs.delete(token)
    console.log('[INLINE PREMIUM] emoji premium terpasang')
    return true
  })()
  const ok = await job.running
  job.running = null
  return ok
}

// Pasang SEBELUM handler inline_query / chosen_inline_result lainnya.
export function installInlinePremium(bot, ui) {
  // Hanya berguna bila bot punya username Fragment (aturan Bot API). Default: mati.
  if (String(process.env.INLINE_PREMIUM || '').toLowerCase() !== 'true') return
  const call = ui.call.bind(ui)
  ui.call = (method, payload = {}) => {
    if (method !== 'answerInlineQuery') return call(method, payload)
    const userId = askers.get(payload.inline_query_id)
    return call(method, { ...payload, results: (payload.results || []).map((r) => deferResult(r, userId)) })
  }

  bot.on('inline_query', (ctx, next) => {
    askers.set(ctx.inlineQuery.id, ctx.from.id)
    if (askers.size > MAX) askers.delete(askers.keys().next().value)
    return next()
  })

  bot.on('chosen_inline_result', async (ctx, next) => {
    const r = ctx.chosenInlineResult
    const token = byResult.get(`${r.from.id}:${r.result_id}`)
    if (token) await applyUpgrade(ui, token, r.inline_message_id)
    return next()
  })

  bot.callbackQuery(/^emu:([A-Za-z0-9_-]+)$/, async (ctx) => {
    const job = jobs.get(ctx.match[1])
    if (!job || job.userId !== ctx.from.id) {
      return ctx.answerCallbackQuery({ text: 'Tombol ini sudah kedaluwarsa atau bukan milikmu.', show_alert: true })
    }
    const ok = await applyUpgrade(ui, ctx.match[1], ctx.callbackQuery.inline_message_id)
    return ctx.answerCallbackQuery(ok ? {} : { text: 'Gagal memasang emoji premium. Cek log panel.', show_alert: true })
  })
}
