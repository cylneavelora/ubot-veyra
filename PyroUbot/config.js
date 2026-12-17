import 'dotenv/config'

// ── Branding terpusat dari USERBOT_NAME ───────────────────────────────────────────
// Semua tampilan (credits, guest trigger, autoai title, home, start notify) mengikuti
// USERBOT_NAME di .env. Ganti satu nilai → seluruh sistem ikut.
const OFF_RE = /^(|0|false|no|off|none|mati|nonaktif|-)$/i
const brandName = (() => {
  const n = String(process.env.USERBOT_NAME || 'Celine').trim().slice(0, 60)
  return n || 'Celine'
})()
const brandOwnerUser = String(process.env.OWNER_USERNAME || '').replace(/^@/, '').trim()
const brandCreditsAuto = brandOwnerUser
  ? `userbot by: @${brandOwnerUser}`
  : `userbot by: ${brandName}`

// CREDITS_ENABLED=true|false  (alias lama: WATERMARK_ENABLED)
// CREDITS_SIZE=small|sub|footer|plain  (alias: RICH_SMALL_TAG)
// CREDITS_TEXT kosong → otomatis ikut USERBOT_NAME / OWNER_USERNAME
{
  const flag = process.env.CREDITS_ENABLED ?? process.env.WATERMARK_ENABLED
  const textRaw = process.env.CREDITS_TEXT
  const textOff = textRaw !== undefined && OFF_RE.test(String(textRaw).trim())
  const flagOff = flag !== undefined && String(flag).trim() !== '' && /^(0|false|no|off|none|mati|nonaktif)$/i.test(String(flag).trim())
  // Default: credits OFF kecuali eksplisit true
  const enabled = !flagOff && !textOff && /^(1|true|yes|on)$/i.test(String(flag ?? 'false').trim())
  if (!enabled) {
    process.env.WATERMARK_OFF = '1'
    process.env.WATERMARK_TEXT = '\u200B'
    process.env.CREDITS_TEXT = '\u200B'
  } else {
    process.env.WATERMARK_OFF = '0'
    const custom = String(textRaw || process.env.WATERMARK_TEXT || '').trim()
    const finalText = (!custom || OFF_RE.test(custom) || /celineveyra|meymel|callmymell/i.test(custom))
      ? brandCreditsAuto
      : custom
    process.env.CREDITS_TEXT = finalText
    process.env.WATERMARK_TEXT = finalText
  }
  // Ukuran teks credits
  const size = String(process.env.CREDITS_SIZE || process.env.RICH_SMALL_TAG || 'small').trim().toLowerCase()
  process.env.RICH_SMALL_TAG = ['small', 'sub', 'footer', 'plain'].includes(size) ? size : 'small'
  // Guest trigger edit ikut brand bila masih default lama / kosong
  const gte = String(process.env.GUEST_TRIGGER_EDIT || '').trim()
  if (!gte || /celineveyra|meymel|callmymell/i.test(gte)) {
    process.env.GUEST_TRIGGER_EDIT = brandCreditsAuto
  }
  // Ekspos brand name agar modul tanpa import config tetap bisa baca
  process.env.USERBOT_NAME = brandName
  process.env.__UBOT_BRAND_NAME = brandName
  process.env.__UBOT_BRAND_CREDITS = process.env.CREDITS_TEXT || brandCreditsAuto
}
try {
  console.log('[QRIS ENV]', {
    QRIS_SIZE: process.env.QRIS_SIZE || '(default 240)',
    QRIS_PAD: process.env.QRIS_PAD || '(default 18)',
    QRIS_MARGIN: process.env.QRIS_MARGIN || '(default 12)',
    QRIS_CANVAS_SIZE: process.env.QRIS_CANVAS_SIZE || process.env.QRIS_PAD || '(default 480)'
  })
} catch {}


const int = (value, fallback = 0) => {
  const n = Number.parseInt(String(value ?? ''), 10)
  return Number.isFinite(n) ? n : fallback
}
const intList = (value = '') => String(value)
  .split(/[\s,]+/).map((v) => Number.parseInt(v, 10)).filter(Number.isFinite)

