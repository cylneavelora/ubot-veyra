import axios from 'axios'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const __require = createRequire(import.meta.url)
import { appendCreditsHtml } from '../rich-bridge.js'
import { smallHtml, plainFont } from './small-text.js'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Custom emoji IDs reused from the Auto Order Panel UI.
// Telegram renders these as custom/premium emoji in bot-generated Rich Messages.
export const PREMIUM_EMOJI = Object.freeze({
  sparkle: { id: '5461151367559141950', fallback: '✨' },
  rocket: { id: '5217880283860194582', fallback: '🚀' },
  box: { id: '5463172695132745432', fallback: '📦' },
  shop: { id: '5226656353744862682', fallback: '🛒' },
  pay: { id: '5902056028513505203', fallback: '💳' },
  user: { id: '4972406813946282823', fallback: '👤' },
  tag: { id: '5987802868734760945', fallback: '🏷️' },
  id: { id: '6030656587830399914', fallback: '🆔' },
  chart: { id: '6032808241891644148', fallback: '📊' },
  group: { id: '5453957997418004470', fallback: '👥' },
  status: { id: '5890847821728322055', fallback: '⚡️' },
  time: { id: '5386367538735104399', fallback: '⌛' },
  check: { id: '5764701999429849874', fallback: '✅' },
  cancel: { id: '6025952769712592082', fallback: '❌' },
  star: { id: '6030643930561778170', fallback: '⭐' },
  admin: { id: '5785281906459283269', fallback: '🎁' },
  module: { id: '5992390297533816030', fallback: '📦' },
  info: { id: '5204242830687494041', fallback: '🧾' },
  dot: { id: '6098394273697240730', fallback: '🔹' },

  // Extra premium emoji supplied by owner for smart BuildAuto rendering.
  medal: { id: '6258291392116691626', fallback: '🥇' },
  bintang5: { id: '4936468614967460670', fallback: '⭐' },
  candle: { id: '5190789872129962198', fallback: '🕯️' },
  cap: { id: '5424942942122964312', fallback: '🧢' },
  gift_top: { id: '5280933624990955096', fallback: '🎁' },
  knife: { id: '5267274641147183379', fallback: '🔪' },
  moon: { id: '5267231541150369367', fallback: '🌙' },
  ghost: { id: '5976451562229210124', fallback: '👻' },
  glow: { id: '5350830008665400761', fallback: '💫' },
  mushroom: { id: '5210694082019482951', fallback: '🍄' },
  thumbs: { id: '5350797680446567268', fallback: '👍' },
  alphabet: { id: '5211102980085932649', fallback: '🔤' },
  gift_ver: { id: '5210848494683708519', fallback: '🎁' },
  gift_dev: { id: '5210818644661002233', fallback: '🎁' },
  blackcat: { id: '5211187127085198061', fallback: '🐈‍⬛' },
  gift_date: { id: '5211016122962304126', fallback: '🎁' },
  devil: { id: '5267505950905878088', fallback: '😈' },
  rice: { id: '5188256863627535342', fallback: '🍙' },
  skull: { id: '5264872878255391549', fallback: '💀' },
  gift_bottom: { id: '5197531888452925507', fallback: '🎁' },

  puzzle: { id: '5425077563577890102', fallback: '🧩' },
  alien: { id: '6097933166008341599', fallback: '👾' },
  grin: { id: '5190715139699010788', fallback: '😁' },
  starbtn: { id: '5348425153397160578', fallback: '🌟' },
  candy: { id: '5395471503603037530', fallback: '🍭' },
  thumbs2: { id: '5463075238029848646', fallback: '👍' },
  keyboard: { id: '5190500356974472463', fallback: '⌨️' },
  laugh: { id: '6100521570998948264', fallback: '😂' },

  effect: { id: '4956259055468282692', fallback: '💫' },
  fire2: { id: '4972059574430335804', fallback: '🔥' },
  refresh2: { id: '6035353718684129368', fallback: '🔄' },
  centang2: { id: '5805523262691611326', fallback: '✅' },
  bluecheck: { id: '5206607081334906820', fallback: '☑️' },
  hp: { id: '5474141032289441762', fallback: '📱' },
  apple: { id: '5467836213572424390', fallback: '🍏' },
  green: { id: '5416081784641168838', fallback: '🟢' },
  red: { id: '4956395910306202687', fallback: '🔴' },
  idea: { id: '5228740817337727023', fallback: '💡' }
})

