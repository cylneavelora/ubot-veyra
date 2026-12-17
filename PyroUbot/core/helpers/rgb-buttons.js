/**
 * RGB / color-cycle animation untuk tombol HELP (Telegram button `style`).
 *
 * Cara kerja (sama seperti di video referensi):
 *  - Pesan help dikirim sekali, lalu DI-EDIT berkala (editMessageText).
 *  - Tiap frame SEMUA tombol memakai satu warna: biru -> hijau -> merah -> ...
 *  - Ikon emoji tombol ikut berganti tiap frame (opsional, RGB_ICONS).
 *
 * Perbaikan v14:
 *  - Edit selalu IN-PLACE (sebelumnya di grup tiap frame malah KIRIM PESAN BARU).
 *  - noDowngrade: kalau edit rich gagal, pesan TIDAK diturunkan jadi teks polos.
 *  - stopAllRgbForChat hanya menghentikan animasi milik chat/owner itu
 *    (sebelumnya menghentikan SEMUA animasi inline milik semua orang).
 *  - Hormati retry_after dari Telegram + antrean global anti-flood.
 *  - Delay grup lebih panjang (limit Telegram ±20 edit/menit per grup).
 *  - buildMarkup(style, frame) -> frame dipakai untuk rotasi ikon.
 *
 * Perbaikan v16:
 *  - Tempo diperlambat (default 3500 ms/warna, sebelumnya 900 ms). Di video referensi
 *    tiap warna bertahan ±3-6 dtk dan peralihannya di-crossfade oleh klien Telegram;
 *    edit terlalu rapat membuat warna terlihat berkedip / patah-patah.
 *  - bodyOnly: edit animasi tidak pernah jatuh ke inline keyboard klasik.
 *  - waveSteps/waveStepMs: pergantian warna bertahap atas→bawah supaya mengalir.
 */

const MAX_ACTIVE = 40
const GLOBAL_GAP_MS = 45 // jarak minimal antar edit (semua animator) ~ 22 edit/detik
const VALID_STYLES = ['primary', 'success', 'danger']

const active = new Map() // key -> { token, timer, stopped, ownerId, chatId }

let nextSlotAt = 0
function takeGlobalSlot() {
  const now = Date.now()
  const at = Math.max(now, nextSlotAt)
  nextSlotAt = at + GLOBAL_GAP_MS
  return at - now
}

function makeKey(chatId, messageId, inlineMessageId = '') {
  if (inlineMessageId) return `inline:${inlineMessageId}`
  return `chat:${Number(chatId) || 0}:${Number(messageId) || 0}`
}

function killEntry(key) {
  const entry = active.get(key)
  if (!entry) return
  entry.stopped = true
  if (entry.timer) clearTimeout(entry.timer)
  entry.timer = null
  active.delete(key)
}

export function stopRgb(chatId, messageId, inlineMessageId = '') {
  killEntry(makeKey(chatId, messageId, inlineMessageId))
}

/** Hentikan semua animasi milik chat (atau owner/user) tertentu. */
export function stopAllRgbForChat(chatId, ownerId = 0) {
  const cid = Number(chatId) || 0
  const oid = Number(ownerId) || 0
  for (const [key, entry] of [...active.entries()]) {
    const sameChat = cid && entry.chatId === cid
    const sameOwner = oid && entry.ownerId === oid
    if (sameChat || sameOwner) killEntry(key)
  }
}

export function stopAllRgb() {
  for (const key of [...active.keys()]) killEntry(key)
}

function errDesc(err) {
  return String(err?.response?.data?.description || err?.message || err || '')
}

function retryAfterMs(err) {
  const sec = Number(err?.response?.data?.parameters?.retry_after)
  if (Number.isFinite(sec) && sec > 0) return Math.min(sec, 60) * 1000
  const m = errDesc(err).match(/retry after (\d+)/i)
  if (m) return Math.min(Number(m[1]), 60) * 1000
  return 0
}

