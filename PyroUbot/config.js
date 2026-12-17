import 'dotenv/config'

// ── Saklar global watermark/credits ──────────────────────────────────────────────
// Nonaktifkan dengan SALAH SATU:  WATERMARK_ENABLED=false   |   WATERMARK_TEXT=off   |   CREDITS_TEXT=off
// (nilai kosong juga dianggap mati). Dulu kolom dikosongkan tetap muncul karena tiap modul punya teks
// bawaan sendiri — sekarang semua modul ikut saklar ini lewat teks tak-terlihat + filter di renderer Rich.
{
  const OFF = /^(|0|false|no|off|none|mati|nonaktif|-)$/i
  const flag = process.env.WATERMARK_ENABLED
  const textOff = ['WATERMARK_TEXT', 'CREDITS_TEXT'].some((k) => k in process.env && OFF.test(String(process.env[k]).trim()))
  const flagOff = flag !== undefined && String(flag).trim() !== '' && /^(0|false|no|off|none|mati|nonaktif)$/i.test(String(flag).trim())
  if (flagOff || textOff) {
    process.env.WATERMARK_OFF = '1'
    process.env.WATERMARK_TEXT = '\u200B'
    process.env.CREDITS_TEXT = '\u200B'
  }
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
  defaultPrefix: process.env.DEFAULT_PREFIX || '.',
  timezone: process.env.TZ || 'Asia/Jakarta',
  botName: String(process.env.USERBOT_NAME || 'Celine').trim().slice(0, 60) || 'Celine',
  developerUrl: String(process.env.DEVELOPER_URL || 'https://t.me/callmymell').trim(),
  channelUrl: String(process.env.CHANNEL_URL || 'https://t.me/MakloehF').trim(),
  guestMode: String(process.env.GUEST_MODE ?? 'true').toLowerCase() !== 'false',
  guestInlineFallback: String(process.env.GUEST_INLINE_FALLBACK ?? 'false').toLowerCase() === 'true',
  guestDeleteTrigger: String(process.env.GUEST_DELETE_TRIGGER ?? 'true').toLowerCase() !== 'false',
  // Teks pengganti pesan #gb_ (edit, bukan hapus). Contoh: Userbot by: @celineveyra
  guestTriggerEdit: String(process.env.GUEST_TRIGGER_EDIT || 'Userbot by: @celineveyra').trim(),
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
  // RGB_BUTTONS=true|false  → saklar utama (default true)
  // RGB_DELAY_MS=3500       → lama tiap warna bertahan di private (min 1500, max 15000). Pelan = halus, klien Telegram meng-crossfade antar warna
  // RGB_GROUP_DELAY_MS=3500 → lama tiap warna di grup (min 3000; limit Telegram ±20 edit/menit per grup)
  // RGB_MAX_CYCLES=40       → berapa kali ganti warna lalu berhenti (0 = tidak animasi lanjut, max 120)
  // RGB_STYLES=primary,success,danger  → urutan warna Telegram (biru→hijau→merah)
  // RGB_ICONS=true|false    → ikon emoji tombol ikut berganti tiap frame (seperti di video)
  // RGB_WAVE_STEPS=1        → warna berganti bertahap atas→bawah dalam N langkah (1 = serempak/mati, max 5)
  // RGB_WAVE_STEP_MS=350    → jeda antar langkah gelombang (min 250, max 1000)
  rgbButtons: String(process.env.RGB_BUTTONS ?? 'true').toLowerCase() !== 'false',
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