const PREMIUM_EMOJI_ALIAS = Object.freeze({
  fire: 'rocket',
  flame: 'rocket',
  heart: 'sparkle',
  crown: 'star',
  shield: 'check',
  success: 'check',
  warning: 'time',
  bell: 'status',
  refresh: 'sparkle',
  settings: 'admin',
  database: 'chart',
  code: 'module',
  folder: 'box',
  upload: 'rocket',
  download: 'box',
  link: 'tag',
  lock: 'admin',
  unlock: 'check',
  gift: 'admin',
  menu: 'module',
  back: 'module',
  next: 'rocket',
  previous: 'rocket',
  premium: 'star',
  image: 'glow',
  call: 'hp',
  camera: 'hp',

  bintang: 'bintang5',
  bintang5: 'bintang5',
  seru: 'glow',
  perisai: 'check',
  centang: 'centang2',
  centang2: 'centang2',
  centangbiru: 'bluecheck',
  checkblue: 'bluecheck',
  bluecheck: 'bluecheck',
  waktu3: 'time',
  chat: 'keyboard',
  api: 'puzzle',
  api3: 'puzzle',
  hp: 'hp',
  phone: 'hp',
  tautan: 'tag',
  gembok: 'admin',
  kunci: 'admin',
  ide: 'idea',
  lampu: 'idea',
  hijau: 'green',
  merah: 'red',
  keyboard: 'keyboard',
  medal: 'medal',
  moon: 'moon',
  ghost: 'ghost',
  skull: 'skull',
  candy: 'candy',
  alien: 'alien',
  laugh: 'laugh',
  grin: 'grin',
  thumbs: 'thumbs',
  fire2: 'fire2',
  refresh2: 'refresh2',
  glow: 'glow',
  button: 'keyboard'
})

const HYDRATED_EMOJI_ALT = new Map()




function resolvePremiumEmoji(value = 'sparkle') {
  if (value && typeof value === 'object') {
    const id = String(value.id || value.emojiId || value.emoji_id || '').trim()
    if (/^\d{8,}$/.test(id)) {
      return {
        id,
        fallback: HYDRATED_EMOJI_ALT.get(id) ||
          String(value.fallback || value.text || '✨')
      }
    }
  }

  const raw = String(value || 'sparkle').trim()
  if (/^\d{8,}$/.test(raw)) {
    return {
      id: raw,
      fallback: HYDRATED_EMOJI_ALT.get(raw) || '✨'
    }
  }

  const canonical = PREMIUM_EMOJI_ALIAS[raw] || raw
  const item = PREMIUM_EMOJI[canonical] || PREMIUM_EMOJI.sparkle
  return {
    ...item,
    fallback: HYDRATED_EMOJI_ALT.get(item.id) || item.fallback
  }
}


// ── Status Premium pemilik bot ────────────────────────────────────────────
// Emoji premium di pesan bot (Rich/inline/Bot API) hanya dirender Telegram kalau
// pemilik bot memakai Telegram Premium. State ini diisi saat boot (lihat __main__.js)
// dan diperbarui kalau status berubah. null = belum diketahui (anggap aktif).
let OWNER_PREMIUM = null
export function setOwnerPremium(value) {
  OWNER_PREMIUM = value === null || value === undefined ? null : Boolean(value)
  return OWNER_PREMIUM
}
export function getOwnerPremium() { return OWNER_PREMIUM }
export function premiumEmojiEnabled() { return OWNER_PREMIUM !== false }

export function premiumEmoji(name = 'sparkle') {
  const item = resolvePremiumEmoji(name)
  // Owner bukan Premium → langsung emoji Unicode biasa (tidak ditolak/hilang diam-diam).
  if (!premiumEmojiEnabled()) return item.fallback
  return `<tg-emoji emoji-id="${item.id}">${item.fallback}</tg-emoji>`
}

export function premiumButton(text, {
  style = 'primary',
  emoji = 'module',
  callbackData,
  url,
  copyText
} = {}) {
  const item = resolvePremiumEmoji(emoji || 'module')
  const out = {
    text: String(text),
    style,
    icon_custom_emoji_id: item.id
  }
  if (callbackData) out.callback_data = String(callbackData)
  if (url) out.url = String(url)
  if (copyText !== undefined) out.copy_text = { text: String(copyText) }
  return out
}


export function premiumEmojiCatalog() {
  return Object.fromEntries(
    Object.entries(PREMIUM_EMOJI).map(([key, item]) => [
      key,
      {
        ...item,
        fallback: HYDRATED_EMOJI_ALT.get(item.id) || item.fallback
      }
    ])
  )
}

export async function hydratePremiumEmojiCatalog(token = '') {
  const botToken = String(token || '').trim()
  if (!botToken) return { ok: false, count: 0, reason: 'BOT_TOKEN_EMPTY' }

  const ids = [...new Set(
    Object.values(PREMIUM_EMOJI).map((item) => String(item.id))
  )]

  try {
    const res = await axios.post(
      `https://api.telegram.org/bot${botToken}/getCustomEmojiStickers`,
      { custom_emoji_ids: ids },
      {
        timeout: 15000,
        headers: { 'Content-Type': 'application/json' },
        validateStatus: () => true
      }
    )

    if (!res.data?.ok) {
      return {
        ok: false,
        count: 0,
        reason: String(res.data?.description || `HTTP_${res.status}`)
      }
    }

    let count = 0
    for (const sticker of res.data.result || []) {
      const id = String(sticker?.custom_emoji_id || '')
      const alt = String(sticker?.emoji || '').trim()
      if (id && alt) {
        HYDRATED_EMOJI_ALT.set(id, alt)
        count++
      }
    }

    return { ok: true, count, total: ids.length }
  } catch (error) {
    return {
      ok: false,
      count: 0,
      reason: String(error?.code || error?.message || error)
    }
  }
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}