/**
 * Mulai siklus RGB pada pesan help yang SUDAH terkirim.
 *
 * @param {object}   opts
 * @param {object}   opts.ui               RichUI (butuh editRich)
 * @param {number}   [opts.chatId]
 * @param {number}   [opts.messageId]
 * @param {string}   [opts.inlineMessageId]
 * @param {number}   [opts.ownerId]        user pemilik animasi (untuk mode inline)
 * @param {string}   opts.html             HTML pesan (isi tidak diubah)
 * @param {function} opts.buildMarkup      (style, frame) => reply_markup
 * @param {string[]} [opts.styles]         urutan warna
 * @param {number}   [opts.delayMs]
 * @param {number}   [opts.groupDelayMs]   delay khusus grup/supergroup
 * @param {number}   [opts.maxCycles]      0 = satu kali ganti saja lalu settle
 * @param {number}   [opts.minDelayMs]     batas bawah delay (default 700)
 */
export function startRgbCycle({
  ui,
  chatId = 0,
  messageId = 0,
  inlineMessageId = '',
  ownerId = 0,
  html = '',
  buildMarkup,
  styles = VALID_STYLES,
  delayMs = 3500,       // tiap warna bertahan ±3,5 dtk; klien Telegram meng-crossfade (halus)
  groupDelayMs = 3500,
  maxCycles = 40,
  minDelayMs = 1500, // batas bawah anti-flood (tes boleh menurunkan)
  waveSteps = 1,     // >=2 → warna berganti bertahap atas→bawah (efek gelombang), 1 = serempak
  waveStepMs = 350,  // jeda antar langkah gelombang
  startDelayMs = 0,  // jeda sebelum warna pertama berganti (0 = pakai gap). Help: 3000
  skipCredits = false // true = jangan tambah credits saat edit (samakan dengan pesan asli)
} = {}) {
  if (!ui || typeof ui.editRich !== 'function') return false
  if (typeof buildMarkup !== 'function') return false

  const safeStyles = (styles || []).filter((s) => VALID_STYLES.includes(s))
  if (!safeStyles.length) return false
  if (!inlineMessageId && !(Number(chatId) && Number(messageId))) return false

  const isGroup = Number(chatId) < 0
  const gap = Math.max(Number(minDelayMs) || 0, isGroup ? Math.max(delayMs, groupDelayMs) : delayMs)
  const cycles = Math.max(0, Number(maxCycles) || 0)
  const total = isGroup && cycles ? Math.min(cycles, 20) : cycles // grup: batasi jumlah edit (3,5 dtk x 20 ≈ 70 dtk)

  const key = makeKey(chatId, messageId, inlineMessageId)
  killEntry(key)

  // Batasi animator bersamaan: buang yang paling lama
  while (active.size >= MAX_ACTIVE) {
    const oldest = active.keys().next().value
    if (oldest === undefined) break
    killEntry(oldest)
  }

  const token = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const entry = {
    token,
    timer: null,
    stopped: false,
    ownerId: Number(ownerId) || 0,
    chatId: Number(chatId) || 0
  }
  active.set(key, entry)

  const target = inlineMessageId ? { inlineMessageId } : { chatId, messageId }
  const alive = () => !entry.stopped && active.get(key)?.token === token

  let cycle = 0
  let styleIdx = 0
  let failures = 0

  const editMarkup = (markup) => ui.editRich({
    ...target,
    html,
    replyMarkup: markup,
    retries: 0,
    skipCredits,
    inPlace: true,       // JANGAN kirim pesan baru di grup
    noDowngrade: true,   // JANGAN turunkan rich -> teks polos kalau gagal
    bodyOnly: true       // JANGAN jatuh ke keyboard kotak terpisah dari teks rich
  })
  const edit = (style, frame) => editMarkup(buildMarkup(style, frame))

  // Gelombang: baris atas berganti dulu, baris bawah menyusul → terlihat mengalir, bukan patah.
  // Hanya untuk chat non-grup (limit edit grup ketat) dan otomatis mati jika kena rate limit.
  const wantWave = !isGroup && Math.max(1, Math.min(5, Number(waveSteps) || 1)) >= 2
  const steps = Math.max(1, Math.min(5, Number(waveSteps) || 1))
  const stepMs = Math.max(250, Math.min(1000, Number(waveStepMs) || 350))
  let waveOn = wantWave

  const waveMarkups = (prevStyle, style, frame) => {
    const next = buildMarkup(style, frame)?.inline_keyboard
    const prev = buildMarkup(prevStyle, frame)?.inline_keyboard
    if (!Array.isArray(next) || !Array.isArray(prev) || next.length < 2 || next.length !== prev.length) return null
    const out = []
    for (let i = 1; i <= steps; i++) {
      const k = i === steps ? next.length : Math.ceil((next.length * i) / steps)
      out.push({ inline_keyboard: next.slice(0, k).concat(prev.slice(k)) })
    }
    return out
  }

  const schedule = (ms) => {
    if (!alive()) return
    entry.timer = setTimeout(tick, ms)
  }

  const tick = async () => {
    if (!alive()) return

    // antre global supaya banyak animator tidak membanjiri Bot API
    const wait = takeGlobalSlot()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    if (!alive()) return

    cycle += 1

    // selesai -> kembalikan ke warna awal (frame 0) lalu berhenti
    if (cycle > total) {
      try { await edit(safeStyles[0], 0) } catch (_) {}
      killEntry(key)
      return
    }

    const prevStyle = safeStyles[styleIdx]
    styleIdx = (styleIdx + 1) % safeStyles.length
    let nextGap = gap
    try {
      const stages = waveOn ? waveMarkups(prevStyle, safeStyles[styleIdx], cycle) : null
      if (stages) {
        for (let i = 0; i < stages.length; i++) {
          if (i > 0) {
            await new Promise((r) => setTimeout(r, stepMs))
            if (!alive()) return
            const w = takeGlobalSlot()
            if (w > 0) await new Promise((r) => setTimeout(r, w))
            if (!alive()) return
          }
          try {
            await editMarkup(stages[i])
          } catch (stepErr) {
            if (/message is not modified/i.test(errDesc(stepErr))) continue
            throw stepErr
          }
        }
        nextGap = Math.max(gap - (stages.length - 1) * stepMs, 1000)
      } else {
        await edit(safeStyles[styleIdx], cycle)
      }
      failures = 0
    } catch (err) {
      const desc = errDesc(err)
      if (/message is not modified/i.test(desc)) {
        // aman, lanjut
      } else if (/message to edit not found|message can.t be edited|MESSAGE_ID_INVALID|message_id_invalid|chat not found|bot was blocked|bot was kicked/i.test(desc)) {
        killEntry(key)
        return
      } else if (/too many requests|retry after|flood/i.test(desc)) {
        waveOn = false // kena limit → kembali ke 1 edit per warna
        if (!alive()) return
        schedule(Math.max(retryAfterMs(err), gap * 2, 2000))
        return
      } else {
        failures += 1
        if (failures >= 3) {
          console.warn('[RGB] berhenti:', desc.slice(0, 160))
          killEntry(key)
          return
        }
      }
    }
    schedule(nextGap)
  }

  // Perubahan pertama setelah delay (pesan awal sudah punya style sendiri).
  // startDelayMs (mis. 3000) = diam 3 dtk lalu RGB jalan sendiri, tanpa perlu tombol ditekan.
  const firstDelay = Number(startDelayMs) > 0 ? Math.max(1000, Number(startDelayMs)) : gap
  schedule(firstDelay)
  return true
}