export const config = Object.freeze({
  apiId: int(process.env.API_ID),
  apiHash: process.env.API_HASH || '',
  botToken: process.env.BOT_TOKEN || '',
  ownerId: int(process.env.OWNER_ID),
  devs: intList(process.env.DEVS),
  maxBot: int(process.env.MAX_BOT, 999),
  logsMakerUbot: int(process.env.LOGS_MAKER_UBOT),
  // ── Notifikasi /start → channel ──────────────────────────────────────────
  // START_NOTIFY_CHAT = target channel. Boleh:
  //   - link: https://t.me/namachannel  |  t.me/namachannel
  //   - username: @namachannel  |  namachannel
  //   - id numerik: -1001234567890
  // Kosong = pakai LOGS_MAKER_UBOT, lalu owner.
  // START_NOTIFY_THUMB = URL foto thumbnail kartu notifikasi (http/https). Kosong = tanpa foto.
  // UBOT_LINK = tombol "Link Ubot" (contoh https://t.me/YourBot). Kosong = auto dari username bot.
  // OWNER_USERNAME = username owner/dev tanpa @ (untuk tombol Info Owner).
  startNotifyChat: String(process.env.START_NOTIFY_CHAT || process.env.LOGS_MAKER_UBOT || '').trim(),
  startNotifyThumb: String(process.env.START_NOTIFY_THUMB || process.env.START_NOTIFY_THUMBNAIL || '').trim(),
  ubotLink: String(process.env.UBOT_LINK || process.env.BOT_LINK || '').trim(),
  ownerUsername: String(process.env.OWNER_USERNAME || '').replace(/^@/, '').trim(),
  defaultPrefix: process.env.DEFAULT_PREFIX || '.',
  timezone: process.env.TZ || 'Asia/Jakarta',
  botName: brandName,
  // Credits / watermark (satu saklar + ukuran teks; teks auto dari USERBOT_NAME)
  creditsEnabled: process.env.WATERMARK_OFF !== '1',
  creditsSize: String(process.env.RICH_SMALL_TAG || 'small').trim().toLowerCase(),
  creditsText: String(process.env.CREDITS_TEXT || brandCreditsAuto).trim(),
  developerUrl: String(process.env.DEVELOPER_URL || 'https://t.me/callmymell').trim(),
  channelUrl: String(process.env.CHANNEL_URL || 'https://t.me/MakloehF').trim(),
  guestMode: String(process.env.GUEST_MODE ?? 'true').toLowerCase() !== 'false',
  guestInlineFallback: String(process.env.GUEST_INLINE_FALLBACK ?? 'false').toLowerCase() === 'true',
  guestDeleteTrigger: String(process.env.GUEST_DELETE_TRIGGER ?? 'true').toLowerCase() !== 'false',
  // Teks pengganti pesan #gb_ — ikut brand dari USERBOT_NAME
  guestTriggerEdit: String(process.env.GUEST_TRIGGER_EDIT || brandCreditsAuto).trim() || brandCreditsAuto,
  liveRich: String(process.env.LIVE_RICH ?? 'true').toLowerCase() !== 'false',
  // Semua media branding opsional; kosong berarti tidak ditampilkan.
  helpVideos: [
    process.env.HELP_VIDEO_1 || process.env.HELP_VIDEO || '',
    process.env.HELP_VIDEO_2 || '',
    process.env.HELP_VIDEO_3 || ''
  ].map((x) => String(x || '').trim()).filter(Boolean).slice(0, 3),
  helpAudio: String(process.env.HELP_AUDIO || '').trim(),
  helpPhotos: [
    process.env.HELP_PHOTO_1 || '',
    process.env.HELP_PHOTO_2 || '',
    process.env.HELP_PHOTO_3 || '',
    process.env.HELP_PHOTO_4 || '',
    process.env.HELP_PHOTO_5 || '',
    process.env.HELP_PHOTO_6 || '',
    process.env.HELP_PHOTO_7 || '',
    process.env.HELP_PHOTO_8 || ''
  ].map((x) => String(x || '').trim()).filter(Boolean).slice(0, 8),
  // QRIS & DANA untuk beli role (pola Celine Veyra)
  qrisImage: String(process.env.QRIS_IMAGE || '').trim(),
  danaNumber: String(process.env.DANA_NUMBER || '').trim(),
  // Ukuran inti QR (px). Default 240 + padding putih biar tidak ngezoom di rich card.
  // .env: QRIS_SIZE=200  QRIS_PAD=18  QRIS_MARGIN=16
  qrisSize: Math.max(120, Math.min(800, int(process.env.QRIS_SIZE, 240))),
  qrisPad: Math.max(0, Math.min(40, int(process.env.QRIS_PAD, 18))),
  qrisMargin: Math.max(4, Math.min(40, int(process.env.QRIS_MARGIN, 16))),

  // ── RGB Button Animation (HELP menu) ──────────────────────────────────────
  // RGB_BUTTONS=true|false  → saklar utama help (default true)
  // CONTROL_RGB_BUTTONS=true|false → RGB di home/start control bot (default true)
  // CONTROL_RGB_DELAY_MS=3000 → jeda ganti warna tombol control (default 3 dtk)
  // RGB_DELAY_MS=3500       → lama tiap warna bertahan di private help
  // RGB_GROUP_DELAY_MS=3500 → lama tiap warna di grup
  // RGB_MAX_CYCLES=40       → berapa kali ganti warna lalu berhenti
  // RGB_STYLES=primary,success,danger  → urutan warna Telegram
  // RGB_ICONS=true|false    → ikon emoji tombol ikut berganti tiap frame
  // RGB_WAVE_STEPS=1        → gelombang warna (1 = serempak)
  // RGB_WAVE_STEP_MS=350    → jeda langkah gelombang
  rgbStartDelayMs: Math.max(1000, Math.min(15000, int(process.env.RGB_START_DELAY_MS, 3000))), // help: diam sekian ms lalu RGB otomatis
  rgbButtons: String(process.env.RGB_BUTTONS ?? 'true').toLowerCase() !== 'false',
  controlRgbButtons: String(process.env.CONTROL_RGB_BUTTONS ?? 'true').toLowerCase() !== 'false',
  controlRgbDelayMs: Math.max(1500, Math.min(15000, int(process.env.CONTROL_RGB_DELAY_MS, 3000))),
  rgbDelayMs: Math.max(1500, Math.min(15000, int(process.env.RGB_DELAY_MS, 3500))),
  rgbGroupDelayMs: Math.max(3000, Math.min(20000, int(process.env.RGB_GROUP_DELAY_MS, 3500))),
  rgbMaxCycles: Math.max(0, Math.min(120, int(process.env.RGB_MAX_CYCLES, 40))),
  rgbIcons: String(process.env.RGB_ICONS ?? 'true').toLowerCase() !== 'false',
  rgbWaveSteps: Math.max(1, Math.min(5, int(process.env.RGB_WAVE_STEPS, 1))),
  rgbWaveStepMs: Math.max(250, Math.min(1000, int(process.env.RGB_WAVE_STEP_MS, 350))),
  rgbStyles: (() => {
    const list = String(process.env.RGB_STYLES || 'primary,success,danger')
      .split(/[\s,]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => ['primary', 'success', 'danger'].includes(s))
    return list.length ? list : ['primary', 'success', 'danger']
  })()
})

export function validateConfig() {
  const missing = []
  if (!config.apiId) missing.push('API_ID')
  if (!config.apiHash) missing.push('API_HASH')
  if (!config.botToken) missing.push('BOT_TOKEN')
  if (!config.ownerId) missing.push('OWNER_ID')
  if (missing.length) throw new Error(`ENV belum lengkap: ${missing.join(', ')}`)
}