/** Map unicode emoji → <tg-emoji> agar SEMUA teks rich (buildauto, start, menu, dll) tampil premium.
 *  Sumber: PREMIUM_EMOJI (rich-ui) + premium-emoji-map.json (ROMBAK) + override yang sudah terbukti jalan di button.
 *  Pola sama dengan icon_custom_emoji_id di tombol buildauto yang sudah berhasil.
 */
const UNICODE_PREMIUM_MAP = (() => {
  const m = new Map()
  const strip = (s) => String(s || '').replace(/\uFE0F/g, '')
  // 1) Map besar dari ROMBAK (±360 emoji) — pola sama build-kit
  try {
    const raw = __require('./premium-emoji-map.json')
    for (const [ch, id] of Object.entries(raw || {})) {
      if (ch && id) m.set(strip(ch), String(id))
    }
  } catch (_) {
    try {
      const dir = dirname(fileURLToPath(import.meta.url))
      const raw = JSON.parse(readFileSync(join(dir, 'premium-emoji-map.json'), 'utf8'))
      for (const [ch, id] of Object.entries(raw || {})) {
        if (ch && id) m.set(strip(ch), String(id))
      }
    } catch (__) { /* map file opsional */ }
  }
  // 2) PREMIUM_EMOJI dari rich-ui (override)
  for (const item of Object.values(PREMIUM_EMOJI || {})) {
    if (item?.fallback && item?.id) m.set(strip(item.fallback), String(item.id))
  }
  // 3) Override yang sudah terbukti jalan (sama dengan button icon yang sukses)
  const proven = [
    ['⭐', '5438496463044752972'], ['✨', '5461151367559141950'],
    ['🚀', '5217880283860194582'], ['✅', '5764701999429849874'],
    ['❌', '6025952769712592082'], ['🔥', '4972059574430335804'],
    ['📦', '5463172695132745432'], ['🛒', '5226656353744862682'],
    ['👤', '4972406813946282823'], ['📊', '6032808241891644148'],
    ['⌛', '5386367538735104399'], ['🎁', '5785281906459283269'],
    ['💡', '5228740817337727023'], ['🔗', '5271604874419647061'],
    ['📖', '5258328383183396223'], ['➕', '5397916757333654639'],
    ['📝', '5395444784611480792'], ['📌', '5397782960512444700'],
    ['💬', '5397771415640374599'], ['❓', '5452069934089641166'],
    ['❗', '5274099962655816924'], ['📞', '5285070644864628879'],
    ['🌐', '5447410659077661506'], ['▶', '5260450573768990626'],
    ['📷', '5895731156594200261'], ['🎵', '5463107823946717464'],
    ['☑', '5206607081334906820'], ['⚡', '5890847821728322055'],
    ['📱', '5474141032289441762'], ['🏷', '5987802868734760945'],
  ]
  for (const [ch, id] of proven) m.set(strip(ch), String(id))
  return m
})()

export function emojifyUnicodeToPremium(html = '') {
  const s = String(html || '')
  if (!s) return s
  if (!premiumEmojiEnabled()) return stripCustomEmoji(s)
  // jangan sentuh isi tag (termasuk <tg-emoji> yang sudah diisi build-kit)
  return s.split(/(<[^>]+>)/g).map((part) => {
    if (part.startsWith('<')) return part
    return part.replace(/(\p{Extended_Pictographic}(?:\uFE0F)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F)?)*)/gu, (ch) => {
      const id = UNICODE_PREMIUM_MAP.get(ch) || UNICODE_PREMIUM_MAP.get(ch.replace(/\uFE0F/g, ''))
      if (!id) return ch
      return `<tg-emoji emoji-id="${id}">${ch}</tg-emoji>`
    })
  }).join('')
}

