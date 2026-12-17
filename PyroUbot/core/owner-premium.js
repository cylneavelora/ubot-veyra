// Deteksi status Telegram Premium PEMILIK bot (OWNER_ID) dan sinkronkan ke rich-ui.
// Emoji premium pada pesan bot (Rich / Guest / Inline / Bot API) hanya dirender Telegram
// bila pemilik bot Premium. Jika Premium → emoji premium aktif untuk SEMUA user ubot
// (termasuk yang akunnya non-Premium). Jika tidak → otomatis emoji biasa, pesan tetap terkirim.
//
// Aktif secara default; hanya OWNER_PREMIUM=false yang mematikan.
import { setOwnerPremium, getOwnerPremium } from './helpers/rich-ui.js'

function envOverride() {
  const v = String(process.env.OWNER_PREMIUM ?? 'auto').trim().toLowerCase()
  if (/^(1|true|yes|on)$/.test(v)) return true
  if (/^(0|false|no|off)$/.test(v)) return false
  return null // auto
}

export function detectOwnerPremium(manager, ownerId) {
  const forced = envOverride()
  if (forced !== null) return { value: forced, source: 'env' }

  // auto: JANGAN matikan emoji premium berdasarkan tebakan. Akun OWNER_ID belum tentu
  // akun pemilik bot di BotFather (yang dicek Telegram). Matikan hanya via OWNER_PREMIUM=false.
  return { value: true, source: 'default' }
}

export function refreshOwnerPremium(manager, ownerId, { log = true } = {}) {
  const before = getOwnerPremium()
  const { value, source } = detectOwnerPremium(manager, ownerId)
  // 'unknown' tidak menimpa hasil sebelumnya (hindari flip-flop saat sesi owner belum online).
  if (value !== null) setOwnerPremium(value)
  const after = getOwnerPremium()
  if (log && (before !== after || source !== 'unknown')) {
    console.log(`[EMOJI] owner_premium=${after === null ? 'UNKNOWN(anggap aktif)' : after ? 'YA' : 'TIDAK'} sumber=${source}` +
      (after === false ? ' → emoji premium dimatikan, memakai emoji biasa' : ''))
  }
  return after
}

export function startOwnerPremiumWatch(manager, ownerId, everyMs = 10 * 60_000) {
  refreshOwnerPremium(manager, ownerId)
  const timer = setInterval(() => refreshOwnerPremium(manager, ownerId, { log: false }), everyMs)
  timer.unref?.()
  // Sesi owner biasanya baru online beberapa detik setelah boot → cek ulang cepat.
  for (const ms of [15_000, 60_000]) setTimeout(() => refreshOwnerPremium(manager, ownerId), ms).unref?.()
  return timer
}
