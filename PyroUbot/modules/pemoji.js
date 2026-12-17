// MEYMELL Premium Owner Relay — proof-of-delivery, NOT a Premium bypass.
// Only the online OWNER_ID Premium session is allowed to post, from its own identity.
// Chat allowlist required, no deleting/editing the triggering user's message.
import { config } from '../config.js'
import { sendPremiumCompanionText } from '../core/premium-companion.js'

const ICON = '<tg-emoji emoji-id="6206323928512602557">✨</tg-emoji>'
const ARROW = '<tg-emoji emoji-id="5260450573768990626">➡️</tg-emoji>'
const lastSent = new Map()

export const meta = {
  title: 'Tes Emoji Premium Pendamping',
  description: 'Uji pesan emoji premium dari sesi owner di grup/channel yang diizinkan.',
  category: 'Owner',
  usage: '{prefix}pemoji [teks] / {prefix}phelp',
  aliases: ['phelp'],
  emoji: 'sparkle',
  hidden: false
}

function enabled() {
  return /^(1|true|yes|on)$/i.test(String(process.env.MEYMELL_PREMIUM_RELAY || '').trim())
}

function allowedChats() {
  return new Set(String(process.env.MEYMELL_PREMIUM_RELAY_CHAT_IDS || '')
    .split(/[\s,;]+/).map(x => x.trim()).filter(x => /^-?\d{5,20}$/.test(x)))
}

function esc(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function chatLabel(error) {
  const msg = String(error?.rpcError?.errorMessage || error?.errorMessage || error?.message || error || '')
  if (/CHAT_WRITE_FORBIDDEN|CHAT_ADMIN_REQUIRED|USER_BANNED_IN_CHANNEL|CHANNEL_PRIVATE|PEER_ID_INVALID|CHAT_GUEST_SEND_FORBIDDEN/i.test(msg)) {
    return 'Akun owner Premium tidak punya akses atau izin kirim di chat ini.'
  }
  if (/COMPANION_EMOJI_LOOKUP_FAILED/i.test(msg)) return 'ID emoji tidak berhasil diverifikasi lewat Telegram; tidak dikirim sebagai emoji palsu.'
  if (/PREMIUM_ACCOUNT_REQUIRED/i.test(msg)) return 'Telegram meminta akun Premium untuk emoji tersebut.'
  if (/FLOOD_WAIT|SLOWMODE_WAIT/i.test(msg)) return 'Telegram membatasi sementara pengiriman; coba lagi nanti.'
  return 'Telegram menolak pengiriman Premium Companion. Periksa log [PREMIUM RELAY].'
}

function helpPreview(ctx) {
  const prefix = String(ctx.prefix ?? '.')
  const commands = (ctx.manager?.registry?.modules?.() || [])
    .filter(row => row && !row.hidden && row.command)
    .slice(0, 12)
    .map((row, index) => `${index + 1}. ${esc(prefix + row.command)}`)
  return `${ICON} MEYMELL • HELP PREMIUM\n` +
    `Dikirim oleh akun owner Premium (bukan userbot non-Premium).\n\n` +
    `${commands.join('\n') || 'Modul belum tersedia.'}\n\n` +
    `${ARROW} Tombol dan halaman lengkap: jalankan ${esc(prefix)}help dari akun userbot.\n` +
    'Ini pratinjau teks; pesan akun biasa tidak mendukung tombol Rich bot.'
}

export async function run(ctx) {
  const { msg, self, manager } = ctx
  if (!enabled()) {
    await msg.replyText('🔒 Tes relay belum aktif. Set MEYMELL_PREMIUM_RELAY=true dan daftar chat yang diizinkan di .env.')
    return
  }

  const chatId = String(msg?.chat?.id || '')
  const allow = allowedChats()
  if (!chatId || !allow.size || !allow.has(chatId)) {
    await msg.replyText('🔒 Chat belum masuk MEYMELL_PREMIUM_RELAY_CHAT_IDS. Tes hanya di chat yang kamu izinkan.')
    return
  }

  const ownerId = Number(config.ownerId || 0)
  const runtime = manager?.get?.(ownerId)
  if (!ownerId || !runtime?.client || !runtime?.ready || !manager?.has?.(ownerId)) {
    await msg.replyText('⚠️ Sesi owner Premium (OWNER_ID) harus login dan ONLINE sebagai salah satu akun di userbot ini. Bot token tidak cukup untuk cara Kloning & Edit.')
    return
  }

  // Do not send as another identity. The owner must be a genuine active Premium user.
  const premium = runtime.self?.isPremium ?? runtime.self?.premium
  if (premium === false) {
    await msg.replyText('⚠️ Akun owner yang tersambung terdeteksi bukan Telegram Premium.')
    return
  }

  const mode = String(ctx.command || 'pemoji').toLowerCase()
  const args = String(ctx.rawArgs || '').trim()
  if (args.length > 180) {
    await msg.replyText('⚠️ Batasi teks tes sampai 180 karakter agar tidak spam.')
    return
  }

  const key = `${ownerId}:${chatId}`
  const now = Date.now()
  if (now - (lastSent.get(key) || 0) < 20000) {
    await msg.replyText('⏳ Tunggu 20 detik sebelum mencoba lagi di chat yang sama.')
    return
  }
  // Reserve the cooldown before awaiting network calls (prevents double send).
  lastSent.set(key, now)

  const html = mode === 'phelp' ? helpPreview(ctx) :
    `${ICON} MEYMELL • PREMIUM COMPANION\n\n` +
    `${ARROW} ${esc(args || 'Tes emoji Premium langsung di chat ini.')}\n\n` +
    'Dikirim secara langsung oleh akun owner Premium.'

  try {
    await sendPremiumCompanionText(runtime.client, chatId, html)
    // A successful API request does not prove how each Telegram client renders an entity.
    console.log(`[PREMIUM RELAY] sent owner=${ownerId} triggeredBy=${Number(self?.id || 0)} chat=${chatId} mode=${mode}`)
  } catch (error) {
    lastSent.delete(key)
    console.warn(`[PREMIUM RELAY] error owner=${ownerId} chat=${chatId} ${String(error?.message || error).slice(0,250)}`)
    await msg.replyText(`❌ ${chatLabel(error)}`)
  }
}