function stripBlankWatermark(html) {
  if (process.env.WATERMARK_OFF !== '1') return html
  const blank = (inner) => !/[\p{L}\p{N}]/u.test(String(inner).replace(/<[^>]+>/g, '').replace(/\u200B/g, ''))
  return String(html)
    .replace(/<p\b[^>]*data-ubot-credits[^>]*>[\s\S]*?<\/p>/gi, '')
    .replace(/<(footer|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi, (m, _t, inner) => (blank(inner) ? '' : m))
    .replace(/<p\b[^>]*>\s*<small>([\s\S]*?)<\/small>\s*<\/p>/gi, (m, inner) => (blank(inner) ? '' : m))
}

function normalizeRichHtml(html = '') {
  return stripBlankWatermark(String(html || ''))
    // Semua <footer> (nama model, watermark modul lama) → teks kecil, seragam dengan credits
    .replace(/<footer\b[^>]*>([\s\S]*?)<\/footer>/gi, (_, inner) => smallHtml(plainFont(inner)))
    .replace(/<table\s+bordered(?![^>]*\bstriped\b)([^>]*)>/gi, '<table bordered striped$1>')
    .replace(/<table(?![^>]*\bbordered\b)([^>]*)>/gi, '<table bordered striped$1>')
    .trim()
}

function richToBasicHtml(html = '', { keepEmoji = true } = {}) {
  // MEYMELL_BUILDAUTO_V4_HTML_SAFE + fix video/audio/figure leak
  // FIX PREMIUM EMOJI: dulu <tg-emoji> SELALU dibuang jadi emoji biasa sehingga semua
  // jalur fallback Bot API (sendMessage / editMessageText / inline article) kehilangan
  // emoji premium. Bot API parse_mode=HTML mendukung <tg-emoji>, jadi dipertahankan.
  // keepEmoji=false hanya untuk pengirim non-Bot-API (sesi userbot) yang mengonversi sendiri.
  const src = keepEmoji && premiumEmojiEnabled()
    ? String(html || '')
    : String(html || '')
        .replace(/<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi, '$1')
        .replace(/<tg-emoji\b[^>]*\/?>/gi, '')
  return src
    .replace(/<input\b[^>]*>/gi, '')
    // Strip rich media tags so fallback text tidak menampilkan src mentah
    .replace(/<video\b[\s\S]*?<\/video>/gi, '')
    .replace(/<audio\b[\s\S]*?<\/audio>/gi, '')
    .replace(/<figure\b[\s\S]*?<\/figure>/gi, '')
    .replace(/<video\b[^>]*\/?>/gi, '')
    .replace(/<audio\b[^>]*\/?>/gi, '')
    .replace(/<footer[^>]*>/gi, '\n<i>')
    .replace(/<\/footer>/gi, '</i>\n')
    .replace(/<small[^>]*>/gi, '<i>')
    .replace(/<\/small>/gi, '</i>')
    .replace(/<ul[^>]*>|<ol[^>]*>|<\/ul>|<\/ol>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<mark[^>]*>/gi, '<b>')
    .replace(/<\/mark>/gi, '</b>')
    .replace(/<sup[^>]*>|<sub[^>]*>|<\/sup>|<\/sub>/gi, '')
    .replace(/<tg-thinking[^>]*>[\s\S]*?<\/tg-thinking>/gi, '')
    .replace(/<tg-slideshow\b[\s\S]*?<\/tg-slideshow>/gi, '')
    .replace(/<tg-collage\b[\s\S]*?<\/tg-collage>/gi, '')
    .replace(/<h[1-6][^>]*>/gi, '<b>')
    .replace(/<\/h[1-6]>/gi, '</b>\n')
    .replace(/<table[^>]*>/gi, '\n')
    .replace(/<\/table>/gi, '\n')
    .replace(/<tr[^>]*>/gi, '')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<th[^>]*>/gi, '<b>')
    .replace(/<\/th>/gi, '</b>: ')
    .replace(/<td[^>]*>/gi, '')
    .replace(/<\/td>/gi, '  ')
    .replace(/<details[^>]*>/gi, '\n')
    .replace(/<\/details>/gi, '\n')
    .replace(/<summary[^>]*>/gi, '<b>')
    .replace(/<\/summary>/gi, '</b>\n')
    .replace(/<blockquote[^>]*>/gi, '<blockquote>')
    .replace(/<p[^>]*>/gi, '')
    .replace(/<\/p>/gi, '\n')
    .replace(/<hr\s*\/?\s*>/gi, '\n────────────\n')
    .replace(/<img[^>]*>/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function stripCustomEmoji(html = '') {
  return String(html || '')
    .replace(/<tg-emoji[^>]*>/gi, '')
    .replace(/<\/tg-emoji>/gi, '')
}

function basicReplyMarkup(replyMarkup) {
  if (!replyMarkup?.inline_keyboard) return replyMarkup
  return {
    inline_keyboard: replyMarkup.inline_keyboard.map((row) => row.map((button) => {
      const clean = { ...button }
      delete clean.style
      delete clean.icon_custom_emoji_id
      return clean
    }))
  }
}

function splitRichBlocks(html = '') {
  const content = emojifyUnicodeToPremium(normalizeRichHtml(html))
  if (!content) return []

  const blocks = content.match(
    /<h[1-6][\s\S]*?<\/h[1-6]>|<table[\s\S]*?<\/table>|<details[\s\S]*?<\/details>|<blockquote[\s\S]*?<\/blockquote>|<p[\s\S]*?<\/p>|<hr\s*\/?\s*>/gi
  ) || [content]

  const frames = []
  let built = ''
  for (const block of blocks) {
    if (/^<table\b/i.test(block)) {
      const open = block.match(/^<table[^>]*>/i)?.[0] || '<table bordered striped>'
      const rows = block.match(/<tr[\s\S]*?<\/tr>/gi) || []
      if (!rows.length) {
        built += `\n${block}`
        frames.push(built.trim())
        continue
      }
      for (let i = 1; i <= rows.length; i++) {
        frames.push(`${built}\n${open}${rows.slice(0, i).join('')}</table>`.trim())
      }
      built += `\n${block}`
    } else {
      built += `\n${block}`
      frames.push(built.trim())
    }
  }

  if (!frames.length) return [content]
  if (frames.at(-1) !== content) frames.push(content)
  return frames
}

function sampleFrames(frames = [], maxFrames = 7) {
  if (frames.length <= maxFrames) return frames
  const picked = []
  for (let i = 0; i < maxFrames; i++) {
    const idx = Math.round((i * (frames.length - 1)) / (maxFrames - 1))
    if (frames[idx] && !picked.includes(frames[idx])) picked.push(frames[idx])
  }
  return picked
}

let draftCounter = 0
function nextDraftId() {
  draftCounter = (draftCounter + 1) % 1000000
  return Math.max(1, Math.min(2147483646, (Date.now() % 2000000000) + draftCounter))
}

function hasRichMedia(html = '') {
  return /<(?:figure|audio|video|img|tg-slideshow)\b/i.test(String(html || ''))
}

function bodyButtonsEnabled() {
  return String(process.env.RICH_BODY_BUTTONS || '1').trim() !== '0'
}

function escapeAttr(s = '') {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function markupToBodyButtonRows(markup) {
  // Semua tombol (URL / copy / callback) → body-button nempel di Rich Message
  // (pola Celine Rich V1 / Bot API 10.3). switch_inline / web_app tetap skip.
  const rows = markup?.inline_keyboard
  if (!Array.isArray(rows) || !rows.length) return null
  const keyboard = []
  for (const row of rows) {
    if (!Array.isArray(row) || !row.length) continue
    const out = []
    for (const b of row) {
      if (!b || typeof b.text !== 'string') return null
      const isUrl = typeof b.url === 'string' && b.url
      const rawCopy = b.copy_text?.text != null ? String(b.copy_text.text).trim() : ''
      const isCopy = rawCopy.length >= 1 && rawCopy.length <= 256
      const isCb = b.callback_data !== undefined && b.callback_data !== null
      if (!isUrl && !isCopy && !isCb) continue  // skip invalid button, jangan batalkan seluruh row
      const d = { text: b.text }
      if (isUrl) d.url = b.url
      else if (isCopy) d.copy = rawCopy.slice(0, 256)
      else d.data = String(b.callback_data)
      if (b.style) d.style = b.style
      if (b.icon_custom_emoji_id) d.icon = String(b.icon_custom_emoji_id)
      out.push(d)
    }
    if (out.length) keyboard.push(out)
  }
  return keyboard.length ? keyboard : null
}

// ── Reflow tombol: lebar tombol mengikuti panjang namanya, bukan selebar kartu ──
// Telegram membagi lebar baris rata ke semua tombol di baris itu. Baris dengan label panjang
// jadi terpotong ("Deobfuscat…"), baris berisi 1 tombol jadi tampak panjang. Solusi: susun ulang
// tombol per baris berdasar perkiraan lebar teks (greedy), sehingga tampil seperti chip.
const BTN_ROW_BUDGET = Number(process.env.RICH_BTN_ROW_BUDGET) || 27 // perkiraan karakter muat per baris
const BTN_MAX_PER_ROW = Number(process.env.RICH_BTN_MAX_PER_ROW) || 3
const BTN_PAD = 3 // ikon + padding tiap tombol
const NAV_LABEL = /^[\s‹›«»<>◀▶⬅➡←→\d/]+$/ // tombol navigasi ‹ 1/12 › jangan diubah

function btnWidth(b) {
  return [...String(b?.text || '')].length + BTN_PAD
}

// Keyboard help (kategori / fitur) memakai formasi melingkar yang sudah disusun control-bot.js:
// jangan di-reflow ulang; cukup rata-tengah tiap baris (lebar tombol mengikuti isi label).
const RING_DATA = /^(ui:(cat|module):|ih:\d+:[cm]:)/

function reflowBodyRows(keyboard = []) {
  if (!Array.isArray(keyboard) || !keyboard.length) return keyboard
  const isNav = (row) => row.length >= 2 && row.some((b) => NAV_LABEL.test(String(b.text || '').trim()))
  const isRing = keyboard.some((row) => row.some((b) => RING_DATA.test(String(b.data || ''))))
  if (isRing) {
    return keyboard.map((row) => {
      const copy = [...row]
      if (!isNav(row) && row.length === 1) copy.align = 'center' // tunggal: menjorok & di tengah; pasangan: penuh
      return copy
    })
  }
  const out = []
  let pool = []
  const flush = () => {
    let cur = []
    let w = 0
    for (const b of pool) {
      const bw = btnWidth(b)
      if (cur.length && (w + bw > BTN_ROW_BUDGET || cur.length >= BTN_MAX_PER_ROW)) {
        out.push(cur)
        cur = []
        w = 0
      }
      cur.push(b)
      w += bw
    }
    if (cur.length) out.push(cur)
    pool = []
  }
  for (const row of keyboard) {
    if (isNav(row)) { flush(); out.push(row); continue }
    pool.push(...row)
  }
  flush()
  return out
}

function toBodyButtonsHtml(keyboard) {
  if (!keyboard?.length) return ''
  keyboard = reflowBodyRows(keyboard)
  return keyboard.map((row) => {
    const cells = row.map((b) => {
      let attrs = b.url ? 'type="url"' : b.copy ? 'type="copy_text"' : 'type="callback_data"'
      if (b.style && ['primary', 'success', 'danger'].includes(String(b.style))) {
        attrs += ` style="${escapeAttr(b.style)}"`
      }
      if (b.url) attrs += ` url="${escapeAttr(b.url)}"`
      else if (b.copy) {
        // Official Bot API: attribute is text= (NOT copy_text=)
        const ct = String(b.copy).slice(0, 256)
        attrs += ` text="${escapeAttr(ct)}"`
      } else attrs += ` data="${escapeAttr(b.data ?? '')}"`
      if (b.icon) attrs += ` icon_custom_emoji_id="${escapeAttr(b.icon)}"`
      const label = String(b.text || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      return `<tg-button ${attrs}>${label}</tg-button>`
    }).join('')
    return `<tg-button-row${row.align === 'center' ? ' align="center"' : ''}>${cells}</tg-button-row>`
  }).join('')
}

/** html + reply_markup → { html } dengan tombol di body, atau null jika tidak bisa. */
function moveMarkupIntoBodyHtml(html, markup) {
  if (!bodyButtonsEnabled() || !markup) return null
  const kb = markupToBodyButtonRows(markup)
  if (!kb) return null
  const rowsHtml = toBodyButtonsHtml(kb)
  if (!rowsHtml) return null
  // Buang tg-button-row lama jika ada, tempel di paling bawah
  let base = String(html || '').replace(/<tg-button-row\b[^>]*>[\s\S]*?<\/tg-button-row>/gi, '')
  base = base.replace(/<p>\s*\[\[\s*BUTTONS\s*\]\]\s*<\/p>|\[\[\s*BUTTONS\s*\]\]/gi, '')
  return { html: `${base.trim()}${rowsHtml}` }
}

export class RichUI {
  constructor({
    token,
    enabled = true,
    frameMs = 155,
    minVisibleMs = 320,
    maxFrames = 7,
    strictPremium = String(process.env.ALLOW_PLAIN_EMOJI_FALLBACK || '').toLowerCase() !== 'true'
  } = {}) {
    this.token = String(token || '')
    this.enabled = Boolean(enabled)
    // Default STRICT: jangan menurunkan custom/premium emoji menjadi emoji biasa.
    // Set ALLOW_PLAIN_EMOJI_FALLBACK=true hanya jika memang ingin fallback lama.
    this._strictConfigured = Boolean(strictPremium)
    this.frameMs = Math.max(90, Number(frameMs) || 155)
    this.minVisibleMs = Math.max(180, Number(minVisibleMs) || 320)
    this.maxFrames = Math.max(3, Math.min(10, Number(maxFrames) || 7))
    this.http = axios.create({ timeout: 30000 })
  }

  // strict = jangan turunkan emoji premium jadi emoji biasa. Otomatis dimatikan bila
  // pemilik bot terdeteksi BUKAN Premium (emoji premium memang mustahil tampil, jadi
  // pesan tetap harus terkirim dengan emoji biasa, bukan gagal total).
  get strictPremium() { return this._strictConfigured && premiumEmojiEnabled() }
  set strictPremium(v) { this._strictConfigured = Boolean(v) }

  emoji(name) { return premiumEmoji(name) }
  button(text, options) { return premiumButton(text, options) }
  /** Embed reply_markup as <tg-button-row> in HTML. Returns {html} or null. */
  embedBodyButtons(html, markup) {
    return moveMarkupIntoBodyHtml(
      emojifyUnicodeToPremium(normalizeRichHtml(html)),
      markup
    )
  }
  esc(value) { return escapeHtml(value) }
  toBasicHtml(html, options = {}) { return richToBasicHtml(normalizeRichHtml(html), options) }
  basicReplyMarkup(replyMarkup) { return basicReplyMarkup(replyMarkup) }

  async call(method, payload = {}) {
    if (!this.token) throw new Error('BOT_TOKEN kosong')
    const url = `https://api.telegram.org/bot${this.token}/${method}`
    const res = await this.http.post(url, payload, {
      headers: { 'Content-Type': 'application/json' },
      validateStatus: () => true
    })
    if (!res.data?.ok) {
      const err = new Error(res.data?.description || `Telegram ${method} gagal (HTTP ${res.status})`)
      err.response = res
      throw err
    }
    return res.data.result
  }

  async sendRich(chatId, html, { replyMarkup, disableWebPagePreview = true, skipCredits = false } = {}) {
    const withCredits = skipCredits ? String(html || '') : appendCreditsHtml(String(html || ''))
    const content = emojifyUnicodeToPremium(normalizeRichHtml(withCredits))
    // Tombol menempel di body Rich Message (Bot API 10.3 <tg-button-row>),
    // pola Celine Rich: bukan keyboard terpisah di bawah chat.
    const body = moveMarkupIntoBodyHtml(content, replyMarkup)
    const useBody = body && body.html
    const finalHtml = useBody ? body.html : content
    const finalMarkup = useBody ? undefined : replyMarkup
    try {
      return await this.call('sendRichMessage', {
        chat_id: chatId,
        rich_message: { html: finalHtml },
        ...(finalMarkup ? { reply_markup: finalMarkup } : {}),
        disable_web_page_preview: disableWebPagePreview
      })
    } catch (richErr) {
      // Jika body-button ditolak server, coba lagi dengan reply_markup klasik
      if (useBody) {
        try {
          return await this.call('sendRichMessage', {
            chat_id: chatId,
            rich_message: { html: content },
            ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
            disable_web_page_preview: disableWebPagePreview
          })
        } catch (_) { /* lanjut ke fallback HTML */ }
      }
      const basic = richToBasicHtml(content)
      try {
        return await this.call('sendMessage', {
          chat_id: chatId,
          text: basic,
          parse_mode: 'HTML',
          disable_web_page_preview: disableWebPagePreview,
          ...(replyMarkup ? { reply_markup: replyMarkup } : {})
        })
      } catch (standardErr) {
        if (this.strictPremium) {
          standardErr.cause ||= richErr
          throw standardErr
        }
        return this.call('sendMessage', {
          chat_id: chatId,
          text: stripCustomEmoji(basic),
          parse_mode: 'HTML',
          disable_web_page_preview: disableWebPagePreview,
          ...(replyMarkup ? { reply_markup: basicReplyMarkup(replyMarkup) } : {})
        })
      }
    }
  }

  async editRich({
    chatId = 0,
    messageId = 0,
    inlineMessageId = '',
    html = '',
    replyMarkup,
    disableWebPagePreview = true,
    retries = 2,
    skipCredits = false,
    // bodyButtons=false → tombol TETAP sebagai inline keyboard (reply_markup),
    // tidak dipindah ke body. Dipakai progress CFD supaya tombol Stop tidak
    // hilang dan inline_message_id tetap valid selama proses berjalan.
    bodyButtons = true,
    // noDowngrade=true → jika edit rich gagal, lempar error (jangan turun jadi
    // HTML biasa). Progress CFD memakai ini agar tabel rich tidak rusak.
    noDowngrade = false,
    // inPlace=true → edit pesan yang sama walau chat grup (jangan kirim pesan baru).
    inPlace = false,
    // bodyOnly=true → HANYA coba tombol-di-body. Kalau gagal, lempar error; JANGAN
    // turun ke inline keyboard klasik (itu yang membuat tombol jadi kotak terpisah
    // dari teks Rich). Dipakai animator RGB.
    bodyOnly = false
  } = {}) {
    const withCredits = skipCredits ? String(html || '') : appendCreditsHtml(String(html || ''))
    const content = emojifyUnicodeToPremium(normalizeRichHtml(withCredits))
    // Groups: a fresh message preserves premium emoji and Rich structure.
    // editMessageText may downgrade rich_message to plain emoji after a callback.
    if (Number(chatId) < 0 && !inlineMessageId && !inPlace) {
      return this.sendRich(chatId, content, { replyMarkup, disableWebPagePreview })
    }
    // Navigasi Help (next/back/kategori): SELALU coba body-button dulu agar
    // tombol tetap nempel di teks rich, sama seperti help awal.
    // Method WAJIB: editMessageText + rich_message (bukan editMessageRichText).
    // Jika body ditolak server → fallback keyboard, media tetap di html.
    const body = bodyButtons ? moveMarkupIntoBodyHtml(content, replyMarkup) : null
    const useBody = Boolean(body && body.html)
    const target = inlineMessageId
      ? { inline_message_id: String(inlineMessageId) }
      : {
          chat_id: Number(chatId),
          message_id: Number(messageId)
        }

    const attempts = []
    if (useBody) {
      attempts.push({ html: body.html, markup: undefined, tag: 'body' })
    }
    if (!(bodyOnly && useBody)) {
      attempts.push({ html: content, markup: replyMarkup, tag: 'keyboard' })
    }

    let richError = null
    for (const att of attempts) {
      for (let attempt = 0; attempt <= Math.max(0, Number(retries) || 0); attempt++) {
        try {
          return await this.call('editMessageText', {
            ...target,
            rich_message: { html: att.html },
            ...(att.markup ? { reply_markup: att.markup } : {})
          })
        } catch (error) {
          const desc = String(error?.response?.data?.description || error?.message || error || '')
          if (/message is not modified/i.test(desc)) return null
          richError = error
          // Kena rate limit: jangan coba lagi / jangan turun ke fallback (animasi RGB dll.)
          if (noDowngrade && /too many requests|retry after|flood/i.test(desc)) throw error
          if (attempt < retries) await sleep(160 * (attempt + 1))
        }
      }
      console.log(`[editRich] attempt ${att.tag} failed:`, richError?.message || richError)
    }

    if (noDowngrade) throw richError || new Error('RICH_EDIT_FAILED')

    // Jangan pernah downgrade pesan inline yang punya custom emoji/strukturnya.
    // Jika Rich edit gagal, pertahankan pesan asli dan informasikan ke callback.
    if (inlineMessageId && this.strictPremium) {
      throw richError || new Error('PREMIUM_INLINE_EDIT_REJECTED')
    }
    const basic = richToBasicHtml(content)
    try {
      return await this.call('editMessageText', {
        ...target,
        text: basic,
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: disableWebPagePreview },
        ...(replyMarkup ? { reply_markup: replyMarkup } : {})
      })
    } catch (standardError) {
      const desc = String(
        standardError?.response?.data?.description ||
        standardError?.message ||
        standardError ||
        ''
      )
      if (/message is not modified/i.test(desc)) return null
      if (this.strictPremium) {
        standardError.cause ||= richError
        throw standardError
      }

      return this.call('editMessageText', {
        ...target,
        text: stripCustomEmoji(basic),
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: disableWebPagePreview },
        ...(replyMarkup ? { reply_markup: basicReplyMarkup(replyMarkup) } : {})
      })
    }
  }

  async sendDraft(chatId, draftId, html) {
    return this.call('sendRichMessageDraft', {
      chat_id: chatId,
      draft_id: draftId,
      rich_message: { html: emojifyUnicodeToPremium(normalizeRichHtml(html)) }
    })
  }

  async live(chatId, html, {
    chatType = 'private',
    replyMarkup,
    thinkingText = 'Menyiapkan menu...',
    minVisibleMs = this.minVisibleMs
  } = {}) {
    const content = normalizeRichHtml(html)

    // Native Rich drafts are private-chat only. Groups/channels still receive the final Rich Message.
    if (!this.enabled || String(chatType) !== 'private') {
      return this.sendRich(chatId, content, { replyMarkup })
    }

    const draftId = nextDraftId()
    const startedAt = Date.now()
    let draftOk = false

    try {
      await this.sendDraft(
        chatId,
        draftId,
        `<tg-thinking>${escapeHtml(thinkingText)}</tg-thinking>`
      )
      draftOk = true

      // V38:
      // HTML final sudah disiapkan sebelum live() dipanggil.
      // Jadi jangan tampilkan skeleton/table kosong lagi.
      // Setelah Thinking singkat, langsung reveal data asli dari frame pertama.
      const frames = sampleFrames(splitRichBlocks(content), this.maxFrames)

      if (frames.length) {
        await sleep(70)
        await this.sendDraft(
          chatId,
          draftId,
          `${frames[0]}\n<tg-thinking>Memuat detail...</tg-thinking>`
        )
      }

      for (let i = 1; i < frames.length; i++) {
        const label = i === frames.length - 1 ? 'Menyelesaikan...' : 'Memuat detail...'
        await sleep(this.frameMs)
        await this.sendDraft(
          chatId,
          draftId,
          `${frames[i]}\n<tg-thinking>${label}</tg-thinking>`
        )
      }
    } catch (err) {
      const desc = err?.message || String(err)
      console.log(`[LIVE RICH FALLBACK] chat=${chatId}: ${desc}`)
    }

    if (draftOk) {
      const left = Number(minVisibleMs || 0) - (Date.now() - startedAt)
      if (left > 0) await sleep(left)
    }

    return this.sendRich(chatId, content, { replyMarkup })
  }
}

export function createRichUI(options) {
  return new RichUI(options)
}
