import crypto from 'node:crypto'
import { smallHtml, plainFont } from './helpers/small-text.js'

const pending = new Map()
const DEFAULT_TTL_MS = 2 * 60 * 1000

function cleanup() {
  const now = Date.now()
  for (const [key, row] of pending) {
    if (!row || Number(row.expiresAt || 0) <= now) pending.delete(key)
  }
}

function creditsText() {
  // Selalu ikut brand dari USERBOT_NAME (diset di config.js). Tidak hardcode celine/meymel.
  const brand = String(process.env.__UBOT_BRAND_NAME || process.env.USERBOT_NAME || '').trim()
  const owner = String(process.env.OWNER_USERNAME || '').replace(/^@/, '').trim()
  const auto = owner ? `userbot by: @${owner}` : (brand ? `userbot by: ${brand}` : 'userbot by: Userbot')
  const raw = String(
    process.env.__UBOT_BRAND_CREDITS ||
    process.env.CREDITS_TEXT ||
    process.env.WATERMARK_TEXT ||
    auto
  ).trim()
  if (!raw || /celineveyra|meymel|callmymell/i.test(raw)) return auto
  return raw
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/**
 * Saat watermark dimatikan, buang SEMUA kolom/baris watermark yang tinggal kosong
 * (blockquote/footer/<small> tanpa huruf atau angka) di setiap modul.
 */
export function stripBlankWatermarkHtml(html = '') {
  const source = String(html || '')
  if (process.env.WATERMARK_OFF !== '1') return source
  const blank = (inner) => !/[\p{L}\p{N}]/u.test(String(inner).replace(/<[^>]+>/g, '').replace(/[\u200B-\u200F\u2060\uFEFF\s\u2500-\u257F]/g, ''))
  return source
    .replace(/<p\b[^>]*data-ubot-credits[^>]*>[\s\S]*?<\/p>/gi, '')
    .replace(/<(footer|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi, (m, _t, inner) => (blank(inner) ? '' : m))
    .replace(/<p\b[^>]*>\s*<small>([\s\S]*?)<\/small>\s*<\/p>/gi, (m, inner) => (blank(inner) ? '' : m))
    .replace(/\n{3,}/g, '\n\n')
}

/**
 * Sisipkan credits di baris paling bawah setiap hasil Rich Message.
 * HTML aman (tanpa tg-spoiler/tag eksperimental) supaya tidak merusak rich.
 * Idempotent: tidak menumpuk jika sudah ada marker data-ubot-credits.
 */
export function appendCreditsHtml(html = '') {
  const source = stripBlankWatermarkHtml(html)
  if (!source.trim()) return source
  if (/data-ubot-credits/i.test(source)) return source
  if (/ubot-credits/i.test(source)) return source
  if (process.env.WATERMARK_OFF === '1') return source

  const text = plainFont(creditsText())
  const plain = text.replace(/[─\s]/g, '').toLowerCase()
  const bodyPlain = plainFont(source.replace(/<[^>]+>/g, '')).replace(/[─\s]/g, '').toLowerCase()
  if (plain && bodyPlain.includes(plain)) return source

  // Credits = teks KECIL di baris paling bawah (tanpa garis pemisah, tanpa huruf tebal hias)
  const block = smallHtml(escapeHtml(text), ' data-ubot-credits="1"')

  return `${source.trimEnd()}\n${block}`
}

export function newRichKey() {
  return crypto.randomBytes(9).toString('base64url')
}

export function createRichPayload(ownerId, payload = {}, ttlMs = DEFAULT_TTL_MS) {
  cleanup()
  // Caller boleh menentukan key lebih dulu (dipakai CFD supaya callback_data
  // tombol Stop bisa memuat key yang sama dengan payload inline-nya).
  const customKey = String(payload?.key || '')
  const key = /^[A-Za-z0-9_-]{6,32}$/.test(customKey) ? customKey : newRichKey()
  const skipCredits = payload?.skipCredits === true
  const html = stripBlankWatermarkHtml(skipCredits
    ? String(payload.html || '')
    : appendCreditsHtml(String(payload.html || '')))

  pending.set(key, {
    ownerId: Number(ownerId || 0),
    html,
    replyMarkup: payload.replyMarkup || undefined,
    // keepKeyboard=true → reply_markup dibiarkan sebagai inline keyboard asli
    // (TIDAK dipindah ke body). Wajib untuk pesan yang nanti harus di-edit bot,
    // karena Telegram hanya memberi inline_message_id kalau ada inline keyboard.
    keepKeyboard: payload.keepKeyboard === true,
    // rgb=true → bot menganimasikan warna tombol setelah pesan terkirim (help userbot)
    rgb: payload.rgb === true,
    title: String(payload.title || 'Userbot'),
    description: String(payload.description || 'Rich Userbot Message'),
    thumbnailUrl: String(payload.thumbnailUrl || ''),
    media: Array.isArray(payload.media) && payload.media.length
      ? payload.media.slice(0, 10)
      : undefined,
    createdAt: Date.now(),
    expiresAt: Date.now() + Math.max(15_000, Number(ttlMs) || DEFAULT_TTL_MS)
  })
  return key
}

export function getRichPayload(key, ownerId) {
  cleanup()
  const row = pending.get(String(key || ''))
  if (!row) return null
  if (Number(row.ownerId) !== Number(ownerId || 0)) return null
  return row
}

export function deleteRichPayload(key) {
  return pending.delete(String(key || ''))
}

export function richBridgeStats() {
  cleanup()
  return { pending: pending.size }
}


// ═══════════════════════════════════════════════════════════════════════
// INLINE MESSAGE SESSION — pola ".report" Celine V260.
//
// Pesan rich "via @bot" dikirim oleh AKUN userbot lewat inline mode, jadi bot
// TIDAK bisa mengeditnya dengan chat_id + message_id. Bot hanya bisa
// mengeditnya lewat `inline_message_id`, dan Telegram hanya memberikannya:
//   (a) lewat update chosen_inline_result (BotFather → Inline Feedback), atau
//   (b) lewat callback_query saat tombol inline pada pesan itu ditekan.
// Registry ini menjembatani keduanya: userbot menunggu id-nya, bot mengisinya.
// ═══════════════════════════════════════════════════════════════════════
const inlineSessions = new Map() // key -> { ownerId, inlineId, stopped, waiters[], createdAt }
const INLINE_SESSION_TTL_MS = 6 * 60 * 60 * 1000

function cleanupInlineSessions() {
  const now = Date.now()
  for (const [key, s] of inlineSessions) {
    if (now - s.createdAt > INLINE_SESSION_TTL_MS) inlineSessions.delete(key)
  }
}

export function registerInlineSession(key, ownerId) {
  cleanupInlineSessions()
  const k = String(key || '')
  if (!k) return null
  const row = {
    ownerId: Number(ownerId || 0),
    inlineId: '',
    stopped: false,
    waiters: [],
    createdAt: Date.now()
  }
  inlineSessions.set(k, row)
  return row
}

/** Dipanggil bot (chosen_inline_result / callback_query). Return true jika tersimpan. */
export function setInlineMessageId(key, inlineId, fromId = 0) {
  const s = inlineSessions.get(String(key || ''))
  const id = String(inlineId || '')
  if (!s || !id) return false
  // Hanya pemilik sesi yang boleh mengikat id (cegah user lain membajak edit).
  if (fromId && s.ownerId && Number(fromId) !== s.ownerId) return false
  s.inlineId = id
  for (const resolve of s.waiters.splice(0)) resolve(id)
  return true
}

export function getInlineMessageId(key) {
  return inlineSessions.get(String(key || ''))?.inlineId || ''
}

export function waitInlineMessageId(key, ms = 8000) {
  const s = inlineSessions.get(String(key || ''))
  if (!s) return Promise.resolve('')
  if (s.inlineId) return Promise.resolve(s.inlineId)
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      const i = s.waiters.indexOf(done)
      if (i >= 0) s.waiters.splice(i, 1)
      resolve('')
    }, Math.max(100, Number(ms) || 8000))
    function done(id) { clearTimeout(timer); resolve(id) }
    s.waiters.push(done)
  })
}

/** Dipanggil tombol Stop. Return 'ok' | 'not_owner' | 'gone'. */
export function requestInlineStop(key, userId) {
  const s = inlineSessions.get(String(key || ''))
  if (!s) return 'gone'
  if (s.ownerId && Number(userId) !== s.ownerId) return 'not_owner'
  s.stopped = true
  return 'ok'
}

export function isInlineStopped(key) {
  return inlineSessions.get(String(key || ''))?.stopped === true
}

export function endInlineSession(key) {
  return inlineSessions.delete(String(key || ''))
}