export function isRgbActive(chatId, messageId, inlineMessageId = '') {
  return active.has(makeKey(chatId, messageId, inlineMessageId))
}

export function rgbActiveCount() {
  return active.size
}

/**
 * Warnai SEMUA tombol sebuah reply_markup dengan satu style (+ rotasi ikon).
 * Dipakai untuk help userbot (callback `ih:`) tanpa harus mengubah tiap builder keyboard.
 *
 * @param {object}   markup   { inline_keyboard: [[button,...],...] }
 * @param {string}   style    primary | success | danger
 * @param {number}   frame    nomor frame (0 = ikon asli)
 * @param {string[]} iconIds  daftar custom emoji id untuk rotasi ikon (opsional)
 */
export function recolorMarkup(markup, style, frame = 0, iconIds = []) {
  const rows = markup?.inline_keyboard
  if (!Array.isArray(rows)) return markup
  const ok = VALID_STYLES.includes(style)
  let n = 0
  return {
    ...markup,
    inline_keyboard: rows.map((row) => row.map((btn) => {
      const out = { ...btn }
      if (ok) out.style = style
      if (frame && iconIds.length && out.icon_custom_emoji_id) {
        out.icon_custom_emoji_id = iconIds[(Number(frame) + n * 3) % iconIds.length]
      }
      n += 1
      return out
    }))
  }
}
