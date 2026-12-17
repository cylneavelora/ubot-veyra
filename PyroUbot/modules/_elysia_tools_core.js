import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import dns from 'node:dns/promises'
import net from 'node:net'

/**
 * Elysia Tools -> UBOT Veyra (Patched & Upgraded)
 * Kategori: Elysia • Teks, Font, Encode, Hitung, Acak, Media, Web, Info
 * Rich Message + safe Telegram HTML fallback + reply-text support + local engines.
 */
export const meta = { hidden: true, title: 'Elysia Tools Core', description: 'Internal tools core' }

export const ELYSIA_TOOLS_LIST = [
  'acak-pilihan', 'acakangka', 'acaknama', 'acakpassword', 'acakpin', 'acaktim', 'acakurutan', 'addspaces', 'afterread', 'aidetect',
  'aiositehd', 'akunlama', 'altcase', 'anagramcheck', 'arrowpoints', 'asciiart', 'asciisum', 'bagikelompok', 'balikkata', 'balikteks',
  'bandingkan-hp', 'barcode', 'base64', 'base64decode', 'base64encode', 'bersih-spasi', 'binarydecode', 'binaryencode', 'biner2text', 'boldtext',
  'bulletpoints', 'bypass', 'caesarcipher', 'calc', 'camelcase', 'capitalizewords', 'capitalratio', 'carbon', 'cariloker', 'cek-leap-year',
  'cekbio', 'cekbiofile', 'cekgenap', 'cekhosting', 'cekid', 'cekkabisat', 'cekmail', 'cekmeta', 'cekoperator', 'cekpalindrom',
  'cekpixel', 'cekplat', 'cekresispx', 'cekvideo', 'cekwa', 'cekxl', 'charfreq', 'checkban', 'checkpoints', 'cjstoesm',
  'claptext', 'clonesite', 'coinflip2', 'comalightcreativemotion', 'countchars', 'countconsonant', 'countdown', 'countemoji', 'countlines', 'countunique',
  'countvowel', 'cuaca', 'd7eppeli-exploration', 'dashtospace', 'dedupe', 'delingat', 'delpp', 'dice20', 'doubleword', 'driveinfo',
  'emojitoanimasi', 'emojitoimage', 'enc', 'encfile', 'english', 'esmtocjs', 'extractemails', 'extractnums', 'extracturls', 'faktaunik',
  'fancyunderline', 'fetch', 'findreplace', 'fontbold', 'fontbolditalic', 'fontbubble', 'fontdouble', 'fontfraktur', 'fontitalic', 'fontmono',
  'fontsans', 'fontscript', 'fontwide', 'formatteks', 'fotolive', 'gethtml', 'getlinkbio', 'getlinktree', 'getlynkid', 'getnumber',
  'getpaste', 'getpp', 'getsw', 'getweb', 'harilibur', 'hashmd5', 'hd', 'hexdecode', 'hexencode', 'hitung-faktorial',
  'hitung-fibonacci', 'hitung-gaji', 'hitungair', 'hitungangka', 'hitungbmi', 'hitungchar', 'hitunghuruf-konsonan', 'hitunghuruf-vokal', 'hitungjadian', 'hitungkalori',
  'hitungkata', 'hitungwrmlbb', 'icon', 'imagejpg', 'imagetoasci', 'img2pdf', 'indo', 'ingatkan', 'ipwho', 'isbot',
  'italictext', 'jarak', 'kalkulatormbg', 'ke-bawah', 'ke-kapital', 'kebabcase', 'kodebahasa', 'kodepos', 'kodewilayah', 'kompres',
  'konversiberat', 'konversidata', 'konversikecepatan', 'konversipanjang', 'konversisuhu', 'konversiwaktu', 'koversi-celcius', 'koversi-kg', 'koversi-meter', 'kurs',
  'leetdecode', 'leetspeak', 'listingat', 'longestword', 'lookup', 'lowercase', 'lowercasetext', 'masktext', 'mergepdf', 'mirrorword',
  'mocktext', 'monotext', 'morsedecode', 'morseencode', 'mytoken', 'netflix', 'nikparser', 'numberlines', 'ocr', 'onlyletter',
  'onlynumber', 'palette', 'palindromecheck', 'parsetime', 'pastebin', 'patungan', 'pdf2img', 'pdftojpg', 'pesanmail', 'phisingataubukan',
  'piglatin', 'presetam', 'ptv', 'qrcode', 'qrcustom', 'qrisgen', 'qrpro', 'quoteformat', 'qwa', 'radarmbg',
  'randnum', 'react', 'reactwa', 'readmore', 'readqr', 'recordweb', 'remini', 'removeconsonant', 'removeduplicate', 'removeemoji',
  'removeemojifull', 'removehtml', 'removenumbers', 'removepunct', 'removespaces', 'removevowel', 'repeattext', 'reversetext', 'richaudio', 'rvo',
  'samsat', 'scraper', 'scraper2', 'seedvr', 'sekolah', 'sensor', 'sentencecase', 'setname', 'setpp', 'shazam',
  'shortestword', 'shufflechars', 'shufflelines', 'shufflewords', 'smallcaps', 'snakecase', 'sniffslop', 'sniffwa', 'songfinder', 'sortlines',
  'spacemonster', 'spacetext', 'spacetodash', 'spacetounderscore', 'speedtest', 'splitpdf', 'squish', 'sreact', 'ssweb', 'stabilize',
  'storyedit', 'strikethrough', 'stripmeta', 'strrepeat', 'styleteks', 'svo', 'swch', 'tekslebay', 'tempmail', 'tempmailv1',
  'tempmailv2', 'terbilang', 'tes', 'text2biner', 'timestamp2date', 'title-case', 'titlecase', 'toblur', 'tohd', 'toimg',
  'tovideo', 'trackip', 'trackipv2', 'translate', 'trim', 'trimlines', 'trimtext', 'tth', 'tv1', 'txt2qr',
  'uhdvid', 'unblur', 'underscoretospace', 'uppercase', 'uppercasefirst', 'uppercasetext', 'urldecode', 'urlencode', 'vaporwave', 'vcc',
  'videotranscribe', 'vlink', 'wainspector', 'waktudunia', 'waping', 'watermark', 'webtoapk', 'whatmusic', 'winkimgv2', 'wordfreq',
  'wordreverse', 'wordwrap', 'worldclock', 'xavrels', 'xtools', 'ytclip', 'zalgo', 'zipfile'
]

const TOTAL = ELYSIA_TOOLS_LIST.length

// ===== Text & Reply helpers =====
const esc = (s) => String(s ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')

const unesc = (s) => String(s ?? '')
  .replaceAll('&lt;', '<')
  .replaceAll('&gt;', '>')
  .replaceAll('&quot;', '"')
  .replaceAll('&#39;', "'")
  .replaceAll('&amp;', '&')

const limit = (s, n = 2800) => String(s ?? '').slice(0, n)

const rawInlineArg = (c) => String(c?.rawArgs ?? (Array.isArray(c?.args) ? c.args.join(' ') : '') ?? '').trim()

async function getReplyMsg(ctx) {
  try {
    if (typeof ctx?.client?.getReplyTo === 'function' && ctx?.msg) {
      return await ctx.client.getReplyTo(ctx.msg)
    }
  } catch {}
  return null
}

function textFromMsg(m) {
  if (!m) return ''
  return String(m.text ?? m.caption ?? '').trim()
}

async function resolveInput(ctx, maxLen = 3500) {
  const inline = rawInlineArg(ctx)
  if (inline) return limit(inline, maxLen)
  const replied = await getReplyMsg(ctx)
  return limit(textFromMsg(replied), maxLen)
}

function isImageMsg(m) {
  if (!m?.media) return false
  const t = String(m.media.type || '').toLowerCase()
  const mime = String(m.media.mimeType || m.media.mime_type || m.media.fileMime || '').toLowerCase()
  return t === 'photo' || t === 'sticker' || mime.startsWith('image/')
}

async function getTargetMediaMsg(ctx, imageOnly = false) {
  const replied = await getReplyMsg(ctx)
  if (replied?.media && (!imageOnly || isImageMsg(replied))) return replied
  if (ctx?.msg?.media && (!imageOnly || isImageMsg(ctx.msg))) return ctx.msg
  return null
}

async function downloadMediaBuffer(ctx, targetMsg, maxBytes = 20 * 1024 * 1024) {
  const raw = await ctx.client.downloadAsBuffer(targetMsg.media)
  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw || [])
  if (!buf.length) throw new Error('Media kosong atau gagal diunduh.')
  if (buf.length > maxBytes) {
    throw new Error(`Ukuran file terlalu besar (maks ${(maxBytes / 1024 / 1024).toFixed(1)} MB).`)
  }
  return buf
}

// ===== Safe HTML & Plain-text fallback =====
function richToTelegramHtml(html = '') {
  let out = String(html ?? '')
    .replace(/<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi, '$1')
    .replace(/<tg-emoji\b[^>]*\/?>/gi, '')
    .replace(/<tg-thinking\b[^>]*>[\s\S]*?<\/tg-thinking>/gi, '')
    .replace(/<video\b[\s\S]*?<\/video>/gi, '')
    .replace(/<audio\b[\s\S]*?<\/audio>/gi, '')
    .replace(/<figure\b[\s\S]*?<\/figure>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<h[1-6][^>]*>/gi, '<b>')
    .replace(/<\/h[1-6]>/gi, '</b>\n')
    .replace(/<footer[^>]*>/gi, '\n<i>')
    .replace(/<\/footer>/gi, '</i>')
    .replace(/<small[^>]*>/gi, '<i>')
    .replace(/<\/small>/gi, '</i>')
    .replace(/<mark[^>]*>/gi, '<b>')
    .replace(/<\/mark>/gi, '</b>')
    .replace(/<ul[^>]*>|<ol[^>]*>|<\/ul>|<\/ol>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/?(?:table|thead|tbody|tfoot)[^>]*>/gi, '\n')
    .replace(/<tr[^>]*>/gi, '')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<th[^>]*>/gi, '<b>')
    .replace(/<\/th>/gi, '</b>: ')
    .replace(/<td[^>]*>/gi, '')
    .replace(/<\/td>/gi, '  ')
    .replace(/<p[^>]*>/gi, '')
    .replace(/<\/p>/gi, '\n')
    .replace(/<div[^>]*>/gi, '')
    .replace(/<\/div>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n────────────\n')
    .replace(/<details[^>]*>/gi, '\n')
    .replace(/<\/details>/gi, '\n')
    .replace(/<summary[^>]*>/gi, '<b>')
    .replace(/<\/summary>/gi, '</b>\n')
    .replace(/<blockquote[^>]*>/gi, '<blockquote>')
  out = out.replace(/<(?!\/?(?:b|i|u|s|code|pre|blockquote|tg-spoiler)\b|a\s+href=["']https?:\/\/[^"']+["']\s*>|\/a\s*>)[^>]+>/gi, '')
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

function htmlToPlainText(html = '') {
  return unesc(richToTelegramHtml(html).replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim())
}

async function sendHtml(ctx, html, opts = {}) {
  const rawHtml = String(html ?? '')
  const title = opts.title || (ctx.command || 'Elysia Tools')
  const withHeader = /<h[1-6][\s>]/i.test(rawHtml)
    ? rawHtml
    : `<h2>${ctx.rich?.emoji?.('tools') || '🛠️'} ${esc(title)}</h2>${rawHtml}`

  if (typeof ctx?.rich?.reply === 'function') {
    try {
      return await ctx.rich.reply(withHeader.slice(0, 4000), {
        title,
        description: opts.description || title
      })
    } catch {}
  }

  const safeHtml = richToTelegramHtml(withHeader).slice(0, 3900)
  try {
    return await ctx.client.sendText(ctx.msg.chat.id, safeHtml, {
      replyTo: ctx.msg.id,
      parseMode: 'html'
    })
  } catch {
    return ctx.client.sendText(ctx.msg.chat.id, htmlToPlainText(withHeader).slice(0, 3900), { replyTo: ctx.msg.id })
  }
}

async function send(ctx, text, opts = {}) {
  const body = limit(text, 3200)
  if (body.includes('<') && body.includes('>') && /<\/?(?:h[1-6]|table|blockquote|pre|code|p|b|i)\b/i.test(body)) {
    return sendHtml(ctx, body, opts)
  }
  const title = opts.title || (ctx.command || 'Elysia Tools')
  const html = `<h2>${ctx.rich?.emoji?.('tools') || '🛠️'} ${esc(title)}</h2><blockquote>${esc(body).replace(/\n/g, '<br>')}</blockquote>`
  return sendHtml(ctx, html, { title, description: opts.description || title })
}

const copyBlock = (label, value) => `<p><b>${esc(label)}</b></p><pre>${esc(limit(String(value), 2600))}</pre>`
const wordsOf = (s) => String(s ?? '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []

async function sendPhotoBuffer(ctx, buf, fileName, captionHtml) {
  const { InputMedia } = await import('@mtcute/node')
  const plainCap = htmlToPlainText(captionHtml).slice(0, 950)
  return ctx.client.sendMedia(
    ctx.msg.chat.id,
    InputMedia.photo(buf, { fileName }),
    { caption: plainCap, replyTo: ctx.msg.id }
  )
}

async function sendDocBuffer(ctx, buf, fileName, fileMime, captionText) {
  const { InputMedia } = await import('@mtcute/node')
  return ctx.client.sendMedia(
    ctx.msg.chat.id,
    InputMedia.document(buf, { fileName, fileMime }),
    { caption: String(captionText || '').slice(0, 950), replyTo: ctx.msg.id }
  )
}

// ===== Safe Font Maps (code-point safe: avoids UTF-16 surrogate pair bug) =====
function buildRangeMap(lowerStart, upperStart, digitStart = 0) {
  const map = {}
  for (let i = 0; i < 26; i++) {
    map[String.fromCharCode(97 + i)] = String.fromCodePoint(lowerStart + i)
    map[String.fromCharCode(65 + i)] = String.fromCodePoint(upperStart + i)
  }
  if (digitStart) {
    for (let i = 0; i < 10; i++) map[String.fromCharCode(48 + i)] = String.fromCodePoint(digitStart + i)
  }
  return map
}

function buildFontMap(lowerStr, upperStr = '', numStr = '') {
  const map = {}
  const lowArr = [...lowerStr]
  const upArr = [...upperStr]
  const numArr = [...numStr]
  if (lowArr.length === 26) for (let i = 0; i < 26; i++) map[String.fromCharCode(97 + i)] = lowArr[i]
  if (upArr.length === 26) for (let i = 0; i < 26; i++) map[String.fromCharCode(65 + i)] = upArr[i]
  if (numArr.length === 10) for (let i = 0; i < 10; i++) map[String.fromCharCode(48 + i)] = numArr[i]
  return map
}

const MAP_BOLD = buildRangeMap(0x1D5EE, 0x1D5D4, 0x1D7EC)
const MAP_ITALIC = buildRangeMap(0x1D622, 0x1D608)
const MAP_BOLDITALIC = buildRangeMap(0x1D656, 0x1D63C)
const MAP_MONO = buildRangeMap(0x1D68A, 0x1D670, 0x1D7F6)
const MAP_SANS = buildRangeMap(0x1D5BA, 0x1D5A0, 0x1D7E2)
const MAP_DOUBLE = buildFontMap(
  '𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫',
  '𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ',
  '𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡'
)
const MAP_FRAKTUR = buildFontMap(
  '𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷',
  '𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ'
)
const MAP_BUBBLE = buildFontMap(
  'ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ',
  'ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ',
  '⓪①②③④⑤⑥⑦⑧⑨'
)
const MAP_SCRIPT = buildFontMap(
  '𝒶𝒷𝒸𝒹𝑒𝒻𝑔𝒽𝒾𝒿𝓀𝓁𝓂𝓃𝑜𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏',
  '𝒜𝐵𝒞𝒟𝐸𝐹𝒢𝐻𝐼𝒥𝒦𝐿𝑀𝒩𝒪𝒫𝒬𝑅𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵'
)
const MAP_SMALLCAPS = buildFontMap('ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ')

const mapFont = (s, map) => [...String(s ?? '')].map((c) => map[c] || c).join('')
const mapSmallCaps = (s) => [...String(s ?? '').toLowerCase()].map((c) => MAP_SMALLCAPS[c] || c).join('')
const toWide = (s) => [...String(s ?? '')].map((c) => {
  const code = c.charCodeAt(0)
  if (c === ' ') return '　'
  return (code >= 33 && code <= 126) ? String.fromCharCode(code + 0xFEE0) : c
}).join('')

// ===== Morse =====
const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..',
  J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '/': '-..-.', ';': '-.-.-.', '!': '-.-.--',
  '@': '.--.-.', ' ': '/'
}
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))

// ===== Terbilang (negative, 0, sampai kuadriliun) =====
const TERBILANG_SAT = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']
function terbilangPos(n) {
  n = Math.floor(Math.abs(n))
  if (n < 12) return TERBILANG_SAT[n]
  if (n < 20) return terbilangPos(n - 10) + ' belas'
  if (n < 100) return terbilangPos(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + terbilangPos(n % 10) : '')
  if (n < 200) return 'seratus' + (n % 100 ? ' ' + terbilangPos(n % 100) : '')
  if (n < 1000) return terbilangPos(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + terbilangPos(n % 100) : '')
  if (n < 2000) return 'seribu' + (n % 1000 ? ' ' + terbilangPos(n % 1000) : '')
  if (n < 1e6) return terbilangPos(Math.floor(n / 1000)) + ' ribu' + (n % 1000 ? ' ' + terbilangPos(n % 1000) : '')
  if (n < 1e9) return terbilangPos(Math.floor(n / 1e6)) + ' juta' + (n % 1e6 ? ' ' + terbilangPos(n % 1e6) : '')
  if (n < 1e12) return terbilangPos(Math.floor(n / 1e9)) + ' miliar' + (n % 1e9 ? ' ' + terbilangPos(n % 1e9) : '')
  if (n < 1e15) return terbilangPos(Math.floor(n / 1e12)) + ' triliun' + (n % 1e12 ? ' ' + terbilangPos(n % 1e12) : '')
  if (n < 1e18) return terbilangPos(Math.floor(n / 1e15)) + ' kuadriliun' + (n % 1e15 ? ' ' + terbilangPos(n % 1e15) : '')
  return String(n)
}
function terbilang(n) {
  const num = Number(n)
  if (!Number.isFinite(num)) return ''
  const intVal = Math.trunc(num)
  if (intVal === 0) return 'nol'
  const words = terbilangPos(Math.abs(intVal)).replace(/\s+/g, ' ').trim()
  return intVal < 0 ? 'minus ' + words : words
}

// ===== Safe Recursive-Descent Arithmetic Parser (NO eval / NO Function) =====
function evalMathSafe(expr) {
  const src = String(expr ?? '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\*\*/g, '^')
    .replace(/,/g, '.')
    .replace(/\bpi\b|π/gi, `(${Math.PI})`)
    .replace(/(?<![a-zA-Z0-9.])e(?![a-zA-Z0-9])/g, `(${Math.E})`)
    .trim()
  if (!src) throw new Error('Ekspresi kosong.')
  if (src.length > 200) throw new Error('Ekspresi terlalu panjang (maks 200 karakter).')
  if (/[^0-9+\-*/%^().\s]/.test(src)) {
    throw new Error('Karakter tidak valid. Gunakan angka, + - * / % ^ dan ().')
  }

  const tokens = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (/\s/.test(ch)) { i++; continue }
    if (/[0-9.]/.test(ch)) {
      let numStr = ''
      let dots = 0
      while (i < src.length && /[0-9.]/.test(src[i])) {
        if (src[i] === '.') dots++
        if (dots > 1) throw new Error('Format angka desimal tidak valid.')
        numStr += src[i++]
      }
      if (numStr === '.') throw new Error('Angka tidak valid.')
      tokens.push({ t: 'num', v: Number(numStr) })
      continue
    }
    if ('+-*/%^()'.includes(ch)) { tokens.push({ t: 'op', v: ch }); i++; continue }
    throw new Error(`Token tidak dikenal: ${ch}`)
  }

  let pos = 0
  let depth = 0
  const peek = () => tokens[pos]
  const consume = () => tokens[pos++]

  function parseExpr() {
    let val = parseTerm()
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = consume().v
      const right = parseTerm()
      val = op === '+' ? val + right : val - right
    }
    return val
  }
  function parseTerm() {
    let val = parsePower()
    while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/' || peek().v === '%')) {
      const op = consume().v
      const right = parsePower()
      if ((op === '/' || op === '%') && right === 0) throw new Error('Pembagian dengan nol.')
      val = op === '*' ? val * right : (op === '/' ? val / right : val % right)
    }
    return val
  }
  function parsePower() {
    const base = parseUnary()
    if (peek()?.t === 'op' && peek().v === '^') {
      consume()
      const exp = parsePower()
      if (Math.abs(exp) > 1000) throw new Error('Pangkat terlalu besar.')
      return base ** exp
    }
    return base
  }
  function parseUnary() {
    if (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = consume().v
      const val = parseUnary()
      return op === '-' ? -val : val
    }
    return parsePrimary()
  }
  function parsePrimary() {
    const tok = peek()
    if (!tok) throw new Error('Ekspresi belum lengkap.')
    if (tok.t === 'num') { consume(); return tok.v }
    if (tok.t === 'op' && tok.v === '(') {
      if (++depth > 40) throw new Error('Kurung terlalu dalam.')
      consume()
      const val = parseExpr()
      if (peek()?.t !== 'op' || peek().v !== ')') throw new Error('Kurung tutup ")" hilang.')
      consume()
      depth--
      return val
    }
    throw new Error('Format ekspresi tidak valid.')
  }

  const result = parseExpr()
  if (pos !== tokens.length) throw new Error('Ekspresi tidak valid (operator kurang atau berlebih).')
  if (!Number.isFinite(result)) throw new Error('Hasil di luar batas angka.')
  return result
}

function shuffleArr(arr) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const formatRp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID')

function removeEmojiStr(s, full = false) {
  let out = String(s ?? '').replace(/\p{Extended_Pictographic}/gu, '')
  if (full) {
    out = out
      .replace(/[\u200d\ufe0e\ufe0f\u20e3]/g, '')
      .replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '')
      .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '')
      .replace(/[\u{E0020}-\u{E007F}]/gu, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim()
  }
  return out
}

// ===== Pure Text / Font / Encode Transforms =====
const PURE = {
  uppercase: (s) => s.toUpperCase(),
  uppercasetext: (s) => s.toUpperCase(),
  'ke-kapital': (s) => s.toUpperCase(),
  lowercase: (s) => s.toLowerCase(),
  lowercasetext: (s) => s.toLowerCase(),
  titlecase: (s) => s.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase()),
  'title-case': (s) => s.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase()),
  capitalizewords: (s) => s.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase()),
  uppercasefirst: (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : '',
  sentencecase: (s) => s.toLowerCase().replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, (c) => c.toUpperCase()),
  camelcase: (s) => s.trim().split(/[^a-zA-Z0-9]+/).filter(Boolean).map((w, i) => i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()).join(''),
  snakecase: (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
  kebabcase: (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  balikteks: (s) => [...s].reverse().join(''),
  reversetext: (s) => [...s].reverse().join(''),
  balikkata: (s) => s.split(/\s+/).reverse().join(' '),
  wordreverse: (s) => s.split(/\s+/).map((w) => [...w].reverse().join('')).join(' '),
  claptext: (s) => s.trim().split(/\s+/).join(' 👏 '),
  mocktext: (s) => [...s].map((c, i) => i % 2 ? c.toUpperCase() : c.toLowerCase()).join(''),
  spacetext: (s) => [...s].join(' '),
  addspaces: (s) => [...s].join(' '),
  spacemonster: (s) => [...s].join('   '),
  spacetodash: (s) => s.trim().replace(/\s+/g, '-'),
  spacetounderscore: (s) => s.trim().replace(/\s+/g, '_'),
  'ke-bawah': (s) => s.trim().split(/\s+/).join('\n'),
  squish: (s) => s.replace(/\s+/g, ' ').trim(),
  trim: (s) => s.trim(),
  trimtext: (s) => s.trim(),
  trimlines: (s) => s.split(/\r?\n/).map((l) => l.trim()).join('\n'),
  bersihspasi: (s) => s.replace(/\s+/g, ' ').trim(),
  'bersih-spasi': (s) => s.replace(/\s+/g, ' ').trim(),
  dedupe: (s) => [...new Set(s.split(/\r?\n/))].join('\n'),
  removeduplicate: (s) => [...new Set(s.split(/\r?\n/))].join('\n'),
  sortlines: (s) => s.split(/\r?\n/).sort((a, b) => a.localeCompare(b, 'id')).join('\n'),
  numberlines: (s) => s.split(/\r?\n/).map((l, i) => `${i + 1}. ${l}`).join('\n'),
  reverselines: (s) => s.split(/\r?\n/).reverse().join('\n'),
  shufflechars: (s) => shuffleArr([...s]).join(''),
  shufflelines: (s) => shuffleArr(s.split(/\r?\n/)).join('\n'),
  shufflewords: (s) => shuffleArr(s.trim().split(/\s+/).filter(Boolean)).join(' '),
  dashtospace: (s) => s.replace(/-/g, ' '),
  underscoretospace: (s) => s.replace(/_/g, ' '),
  onlyletter: (s) => s.replace(/[^\p{L}\s]/gu, ''),
  onlynumber: (s) => s.replace(/[^0-9]/g, ''),
  removevowel: (s) => s.replace(/[aeiouAEIOU]/g, ''),
  removeconsonant: (s) => s.replace(/[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/g, ''),
  removenumbers: (s) => s.replace(/[0-9]+/g, ''),
  removepunct: (s) => s.replace(/[^\p{L}\p{N}\s]/gu, ''),
  removespaces: (s) => s.replace(/\s+/g, ''),
  removehtml: (s) => s.replace(/<[^>]*>/g, ''),
  removeemoji: (s) => removeEmojiStr(s, false),
  removeemojifull: (s) => removeEmojiStr(s, true),
  extractnums: (s) => (s.match(/-?\d+(?:\.\d+)?/g) || []).join('\n') || '(tidak ada angka)',
  extractemails: (s) => (s.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g) || []).join('\n') || '(tidak ada email)',
  extracturls: (s) => (s.match(/https?:\/\/[^\s<>"']+/gi) || []).join('\n') || '(tidak ada url)',
  countchars: (s) => `${[...s].length} karakter (${s.replace(/\s/g, '').length} tanpa spasi)`,
  countlines: (s) => String(s.split(/\r?\n/).length),
  countunique: (s) => {
    const ws = wordsOf(s).map((w) => w.toLowerCase())
    return `${new Set(ws).size} kata unik (dari ${ws.length} kata)`
  },
  capitalratio: (s) => {
    const letters = s.match(/\p{L}/gu) || []
    if (!letters.length) return 'Tidak ada huruf.'
    const upper = letters.filter((c) => c === c.toUpperCase() && c !== c.toLowerCase()).length
    return `Kapital: ${upper}/${letters.length} (${((upper / letters.length) * 100).toFixed(1)}%)`
  },
  countvowel: (s) => String((s.match(/[aeiouAEIOU]/g) || []).length),
  countconsonant: (s) => String((s.match(/[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/g) || []).length),
  countemoji: (s) => String((s.match(/\p{Extended_Pictographic}/gu) || []).length),
  hitungkata: (s) => String(s.trim().split(/\s+/).filter(Boolean).length),
  hitungchar: (s) => String([...s].length),
  'hitunghuruf-vokal': (s) => String((s.match(/[aeiouAEIOU]/g) || []).length),
  'hitunghuruf-konsonan': (s) => String((s.match(/[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/g) || []).length),
  wordfreq: (s) => {
    const m = new Map()
    for (const w of wordsOf(s).map((x) => x.toLowerCase())) m.set(w, (m.get(w) || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([w, n]) => `${w}: ${n}`).join('\n') || '(kosong)'
  },
  charfreq: (s) => {
    const m = new Map()
    for (const c of [...s.replace(/\s/g, '')]) m.set(c, (m.get(c) || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([c, n]) => `${c}: ${n}`).join('\n') || '(kosong)'
  },
  longestword: (s) => wordsOf(s).sort((a, b) => b.length - a.length)[0] || '-',
  shortestword: (s) => wordsOf(s).sort((a, b) => a.length - b.length)[0] || '-',
  boldtext: (s) => mapFont(s, MAP_BOLD),
  fontbold: (s) => mapFont(s, MAP_BOLD),
  italictext: (s) => mapFont(s, MAP_ITALIC),
  fontitalic: (s) => mapFont(s, MAP_ITALIC),
  fontbolditalic: (s) => mapFont(s, MAP_BOLDITALIC),
  monotext: (s) => mapFont(s, MAP_MONO),
  fontmono: (s) => mapFont(s, MAP_MONO),
  fontsans: (s) => mapFont(s, MAP_SANS),
  fontdouble: (s) => mapFont(s, MAP_DOUBLE),
  fontfraktur: (s) => mapFont(s, MAP_FRAKTUR),
  fontbubble: (s) => mapFont(s, MAP_BUBBLE),
  fontscript: (s) => mapFont(s, MAP_SCRIPT),
  smallcaps: (s) => mapSmallCaps(s),
  fontwide: (s) => toWide(s),
  vaporwave: (s) => toWide(s.toUpperCase()),
  altcase: (s) => [...s].map((c, i) => i % 2 ? c.toUpperCase() : c.toLowerCase()).join(''),
  leetspeak: (s) => s.replace(/[aA]/g, '4').replace(/[eE]/g, '3').replace(/[iI]/g, '1').replace(/[oO]/g, '0').replace(/[sS]/g, '5').replace(/[tT]/g, '7'),
  leetdecode: (s) => s.replace(/4/g, 'a').replace(/3/g, 'e').replace(/1/g, 'i').replace(/0/g, 'o').replace(/5/g, 's').replace(/7/g, 't'),
  tekslebay: (s) => s.replace(/([aiueoAIUEO])/g, '$1$1$1').replace(/s\b/gi, 'sz').replace(/k\b/gi, 'kh'),
  piglatin: (s) => s.replace(/\b([a-zA-Z]+)\b/g, (w) => {
    if (/^[aeiouAEIOU]/.test(w)) return w + 'yay'
    const m = w.match(/^([^aeiouAEIOU]+)(.*)$/)
    return m ? `${m[2]}${m[1].toLowerCase()}ay` : w
  }),
  styleteks: (s) => [
    `Bold       : ${mapFont(s, MAP_BOLD)}`,
    `Italic     : ${mapFont(s, MAP_ITALIC)}`,
    `BoldItalic : ${mapFont(s, MAP_BOLDITALIC)}`,
    `Mono       : ${mapFont(s, MAP_MONO)}`,
    `Sans       : ${mapFont(s, MAP_SANS)}`,
    `Script     : ${mapFont(s, MAP_SCRIPT)}`,
    `Double     : ${mapFont(s, MAP_DOUBLE)}`,
    `Fraktur    : ${mapFont(s, MAP_FRAKTUR)}`,
    `Bubble     : ${mapFont(s, MAP_BUBBLE)}`,
    `SmallCaps  : ${mapSmallCaps(s)}`,
    `Wide       : ${toWide(s)}`
  ].join('\n'),
  formatteks: (s) => s.replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim(),
  zalgo: (s) => {
    const marks = ['\u030d','\u030e','\u0304','\u0305','\u033f','\u0311','\u0306','\u0310','\u0352','\u0357','\u0351','\u0307','\u0308','\u030a','\u0342','\u0343','\u0344','\u034a','\u034b','\u034c','\u0303','\u0302','\u030c','\u0350','\u0300','\u0301','\u030b','\u030f','\u0312','\u0313','\u0314','\u033d','\u0309','\u0363','\u0364','\u0365','\u0366','\u0367','\u0368','\u0369','\u036a','\u036b','\u036c','\u036d','\u036e','\u036f']
    return [...s].map((c) => c + (c.trim() ? marks[randomInt(marks.length)] + marks[randomInt(marks.length)] : '')).join('')
  },
  strikethrough: (s) => [...s].map((c) => c === '\n' ? c : c + '\u0336').join(''),
  fancyunderline: (s) => [...s].map((c) => c === '\n' ? c : c + '\u0332').join(''),
  doubleword: (s) => s.split(/\s+/).map((w) => w + ' ' + w).join(' '),
  mirrorword: (s) => s.split(/\s+/).map((w) => w + [...w].reverse().join('')).join(' '),
  bulletpoints: (s) => s.split(/\r?\n/).filter(Boolean).map((l) => '• ' + l.replace(/^[-*•]\s*/, '')).join('\n'),
  arrowpoints: (s) => s.split(/\r?\n/).filter(Boolean).map((l) => '➜ ' + l.replace(/^[-*•➜]\s*/, '')).join('\n'),
  checkpoints: (s) => s.split(/\r?\n/).filter(Boolean).map((l) => '✅ ' + l.replace(/^[-*•✅]\s*/, '')).join('\n'),
  urlencode: (s) => encodeURIComponent(s),
  urldecode: (s) => { try { return decodeURIComponent(s) } catch { return 'URL decode gagal (format tidak valid).' } },
  hexencode: (s) => Buffer.from(s, 'utf8').toString('hex'),
  hexdecode: (s) => {
    const clean = s.replace(/\s+/g, '')
    if (!clean || clean.length % 2 !== 0 || /[^0-9a-fA-F]/.test(clean)) return 'Hex tidak valid.'
    return Buffer.from(clean, 'hex').toString('utf8')
  },
  binaryencode: (s) => [...Buffer.from(s, 'utf8')].map((x) => x.toString(2).padStart(8, '0')).join(' '),
  binarydecode: (s) => {
    const parts = s.trim().split(/\s+/).filter(Boolean)
    if (!parts.length || parts.some((b) => !/^[01]{1,8}$/.test(b))) return 'Binary tidak valid (pisahkan byte 8-bit dengan spasi).'
    return Buffer.from(parts.map((b) => parseInt(b, 2))).toString('utf8')
  },
  text2biner: (s) => [...Buffer.from(s, 'utf8')].map((x) => x.toString(2).padStart(8, '0')).join(' '),
  biner2text: (s) => PURE.binarydecode(s),
  base64encode: (s) => Buffer.from(s, 'utf8').toString('base64'),
  base64decode: (s) => {
    const clean = s.replace(/\s+/g, '')
    if (!clean || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return 'Base64 tidak valid.'
    return Buffer.from(clean, 'base64').toString('utf8')
  },
  hashmd5: (s) => createHash('md5').update(s).digest('hex'),
  md5hash: (s) => createHash('md5').update(s).digest('hex'),
  hashsha256: (s) => createHash('sha256').update(s).digest('hex'),
  morseencode: (s) => [...s.toUpperCase()].map((c) => MORSE[c] || c).join(' '),
  morsedecode: (s) => s.trim().split(/\s+/).map((c) => MORSE_REV[c] || c).join(''),
  cekpalindrom: (s) => {
    const t = s.toLowerCase().replace(/[^a-z0-9]/g, '')
    return t && t === [...t].reverse().join('') ? '✅ Palindrom' : '❌ Bukan palindrom'
  },
  palindromecheck: (s) => PURE.cekpalindrom(s),
  anagramcheck: (s) => {
    const parts = s.split(/[|\s]+/).filter(Boolean)
    if (parts.length < 2) return 'Format: kata1 kata2'
    const norm = (x) => [...x.toLowerCase().replace(/[^a-z0-9]/g, '')].sort().join('')
    return norm(parts[0]) === norm(parts[1]) ? '✅ Anagram' : '❌ Bukan anagram'
  },
  cekgenap: (s) => {
    const n = Number(s.replace(/,/g, '.'))
    if (!Number.isFinite(n) || !Number.isInteger(n)) return 'Masukkan bilangan bulat.'
    return n % 2 === 0 ? `✅ ${n} adalah bilangan genap` : `✅ ${n} adalah bilangan ganjil`
  },
  'cek-leap-year': (s) => {
    const y = parseInt(s, 10)
    if (!Number.isFinite(y) || y < 1) return 'Masukkan tahun, contoh: 2024'
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
    return leap ? `✅ ${y} adalah tahun kabisat` : `❌ ${y} bukan tahun kabisat`
  },
  cekkabisat: (s) => PURE['cek-leap-year'](s),
  asciisum: (s) => String([...s].reduce((a, c) => a + c.codePointAt(0), 0)),
  randomcase: (s) => [...s].map((c) => randomInt(2) ? c.toUpperCase() : c.toLowerCase()).join(''),
  rot13: (s) => s.replace(/[a-zA-Z]/g, (c) => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode((c.charCodeAt(0) - base + 13) % 26 + base)
  })
}

// ===== Datasets (38 Indonesian Provinces, Vehicle Plates, Sample Names, Fun Facts) =====
const PROVINSI_ID = {
  '11': 'Aceh', '12': 'Sumatera Utara', '13': 'Sumatera Barat', '14': 'Riau',
  '15': 'Jambi', '16': 'Sumatera Selatan', '17': 'Bengkulu', '18': 'Lampung',
  '19': 'Kepulauan Bangka Belitung', '21': 'Kepulauan Riau',
  '31': 'DKI Jakarta', '32': 'Jawa Barat', '33': 'Jawa Tengah', '34': 'DI Yogyakarta',
  '35': 'Jawa Timur', '36': 'Banten',
  '51': 'Bali', '52': 'Nusa Tenggara Barat', '53': 'Nusa Tenggara Timur',
  '61': 'Kalimantan Barat', '62': 'Kalimantan Tengah', '63': 'Kalimantan Selatan',
  '64': 'Kalimantan Timur', '65': 'Kalimantan Utara',
  '71': 'Sulawesi Utara', '72': 'Sulawesi Tengah', '73': 'Sulawesi Selatan',
  '74': 'Sulawesi Tenggara', '75': 'Gorontalo', '76': 'Sulawesi Barat',
  '81': 'Maluku', '82': 'Maluku Utara',
  '91': 'Papua', '92': 'Papua Barat', '93': 'Papua Selatan',
  '94': 'Papua Tengah', '95': 'Papua Pegunungan', '96': 'Papua Barat Daya'
}

const PLAT_ID = {
  A: 'Banten (Serang, Cilegon, Pandeglang, Lebak)',
  AA: 'Jawa Tengah (Magelang, Purworejo, Kebumen, Temanggung, Wonosobo)',
  AB: 'DI Yogyakarta',
  AD: 'Jawa Tengah (Surakarta/Solo, Boyolali, Sukoharjo, Karanganyar, Wonogiri, Sragen, Klaten)',
  AE: 'Jawa Timur (Madiun, Ngawi, Magetan, Ponorogo, Pacitan)',
  AG: 'Jawa Timur (Kediri, Blitar, Tulungagung, Nganjuk, Trenggalek)',
  B: 'DKI Jakarta, Depok, Bekasi, Tangerang',
  BA: 'Sumatera Barat',
  BB: 'Sumatera Utara bagian Barat (Tapanuli, Sibolga, Nias)',
  BD: 'Bengkulu', BE: 'Lampung', BG: 'Sumatera Selatan', BH: 'Jambi',
  BK: 'Sumatera Utara bagian Timur (Medan, Deli Serdang, Langkat, dll)',
  BL: 'Aceh', BM: 'Riau', BN: 'Kepulauan Bangka Belitung', BP: 'Kepulauan Riau',
  D: 'Jawa Barat (Bandung, Cimahi, Bandung Barat)',
  DA: 'Kalimantan Selatan',
  DB: 'Sulawesi Utara daratan (Manado, Bitung, Tomohon, Minahasa)',
  DC: 'Sulawesi Barat',
  DD: 'Sulawesi Selatan (Makassar, Gowa, Takalar, Maros, dll)',
  DE: 'Maluku', DG: 'Maluku Utara', DH: 'NTT (Kupang, Timor)', DK: 'Bali',
  DL: 'Sulawesi Utara kepulauan (Sangihe, Talaud, Sitaro)',
  DM: 'Gorontalo', DN: 'Sulawesi Tengah',
  DP: 'Sulawesi Selatan bagian Utara (Parepare, Pinrang, Tana Toraja, dll)',
  DR: 'NTB (Lombok / Mataram)', DT: 'Sulawesi Tenggara',
  DW: 'Sulawesi Selatan (Bone, Soppeng, Wajo, Sinjai)',
  E: 'Jawa Barat (Cirebon, Indramayu, Majalengka, Kuningan)',
  EA: 'NTB (Sumbawa, Bima, Dompu)', EB: 'NTT (Flores, Lembata, Alor)', ED: 'NTT (Sumba)',
  F: 'Jawa Barat (Bogor, Sukabumi, Cianjur)',
  G: 'Jawa Tengah (Pekalongan, Tegal, Brebes, Pemalang, Batang)',
  H: 'Jawa Tengah (Semarang, Salatiga, Kendal, Demak)',
  K: 'Jawa Tengah (Pati, Kudus, Jepara, Rembang, Blora, Grobogan)',
  KB: 'Kalimantan Barat', KH: 'Kalimantan Tengah', KT: 'Kalimantan Timur', KU: 'Kalimantan Utara',
  L: 'Jawa Timur (Surabaya)',
  M: 'Jawa Timur (Madura: Bangkalan, Sampang, Pamekasan, Sumenep)',
  N: 'Jawa Timur (Malang, Batu, Pasuruan, Probolinggo, Lumajang)',
  P: 'Jawa Timur (Besuki: Jember, Banyuwangi, Bondowoso, Situbondo)',
  PA: 'Papua', PB: 'Papua Barat',
  R: 'Jawa Tengah (Banyumas, Cilacap, Purbalingga, Banjarnegara)',
  S: 'Jawa Timur (Bojonegoro, Tuban, Lamongan, Mojokerto, Jombang)',
  T: 'Jawa Barat (Purwakarta, Karawang, Subang)',
  W: 'Jawa Timur (Sidoarjo, Gresik)',
  Z: 'Jawa Barat (Garut, Tasikmalaya, Ciamis, Banjar, Sumedang, Pangandaran)'
}

const SAMPLE_FIRST_NAMES = [
  'Adi', 'Aisyah', 'Aldi', 'Alif', 'Amalia', 'Andi', 'Angga', 'Anisa', 'Arif', 'Aulia',
  'Bagas', 'Bayu', 'Bima', 'Budi', 'Citra', 'Daffa', 'Danu', 'Della', 'Dewi', 'Dimas',
  'Dina', 'Eka', 'Fajar', 'Farah', 'Fikri', 'Galih', 'Gita', 'Hafiz', 'Hana', 'Ilham',
  'Indah', 'Iqbal', 'Intan', 'Joko', 'Karina', 'Kevin', 'Laila', 'Lutfi', 'Maya', 'Nabila',
  'Nadia', 'Naufal', 'Putri', 'Rafi', 'Raka', 'Rani', 'Reza', 'Rina', 'Rizky', 'Salma',
  'Sari', 'Satria', 'Siti', 'Tari', 'Tegar', 'Tiara', 'Wulan', 'Yoga', 'Yusuf', 'Zahra'
]
const SAMPLE_LAST_NAMES = [
  'Pratama', 'Saputra', 'Saputri', 'Santoso', 'Wijaya', 'Kusuma', 'Hidayat', 'Nugroho',
  'Permata', 'Putra', 'Putri', 'Ramadhan', 'Setiawan', 'Suryadi', 'Utami', 'Wibowo',
  'Fauzi', 'Maulana', 'Kurniawan', 'Rahmawati', 'Purnama', 'Lestari', 'Susanto', 'Hakim'
]

const FAKTA_UNIK = [
  'Otak manusia dewasa mengonsumsi sekitar 20% energi tubuh meski beratnya hanya sekitar 2% dari total berat badan.',
  'Gurita memiliki tiga jantung dan darah berwarna biru karena menggunakan hemosianin berbasis tembaga.',
  'Madu murni yang disimpan rapat di wadah kering nyaris tidak pernah basi karena kadar airnya sangat rendah dan sifatnya asam.',
  'Pisang secara botani termasuk buah beri, sedangkan stroberi justru bukan.',
  'Hari di planet Venus lebih panjang daripada tahunnya: Venus membutuhkan sekitar 243 hari Bumi untuk sekali berotasi.',
  'Indonesia memiliki lebih dari 17.000 pulau dan ratusan bahasa daerah aktif.',
  'Sidik jari koala sangat mirip dengan sidik jari manusia hingga bisa mengecoh analisis di bawah mikroskop biasa.',
  'Hiu sudah ada di lautan Bumi lebih lama daripada pohon.',
  'Awan kumulus berukuran sedang bisa memiliki berat ratusan ton karena kandungan tetesan airnya.',
  'Cahaya Matahari membutuhkan waktu sekitar 8 menit 20 detik untuk sampai ke Bumi.',
  'Jantung paus biru sangat besar sehingga manusia bisa merangkak di dalam pembuluh aorta utamanya.',
  'Huruf "J" adalah huruf terakhir yang ditambahkan ke alfabet Latin modern.',
  'Suara guntur adalah hasil pemanasan udara super cepat oleh petir yang memicu gelombang kejut.',
  'Gajah dewasa termasuk mamalia darat yang tidak dapat melompat dengan keempat kakinya lepas dari tanah sekaligus.',
  'Air panas dalam kondisi tertentu bisa membeku lebih cepat daripada air dingin — fenomena ini dikenal sebagai efek Mpemba.',
  'Bintang laut tidak memiliki otak dan tidak memiliki darah; mereka mengandalkan sistem vaskular air.',
  'Tinggi Menara Eiffel bisa bertambah hingga sekitar 15 cm saat musim panas akibat pemuaian besi.',
  'Burung kolibri adalah satu-satunya burung yang dapat terbang mundur dengan stabil.',
  'Secara astronomis, Pluto memiliki luas permukaan lebih kecil daripada negara Rusia.',
  'Telinga dan hidung manusia tampak membesar seiring bertambahnya usia terutama karena perubahan tulang rawan dan gravitasi.'
]

// ===== In-memory Reminders (per-owner) =====
const REM_KEY = Symbol.for('veyra.elysia.reminders.v1')
const reminderStore = globalThis[REM_KEY] || new Map()
globalThis[REM_KEY] = reminderStore

const ownerKey = (ctx) => String(ctx?.self?.id || ctx?.msg?.sender?.id || 'global')

function parseDurationMs(token) {
  const m = String(token || '').trim().match(/^(\d+(?:\.\d+)?)(ms|s|d|dtk|detik|m|mnt|menit|h|j|jam)$/i)
  if (!m) return 0
  const n = Number(m[1])
  const u = m[2].toLowerCase()
  if (u === 'ms') return n
  if (['s', 'd', 'dtk', 'detik'].includes(u)) return n * 1000
  if (['m', 'mnt', 'menit'].includes(u)) return n * 60_000
  if (['h', 'j', 'jam'].includes(u)) return n * 3_600_000
  return 0
}

// ===== Pure-JS Code-128B Barcode SVG -> PNG via sharp =====
const CODE128_PATTERNS = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112'
]

function code128BSvg(text) {
  const s = String(text ?? '')
  for (const ch of s) {
    const code = ch.charCodeAt(0)
    if (code < 32 || code > 126) throw new Error('Barcode Code-128B hanya mendukung karakter ASCII cetak (32–126).')
  }
  const codes = [104]
  let checksum = 104
  for (let i = 0; i < s.length; i++) {
    const val = s.charCodeAt(i) - 32
    codes.push(val)
    checksum += val * (i + 1)
  }
  codes.push(checksum % 103)
  codes.push(106)

  const modW = 3
  const quiet = 10 * modW
  const barH = 120
  let x = quiet
  const rects = []
  for (const c of codes) {
    const pat = CODE128_PATTERNS[c]
    for (let j = 0; j < pat.length; j++) {
      const w = Number(pat[j]) * modW
      if (j % 2 === 0) rects.push(`<rect x="${x}" y="20" width="${w}" height="${barH}" fill="#000"/>`)
      x += w
    }
  }
  const totalW = x + quiet
  const totalH = barH + 62
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
<rect width="100%" height="100%" fill="#fff"/>
${rects.join('')}
<text x="${totalW / 2}" y="${barH + 46}" text-anchor="middle" font-family="monospace" font-size="20" fill="#111">${esc(s.slice(0, 60))}</text>
</svg>`
}

// ===== 5x5 Bitmap ASCII Font =====
const ASCII_5 = {
  A: [' ### ','#   #','#####','#   #','#   #'], B: ['#### ','#   #','#### ','#   #','#### '],
  C: [' ####','#    ','#    ','#    ',' ####'], D: ['#### ','#   #','#   #','#   #','#### '],
  E: ['#####','#    ','#### ','#    ','#####'], F: ['#####','#    ','#### ','#    ','#    '],
  G: [' ####','#    ','#  ##','#   #',' ####'], H: ['#   #','#   #','#####','#   #','#   #'],
  I: ['#####','  #  ','  #  ','  #  ','#####'], J: ['  ###','   # ','   # ','#  # ',' ##  '],
  K: ['#   #','#  # ','###  ','#  # ','#   #'], L: ['#    ','#    ','#    ','#    ','#####'],
  M: ['#   #','## ##','# # #','#   #','#   #'], N: ['#   #','##  #','# # #','#  ##','#   #'],
  O: [' ### ','#   #','#   #','#   #',' ### '], P: ['#### ','#   #','#### ','#    ','#    '],
  Q: [' ### ','#   #','# # #','#  # ',' ## #'], R: ['#### ','#   #','#### ','#  # ','#   #'],
  S: [' ####','#    ',' ### ','    #','#### '], T: ['#####','  #  ','  #  ','  #  ','  #  '],
  U: ['#   #','#   #','#   #','#   #',' ### '], V: ['#   #','#   #','#   #',' # # ','  #  '],
  W: ['#   #','#   #','# # #','## ##','#   #'], X: ['#   #',' # # ','  #  ',' # # ','#   #'],
  Y: ['#   #',' # # ','  #  ','  #  ','  #  '], Z: ['#####','   # ','  #  ',' #   ','#####'],
  '0': [' ### ','#  ##','# # #','##  #',' ### '], '1': ['  #  ',' ##  ','  #  ','  #  ',' ### '],
  '2': [' ### ','#   #','  ## ',' #   ','#####'], '3': ['#### ','    #',' ### ','    #','#### '],
  '4': ['#  # ','#  # ','#####','   # ','   # '], '5': ['#####','#    ','#### ','    #','#### '],
  '6': [' ### ','#    ','#### ','#   #',' ### '], '7': ['#####','   # ','  #  ',' #   ',' #   '],
  '8': [' ### ','#   #',' ### ','#   #',' ### '], '9': [' ### ','#   #',' ####','    #',' ### '],
  ' ': ['  ','  ','  ','  ','  '], '!': [' # ',' # ',' # ','   ',' # '],
  '?': ['###','  #',' ##','   ',' # '], '-': ['   ','   ','###','   ','   '],
  '.': ['   ','   ','   ','   ',' # '], '_': ['   ','   ','   ','   ','###']
}

function renderAsciiBanner(str) {
  const clean = String(str ?? '').toUpperCase().slice(0, 12)
  const rows = ['', '', '', '', '']
  for (const ch of clean) {
    const g = ASCII_5[ch] || ASCII_5[' ']
    for (let r = 0; r < 5; r++) rows[r] += g[r].replace(/#/g, '█') + ' '
  }
  return rows.join('\n')
}

// ===== Pure-JS CRC32 + STORE ZIP Builder (zero dependencies) =====
const CRC_TABLE = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
  CRC_TABLE[i] = c >>> 0
}
function crc32Buf(buf) {
  let crc = 0xFFFFFFFF
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8)
  return (crc ^ 0xFFFFFFFF) >>> 0
}
function createSingleFileZip(filename, dataBuf) {
  const nameBuf = Buffer.from(String(filename || 'file.bin').replace(/[\\/]/g, '_'), 'utf8')
  const crc = crc32Buf(dataBuf)
  const size = dataBuf.length

  const lfh = Buffer.alloc(30)
  lfh.writeUInt32LE(0x04034b50, 0)
  lfh.writeUInt16LE(20, 4)
  lfh.writeUInt16LE(0x0800, 6)
  lfh.writeUInt16LE(0, 8)
  lfh.writeUInt16LE(0, 10)
  lfh.writeUInt16LE(0x5421, 12)
  lfh.writeUInt32LE(crc, 14)
  lfh.writeUInt32LE(size, 18)
  lfh.writeUInt32LE(size, 22)
  lfh.writeUInt16LE(nameBuf.length, 26)
  lfh.writeUInt16LE(0, 28)

  const cdh = Buffer.alloc(46)
  cdh.writeUInt32LE(0x02014b50, 0)
  cdh.writeUInt16LE(20, 4)
  cdh.writeUInt16LE(20, 6)
  cdh.writeUInt16LE(0x0800, 8)
  cdh.writeUInt16LE(0, 10)
  cdh.writeUInt16LE(0, 12)
  cdh.writeUInt16LE(0x5421, 14)
  cdh.writeUInt32LE(crc, 16)
  cdh.writeUInt32LE(size, 20)
  cdh.writeUInt32LE(size, 24)
  cdh.writeUInt16LE(nameBuf.length, 28)
  cdh.writeUInt16LE(0, 30)
  cdh.writeUInt16LE(0, 32)
  cdh.writeUInt16LE(0, 34)
  cdh.writeUInt16LE(0, 36)
  cdh.writeUInt32LE(0, 38)
  cdh.writeUInt32LE(0, 42)

  const cdSize = cdh.length + nameBuf.length
  const cdOffset = lfh.length + nameBuf.length + size

  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(1, 8)
  eocd.writeUInt16LE(1, 10)
  eocd.writeUInt32LE(cdSize, 12)
  eocd.writeUInt32LE(cdOffset, 16)
  eocd.writeUInt16LE(0, 20)

  return Buffer.concat([lfh, nameBuf, dataBuf, cdh, nameBuf, eocd])
}

// ===== Pure-JS Single JPEG -> PDF 1.4 Wrapper (zero dependencies) =====
function jpegToPdfBuffer(jpegBuf, widthPx, heightPx) {
  const maxDim = 595.28
  const aspect = widthPx / Math.max(1, heightPx)
  const wPt = aspect >= 1 ? maxDim : Math.round(maxDim * aspect * 100) / 100
  const hPt = aspect >= 1 ? Math.round((maxDim / aspect) * 100) / 100 : maxDim

  const parts = []
  const offsets = [0]
  let len = 0
  const push = (chunk) => {
    const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'latin1')
    parts.push(b)
    len += b.length
  }
  const beginObj = (id) => { offsets[id] = len; push(`${id} 0 obj\n`) }

  push('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n')
  beginObj(1); push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  beginObj(2); push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')
  beginObj(3); push(`<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 ${wPt} ${hPt}] /Contents 5 0 R >>\nendobj\n`)
  beginObj(4)
  push(`<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBuf.length} >>\nstream\n`)
  push(jpegBuf)
  push('\nendstream\nendobj\n')

  const content = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`
  beginObj(5)
  push(`<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}endstream\nendobj\n`)

  const xrefPos = len
  push('xref\n0 6\n0000000000 65535 f \n')
  for (let i = 1; i <= 5; i++) push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n')
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`)
  return Buffer.concat(parts)
}

// ===== Safe Public URL Guard (anti-SSRF for gethtml/cekmeta) =====
function isPrivateV4(ip) {
  const [a, b] = ip.split('.').map(Number)
  return a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || a >= 224
}
async function assertPublicHttpUrl(rawUrl) {
  const s = /^https?:\/\//i.test(rawUrl) ? rawUrl : 'https://' + rawUrl
  const u = new URL(s)
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Hanya protokol http/https yang diizinkan.')
  const host = u.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.local')) throw new Error('Host lokal tidak diizinkan.')
  const ips = await dns.lookup(host, { all: true })
  if (!ips.length) throw new Error('DNS gagal diselesaikan.')
  for (const rec of ips) {
    if (net.isIPv4(rec.address) && isPrivateV4(rec.address)) throw new Error('IP privat tidak diizinkan.')
    if (net.isIPv6(rec.address)) {
      const v = rec.address.toLowerCase()
      if (v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) {
        throw new Error('IP privat tidak diizinkan.')
      }
    }
  }
  return u
}

// ===== Explicit Status Categorization =====
const WA_ONLY = new Set([
  'cekwa', 'cekbio', 'cekbiofile', 'getsw', 'getnumber', 'reactwa',
  'rvo', 'svo', 'swch', 'sreact', 'sniffwa', 'sniffslop',
  'wainspector', 'waping', 'checkban', 'akunlama', 'ptv', 'tth', 'tv1',
  'richaudio', 'afterread'
])

const RESTRICTED = new Set(['bypass', 'vcc', 'netflix', 'clonesite'])

const NEEDS_ENGINE = {
  ocr: 'Butuh Tesseract OCR / API OCR eksternal (belum terpasang).',
  shazam: 'Butuh layanan audio fingerprint (ACRCloud/AudD API key).',
  songfinder: 'Butuh layanan audio fingerprint / API musik eksternal.',
  whatmusic: 'Butuh layanan audio fingerprint (ACRCloud/AudD API key).',
  videotranscribe: 'Butuh Whisper / API Speech-to-Text eksternal.',
  ytclip: 'Butuh yt-dlp + FFmpeg clip pipeline yang belum dikonfigurasi.',
  mergepdf: 'Butuh library pdf-lib / qpdf (belum ada di package.json).',
  splitpdf: 'Butuh library pdf-lib / qpdf (belum ada di package.json).',
  pdf2img: 'Butuh poppler (pdftoppm) di sistem server.',
  pdftojpg: 'Butuh poppler (pdftoppm) di sistem server.',
  stabilize: 'Butuh filter FFmpeg vidstab (libvidstab).',
  storyedit: 'Butuh pipeline editor video & aset template WA.',
  uhdvid: 'Butuh model AI upscale video (tidak tersedia lokal).',
  seedvr: 'Butuh API AI SeedVR eksternal.',
  winkimgv2: 'Butuh API AI Wink eksternal.',
  webtoapk: 'Butuh Android SDK / build server Gradle.',
  recordweb: 'Butuh headless browser (Playwright/Puppeteer).',
  samsat: 'Butuh endpoint resmi/API pajak daerah (tidak tersedia publik tanpa key).',
  cekresispx: 'Butuh API cek resi eksternal (terkena captcha/token).',
  cekxl: 'Butuh API operator eksternal.',
  cariloker: 'Butuh API/scraper situs lowongan kerja.',
  'bandingkan-hp': 'Butuh database/API spesifikasi ponsel.',
  sekolah: 'Butuh endpoint data Dapodik/Kemdikbud.',
  driveinfo: 'Butuh API Google Drive / OAuth token.',
  pastebin: 'Butuh API key Pastebin untuk membuat paste baru (baca gunakan .getpaste).',
  scraper: 'Butuh target/engine scraper dinamis (gunakan .fetch atau .gethtml).',
  scraper2: 'Butuh target/engine scraper dinamis (gunakan .fetch atau .gethtml).',
  getweb: 'Gunakan .fetch <url> atau .gethtml <url> untuk mengambil halaman publik.',
  getlinkbio: 'Butuh scraper khusus platform bio link (coba .gethtml <url>).',
  getlinktree: 'Butuh scraper khusus Linktree (coba .gethtml <url>).',
  getlynkid: 'Butuh scraper khusus Lynk.id (coba .gethtml <url>).',
  vlink: 'Gunakan .cekmeta <url> atau .phisingataubukan <url> untuk inspeksi URL.',
  aidetect: 'Butuh API detektor teks AI eksternal.',
  aiositehd: 'Butuh API upscale eksternal (coba .hd untuk foto).',
  emojitoanimasi: 'Butuh paket Lottie/Telegram Animated Emoji eksternal.',
  presetam: 'Endpoint preset Alight Motion dari bot WA tidak dibundel.',
  xavrels: 'Fitur internal bot WA asal yang tidak memiliki endpoint publik.',
  xtools: 'Fitur internal bot WA asal yang tidak memiliki endpoint publik.',
  'd7eppeli-exploration': 'Fitur internal bot WA asal yang tidak memiliki endpoint publik.',
  comalightcreativemotion: 'Fitur internal bot WA asal yang tidak memiliki endpoint publik.',
  react: 'Untuk reaksi pesan Telegram gunakan fitur bawaan Telegram.',
  setname: 'Ubah nama profil langsung lewat pengaturan Telegram untuk keamanan sesi.',
  setpp: 'Ubah foto profil lewat pengaturan Telegram atau modul .clone.',
  delpp: 'Hapus foto profil langsung lewat pengaturan Telegram untuk keamanan sesi.'
}

// ===== Safe Delegation Map to Existing Veyra Modules =====
async function delegateModule(ctx, modulePath, fnName, overrideArgs) {
  const mod = await import(modulePath)
  const fn = mod[fnName]
  if (typeof fn !== 'function') throw new Error(`Handler ${fnName} tidak ditemukan di ${modulePath}`)
  const nextCtx = overrideArgs !== undefined
    ? { ...ctx, rawArgs: overrideArgs, args: String(overrideArgs).trim() ? String(overrideArgs).trim().split(/\s+/) : [] }
    : ctx
  return await fn(nextCtx)
}

const DELEGATES = {
  qrcode: (ctx) => delegateModule(ctx, './qrcode.js', 'execute'),
  readqr: (ctx) => delegateModule(ctx, './readqr.js', 'execute'),
  trackip: (ctx) => delegateModule(ctx, './trackip.js', 'execute'),
  trackipv2: (ctx) => delegateModule(ctx, './trackip.js', 'execute'),
  ipwho: (ctx) => delegateModule(ctx, './ipwho.js', 'run'),
  cekhosting: (ctx) => delegateModule(ctx, './cekhosting.js', 'execute'),
  fetch: (ctx) => delegateModule(ctx, './fetch.js', 'execute'),
  cekoperator: (ctx) => delegateModule(ctx, './cekoperator.js', 'execute'),
  kodewilayah: (ctx) => delegateModule(ctx, './kodewilayah.js', 'execute'),
  harilibur: (ctx) => delegateModule(ctx, './harilibur.js', 'execute'),
  tempmail: (ctx) => delegateModule(ctx, './tempmail.js', 'executeTempmail'),
  tempmailv1: (ctx) => delegateModule(ctx, './tempmail.js', 'executeTempmail'),
  tempmailv2: (ctx) => delegateModule(ctx, './_meymell_mail.js', 'createMail'),
  cekmail: (ctx) => delegateModule(ctx, './_meymell_mail.js', 'checkMail'),
  pesanmail: (ctx) => delegateModule(ctx, './_meymell_mail.js', 'readMail'),
  getpp: (ctx) => delegateModule(ctx, './getpp.js', 'execute'),
  ssweb: (ctx) => delegateModule(ctx, './ssweb.js', 'run'),
  hd: (ctx) => delegateModule(ctx, './hd.js', 'run'),
  tohd: (ctx) => delegateModule(ctx, './hd.js', 'run'),
  remini: (ctx) => delegateModule(ctx, './hd.js', 'run'),
  unblur: (ctx) => delegateModule(ctx, './hd.js', 'run'),
  fotolive: (ctx) => delegateModule(ctx, './fotolive.js', 'execute'),
  tovideo: (ctx) => delegateModule(ctx, './tovideo.js', 'run'),
  getpaste: (ctx) => delegateModule(ctx, './getpaste.js', 'run'),
  lookup: (ctx) => delegateModule(ctx, './lookup.js', 'run'),
  cjstoesm: (ctx) => delegateModule(ctx, './cjstoesm.js', 'run'),
  esmtocjs: (ctx) => delegateModule(ctx, './esmtocjs.js', 'run'),
  translate: (ctx) => delegateModule(ctx, './translate.js', 'run'),
  english: async (ctx) => {
    const t = await resolveInput(ctx, 800)
    if (!t) return sendHtml(ctx, `<h2>🌐 English</h2>${copyBlock('Contoh', (ctx.prefix || '.') + 'english Selamat pagi')}`, { title: 'english' })
    return delegateModule(ctx, './translate.js', 'run', 'en ' + t)
  },
  indo: async (ctx) => {
    const t = await resolveInput(ctx, 800)
    if (!t) return sendHtml(ctx, `<h2>🌐 Indonesia</h2>${copyBlock('Contoh', (ctx.prefix || '.') + 'indo Good morning')}`, { title: 'indo' })
    return delegateModule(ctx, './translate.js', 'run', 'id ' + t)
  },
  cekid: (ctx) => delegateModule(ctx, './cekid.js', 'run'),
  kodebahasa: (ctx) => delegateModule(ctx, './kodebahasa.js', 'run'),
  readmore: (ctx) => delegateModule(ctx, './readmore.js', 'execute'),
  jarak: (ctx) => delegateModule(ctx, './jarakjalan.js', 'run'),
  speedtest: async (ctx) => {
    const mod = await import('./_furina_extra_tools.js')
    return mod.extraTools(ctx, 'speedtest')
  },
  qwa: async (ctx) => {
    const mod = await import('./_furina_v2_misc.js')
    return mod.miscellaneous(ctx, 'qwa')
  }
}

// ===== Main Entry Point =====
export async function elysiaTool(ctx, action) {
  const cmd = String(action || ctx?.command || '').toLowerCase().replace(/^\./, '')
  const prefix = ctx?.prefix || '.'
  const startedAt = Date.now()

  try {
    // ===== MENU =====
    if (['elytools', 'elysiatools', 'etools', 'toolselysia'].includes(cmd)) {
      const filter = rawInlineArg(ctx).toLowerCase()
      const groups = {
        teks: ['uppercase', 'lowercase', 'titlecase', 'sentencecase', 'camelcase', 'snakecase', 'kebabcase', 'balikteks', 'balikkata', 'wordreverse', 'wordwrap', 'readmore', 'removeemoji', 'removehtml', 'removepunct', 'dedupe', 'sortlines', 'reverselines', 'numberlines', 'squish', 'findreplace', 'masktext', 'sensor', 'wordfreq', 'charfreq', 'countunique', 'capitalratio', 'spacetodash', 'spacetounderscore', 'ke-bawah', 'ke-kapital', 'formatteks', 'shortestword', 'longestword'],
        font: ['fontbold', 'fontitalic', 'fontbolditalic', 'fontmono', 'fontsans', 'fontdouble', 'fontfraktur', 'fontbubble', 'fontscript', 'smallcaps', 'fontwide', 'vaporwave', 'styleteks', 'altcase', 'randomcase', 'mocktext', 'zalgo', 'strikethrough', 'fancyunderline', 'piglatin', 'tekslebay', 'doubleword', 'mirrorword', 'claptext', 'spacemonster'],
        encode: ['base64', 'base64encode', 'base64decode', 'hexencode', 'hexdecode', 'binaryencode', 'binarydecode', 'urlencode', 'urldecode', 'morseencode', 'morsedecode', 'caesarcipher', 'rot13', 'hashmd5', 'hashsha256', 'leetspeak', 'leetdecode', 'mytoken', 'enc', 'encfile'],
        hitung: ['calc', 'hitungangka', 'hitungbmi', 'hitungkalori', 'hitung-gaji', 'hitungair', 'hitungjadian', 'hitungwrmlbb', 'hitung-faktorial', 'hitung-fibonacci', 'patungan', 'terbilang', 'countdown', 'timestamp2date', 'konversisuhu', 'konversiberat', 'konversipanjang', 'konversidata', 'konversikecepatan', 'konversiwaktu', 'cekgenap', 'cekkabisat', 'cekpalindrom', 'anagramcheck', 'kurs', 'kalkulatormbg', 'radarmbg'],
        acak: ['acakangka', 'randnum', 'acaknama', 'acakpassword', 'acakpin', 'acak-pilihan', 'acaktim', 'acakurutan', 'bagikelompok', 'coinflip2', 'dice20', 'shufflechars', 'shufflelines', 'shufflewords'],
        media: ['qrcode', 'qrcustom', 'qrpro', 'txt2qr', 'qrisgen', 'readqr', 'barcode', 'cekpixel', 'palette', 'imagetoasci', 'stripmeta', 'toblur', 'imagejpg', 'toimg', 'watermark', 'kompres', 'img2pdf', 'zipfile', 'asciiart', 'carbon', 'icon', 'emojitoimage', 'cekvideo', 'hd', 'ssweb', 'fotolive', 'tovideo', 'getpp'],
        web: ['trackip', 'ipwho', 'cekhosting', 'fetch', 'gethtml', 'cekmeta', 'phisingataubukan', 'tempmail', 'cekmail', 'pesanmail', 'getpaste', 'lookup', 'speedtest', 'cjstoesm', 'esmtocjs', 'isbot'],
        info: ['cuaca', 'waktudunia', 'harilibur', 'kodepos', 'kodewilayah', 'kodebahasa', 'cekoperator', 'nikparser', 'cekplat', 'translate', 'english', 'indo', 'faktaunik', 'quoteformat', 'ingatkan', 'listingat', 'delingat', 'cekid', 'jarak', 'tes']
      }

      if (filter && groups[filter]) {
        const list = groups[filter].map((n) => `<code>${esc(prefix + n)}</code>`).join(' · ')
        return sendHtml(ctx, `
<h2>🛠️ ELYSIA • ${esc(filter.toUpperCase())}</h2>
<p>Daftar command aktif kategori <b>${esc(filter)}</b> (${groups[filter].length} command):</p>
<blockquote>${list}</blockquote>
<p>💡 Semua command teks/font/encode mendukung <b>reply pesan</b>.</p>`, { title: `Elysia • ${filter}` })
      }

      const activeTotal = TOTAL - WA_ONLY.size - Object.keys(NEEDS_ENGINE).length - RESTRICTED.size
      const needsCount = Object.keys(NEEDS_ENGINE).length
      return sendHtml(ctx, `
<h2>🛠️ ELYSIA TOOLS</h2>
<table bordered striped>
<tr><th>📦 Terdaftar</th><td><b>${TOTAL}</b> nama command</td></tr>
<tr><th>✅ Aktif (Lokal + Delegasi)</th><td><b>${activeTotal}</b> tools siap pakai</td></tr>
<tr><th>📱 Khusus WhatsApp</th><td><b>${WA_ONLY.size}</b> tidak tersedia di Telegram</td></tr>
<tr><th>🔌 Butuh Engine/API</th><td><b>${needsCount}</b> belum terpasang</td></tr>
<tr><th>🔒 Dibatasi</th><td><b>${RESTRICTED.size}</b> dinonaktifkan</td></tr>
</table>
<p><b>📂 Filter Kategori</b></p>
<blockquote>
<code>${esc(prefix)}elytools teks</code> · <code>${esc(prefix)}elytools font</code><br>
<code>${esc(prefix)}elytools encode</code> · <code>${esc(prefix)}elytools hitung</code><br>
<code>${esc(prefix)}elytools acak</code> · <code>${esc(prefix)}elytools media</code><br>
<code>${esc(prefix)}elytools web</code> · <code>${esc(prefix)}elytools info</code>
</blockquote>
<p><b>⚡ Contoh Cepat</b></p>
<blockquote>
• <code>${esc(prefix)}calc (25+75)*2^2</code><br>
• <code>${esc(prefix)}styleteks Veyra</code><br>
• <code>${esc(prefix)}barcode VEYRA-2026</code><br>
• <code>${esc(prefix)}nikparser 3578010101000001</code><br>
• <code>${esc(prefix)}patungan 150000 3 10%</code>
</blockquote>
<p>💡 Alias pendek aktif tanpa menimpa modul bawaan Veyra. Versi <code>${esc(prefix)}ely&lt;nama&gt;</code> tetap berfungsi.</p>`, { title: 'Elysia Tools' })
    }

    // ===== EXPLICIT STATUS CHECKS =====
    if (WA_ONLY.has(cmd)) {
      return sendHtml(ctx, `
<h2>📱 ${esc(cmd)} — Khusus WhatsApp</h2>
<p>Fitur ini berasal dari bot <b>WhatsApp (Baileys)</b> dan tidak tersedia di Telegram MTcute.</p>
<blockquote>Alternatif Telegram:<br>• Info user/chat: <code>${esc(prefix)}id</code> / <code>${esc(prefix)}cekid</code><br>• Cek status bot: <code>${esc(prefix)}isbot</code> (reply user)<br>• Foto profil: <code>${esc(prefix)}getpp</code></blockquote>`, { title: cmd })
    }
    if (RESTRICTED.has(cmd)) {
      return sendHtml(ctx, `
<h2>🔒 ${esc(cmd)} — Tidak Diaktifkan</h2>
<p>Command ini sengaja tidak diaktifkan karena alasan keamanan, penyalahgunaan, atau pelanggaran ketentuan layanan.</p>`, { title: cmd })
    }
    if (NEEDS_ENGINE[cmd]) {
      return sendHtml(ctx, `
<h2>🔌 ${esc(cmd)} — Butuh Engine Eksternal</h2>
<p>${esc(NEEDS_ENGINE[cmd])}</p>
<p>Ketik <code>${esc(prefix)}elytools</code> untuk melihat daftar tools yang sudah aktif.</p>`, { title: cmd })
    }

    // ===== DELEGATED NATIVE VEYRA MODULES =====
    if (DELEGATES[cmd]) return await DELEGATES[cmd](ctx)

    // ===== PING / TES =====
    if (cmd === 'tes') {
      const ms = Date.now() - startedAt
      const mem = process.memoryUsage?.() || {}
      const upSec = Math.floor(process.uptime?.() || 0)
      return sendHtml(ctx, `
<h2>⚡ Status Elysia Tools</h2>
<table bordered striped>
<tr><th>Status</th><td>✅ Online</td></tr>
<tr><th>Waktu Proses</th><td>${ms} ms</td></tr>
<tr><th>Uptime</th><td>${Math.floor(upSec / 3600)}j ${Math.floor((upSec % 3600) / 60)}m ${upSec % 60}d</td></tr>
<tr><th>RAM (RSS)</th><td>${((mem.rss || 0) / 1024 / 1024).toFixed(1)} MB</td></tr>
</table>`, { title: 'tes' })
    }

    // ===== ISBOT (native Telegram) =====
    if (cmd === 'isbot') {
      const q = await getReplyMsg(ctx)
      const sender = q?.sender
      if (!sender) return sendHtml(ctx, `<h2>🤖 Is Bot</h2><p>Reply pesan user atau bot lalu ketik <code>${esc(prefix)}isbot</code>.</p>`, { title: 'isbot' })
      const isBot = Boolean(sender.isBot)
      const name = sender.displayName || sender.firstName || sender.username || String(sender.id || '-')
      return sendHtml(ctx, `
<h2>🤖 Cek Akun Telegram</h2>
<table bordered striped>
<tr><th>Nama</th><td>${esc(name)}</td></tr>
<tr><th>ID</th><td><code>${esc(sender.id ?? '-')}</code></td></tr>
<tr><th>Tipe</th><td><b>${isBot ? '🤖 Bot' : '👤 User'}</b></td></tr>
</table>`, { title: 'isbot' })
    }

    // ===== CEKVIDEO (native Telegram media metadata) =====
    if (cmd === 'cekvideo') {
      const target = await getTargetMediaMsg(ctx, false)
      if (!target?.media) return sendHtml(ctx, `<h2>🎬 Cek Video</h2><p>Reply video/media lalu ketik <code>${esc(prefix)}cekvideo</code>.</p>`, { title: 'cekvideo' })
      const m = target.media
      const sizeBytes = Number(m.fileSize || m.size || 0)
      const sizeStr = sizeBytes ? `${(sizeBytes / 1024 / 1024).toFixed(2)} MB (${sizeBytes.toLocaleString('id-ID')} B)` : '-'
      return sendHtml(ctx, `
<h2>🎬 Info Media / Video</h2>
<table bordered striped>
<tr><th>Tipe</th><td>${esc(m.type || '-')}</td></tr>
<tr><th>Nama File</th><td><code>${esc(m.fileName || '-')}</code></td></tr>
<tr><th>MIME</th><td><code>${esc(m.mimeType || m.mime_type || m.fileMime || '-')}</code></td></tr>
<tr><th>Resolusi</th><td>${m.width && m.height ? `${m.width} × ${m.height} px` : '-'}</td></tr>
<tr><th>Durasi</th><td>${m.duration != null ? `${m.duration} detik` : '-'}</td></tr>
<tr><th>Ukuran</th><td>${esc(sizeStr)}</td></tr>
</table>`, { title: 'cekvideo' })
    }

    // ===== PURE TEXT / FONT / ENCODE (supports reply text!) =====
    if (Object.prototype.hasOwnProperty.call(PURE, cmd)) {
      const text = await resolveInput(ctx, 3500)
      if (!text) {
        return sendHtml(ctx, `<h2>🛠️ ${esc(cmd)}</h2><p>Masukkan teks atau <b>reply</b> pesan teks.</p>${copyBlock('Contoh', `${prefix}${cmd} teks kamu`)}`, { title: cmd })
      }
      return sendHtml(ctx, `<h2>🛠️ ${esc(cmd)}</h2>${copyBlock('Hasil', PURE[cmd](text))}`, { title: cmd })
    }

    // ===== SPECIAL OFFLINE TEXT / FORMAT =====
    if (cmd === 'wordwrap') {
      const raw = await resolveInput(ctx, 3500)
      if (!raw) return sendHtml(ctx, `<h2>📝 Word Wrap</h2>${copyBlock('Contoh', `${prefix}wordwrap 40 teks panjang di sini...`)}`, { title: cmd })
      let width = 40
      let src = raw
      const m = raw.match(/^(\d{1,3})\s+([\s\S]+)$/)
      if (m) { width = Math.max(10, Math.min(120, parseInt(m[1], 10))); src = m[2] }
      const out = src.split(/\r?\n/).map((line) => {
        const lines = []
        let cur = ''
        for (const w of line.split(/\s+/).filter(Boolean)) {
          if (!cur) cur = w
          else if ((cur + ' ' + w).length <= width) cur += ' ' + w
          else { lines.push(cur); cur = w }
        }
        if (cur) lines.push(cur)
        return lines.join('\n')
      }).join('\n')
      return sendHtml(ctx, `<h2>📝 Word Wrap (${width} kolom)</h2>${copyBlock('Hasil', out)}`, { title: cmd })
    }

    if (cmd === 'repeattext' || cmd === 'strrepeat') {
      const text = await resolveInput(ctx, 1500)
      const m = text.match(/^(\d+)\s+([\s\S]+)$/)
      if (!m) return sendHtml(ctx, `<h2>🔁 Repeat</h2>${copyBlock('Contoh', `${prefix}${cmd} 3 halo`)}`, { title: cmd })
      const n = Math.min(50, Math.max(1, parseInt(m[1], 10)))
      const sep = cmd === 'strrepeat' && m[2].length <= 20 ? ' ' : '\n'
      return sendHtml(ctx, `<h2>🔁 Repeat ×${n}</h2>${copyBlock('Hasil', Array(n).fill(m[2]).join(sep).slice(0, 2600))}`, { title: cmd })
    }

    if (cmd === 'findreplace') {
      const parts = (await resolveInput(ctx, 3000)).split('|').map((s) => s.trim())
      if (parts.length < 3 || !parts[1]) {
        return sendHtml(ctx, `<h2>🔤 Find Replace</h2>${copyBlock('Contoh', `${prefix}findreplace halo dunia|dunia|veyra`)}`, { title: cmd })
      }
      return sendHtml(ctx, `<h2>🔤 Find Replace</h2>${copyBlock('Hasil', parts[0].split(parts[1]).join(parts[2]))}`, { title: cmd })
    }

    if (cmd === 'masktext') {
      const s = await resolveInput(ctx, 1500)
      if (!s) return sendHtml(ctx, `<h2>😷 Mask Text</h2>${copyBlock('Contoh', `${prefix}masktext 081234567890`)}`, { title: cmd })
      const chars = [...s]
      const masked = chars.length <= 4
        ? '*'.repeat(chars.length)
        : chars.slice(0, 2).join('') + '*'.repeat(Math.max(0, chars.length - 4)) + chars.slice(-2).join('')
      return sendHtml(ctx, `<h2>😷 Mask Text</h2>${copyBlock('Hasil', masked)}`, { title: cmd })
    }

    if (cmd === 'sensor') {
      const raw = await resolveInput(ctx, 2500)
      if (!raw) return sendHtml(ctx, `<h2>🛡️ Sensor Kata</h2>${copyBlock('Contoh', `${prefix}sensor ini kalimat rahasia | rahasia`)}`, { title: cmd })
      let src = raw
      let ban = ['anjing', 'bangsat', 'kontol', 'memek', 'tolol', 'goblok', 'babi', 'asu']
      if (raw.includes('|')) {
        const [a, b] = raw.split('|')
        src = a.trim()
        ban = b.split(',').map((w) => w.trim()).filter(Boolean)
      }
      let out = src
      for (const word of ban) {
        if (!word) continue
        const escW = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        out = out.replace(new RegExp(escW, 'gi'), (m) => m[0] + '*'.repeat(Math.max(1, m.length - 1)))
      }
      return sendHtml(ctx, `<h2>🛡️ Sensor Kata</h2>${copyBlock('Hasil', out)}`, { title: cmd })
    }

    if (cmd === 'quoteformat') {
      const raw = await resolveInput(ctx, 2000)
      if (!raw) return sendHtml(ctx, `<h2>❝ Quote Format</h2>${copyBlock('Contoh', `${prefix}quoteformat Jadilah versi terbaikmu | Anonim`)}`, { title: cmd })
      const [quote, author] = raw.split('|').map((x) => x.trim())
      return sendHtml(ctx, `<h2>❝ Quote</h2><blockquote>“${esc(quote)}”<br><br>— <i>${esc(author || 'Anonim')}</i></blockquote>`, { title: 'Quote' })
    }

    if (cmd === 'faktaunik') {
      return sendHtml(ctx, `<h2>💡 Fakta Unik</h2><blockquote>${esc(FAKTA_UNIK[randomInt(FAKTA_UNIK.length)])}</blockquote>`, { title: 'Fakta Unik' })
    }

    // ===== ENCODE / CRYPTO =====
    if (cmd === 'base64') {
      const [mode, ...rest] = (await resolveInput(ctx, 3000)).split(/\s+/)
      const payload = rest.join(' ')
      const m = (mode || '').toLowerCase()
      if (!payload || !['enc', 'encode', 'dec', 'decode'].includes(m)) {
        return sendHtml(ctx, `<h2>📦 Base64</h2>${copyBlock('Encode', `${prefix}base64 enc teks`)}${copyBlock('Decode', `${prefix}base64 dec kode`)}`, { title: 'base64' })
      }
      const out = m.startsWith('enc') ? Buffer.from(payload, 'utf8').toString('base64') : PURE.base64decode(payload)
      return sendHtml(ctx, `<h2>📦 Base64 ${m.startsWith('enc') ? 'Encode' : 'Decode'}</h2>${copyBlock('Hasil', out)}`, { title: 'base64' })
    }

    if (cmd === 'caesarcipher' || cmd === 'caesar') {
      const m = (await resolveInput(ctx, 3000)).match(/^(-?\d+)\s+([\s\S]+)$/)
      if (!m) return sendHtml(ctx, `<h2>🔐 Caesar Cipher</h2>${copyBlock('Contoh', `${prefix}${cmd} 3 teks rahasia`)}`, { title: cmd })
      const shift = ((parseInt(m[1], 10) % 26) + 26) % 26
      const out = m[2].replace(/[a-zA-Z]/g, (c) => {
        const base = c <= 'Z' ? 65 : 97
        return String.fromCharCode((c.charCodeAt(0) - base + shift) % 26 + base)
      })
      return sendHtml(ctx, `<h2>🔐 Caesar +${shift}</h2>${copyBlock('Hasil', out)}`, { title: cmd })
    }

    if (cmd === 'enc') {
      const text = await resolveInput(ctx, 2500)
      if (!text) return sendHtml(ctx, `<h2>🔐 Quick Encode</h2>${copyBlock('Contoh', `${prefix}enc teks rahasia`)}`, { title: 'enc' })
      return sendHtml(ctx, `
<h2>🔐 Quick Encode</h2>
<p><i>Catatan: ini encoding/hash, bukan enkripsi rahasia.</i></p>
${copyBlock('Base64', Buffer.from(text, 'utf8').toString('base64'))}
${copyBlock('Hex', Buffer.from(text, 'utf8').toString('hex'))}
${copyBlock('ROT13', PURE.rot13(text))}
${copyBlock('SHA-256', PURE.hashsha256(text))}`, { title: 'enc' })
    }

    if (cmd === 'mytoken') {
      const bytes = Math.min(64, Math.max(8, parseInt(rawInlineArg(ctx), 10) || 24))
      return sendHtml(ctx, `
<h2>🔑 Token Acak Aman</h2>
${copyBlock(`Hex (${bytes * 2} char)`, randomBytes(bytes).toString('hex'))}
${copyBlock(`Base64URL (${bytes} byte)`, randomBytes(bytes).toString('base64url'))}`, { title: 'mytoken' })
    }

    if (cmd === 'encfile') {
      const target = await getTargetMediaMsg(ctx, false)
      if (target?.media) {
        const buf = await downloadMediaBuffer(ctx, target, 48 * 1024)
        const b64 = buf.toString('base64')
        const outName = String(target.media.fileName || 'file').replace(/[^a-zA-Z0-9._-]/g, '_') + '.b64.txt'
        return sendDocBuffer(ctx, Buffer.from(b64, 'utf8'), outName, 'text/plain', `✅ Encoded Base64 (${buf.length} byte → ${b64.length} char). Bukan enkripsi kuat.`)
      }
      const txt = await resolveInput(ctx, 3000)
      if (!txt) return sendHtml(ctx, `<h2>📄 Enc File</h2><p>Reply file kecil (maks 48 KB) atau teks lalu ketik <code>${esc(prefix)}encfile</code>.</p>`, { title: 'encfile' })
      return sendHtml(ctx, `<h2>📄 Base64 Output</h2>${copyBlock('Hasil', Buffer.from(txt, 'utf8').toString('base64'))}`, { title: 'encfile' })
    }

    // ===== RANDOM / ACAK =====
    if (cmd === 'acakpassword' || cmd === 'passwordkuat' || cmd === 'acakpin') {
      const len = Math.min(64, Math.max(4, parseInt(rawInlineArg(ctx), 10) || (cmd === 'acakpin' ? 6 : 16)))
      const chars = cmd === 'acakpin' ? '0123456789' : 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*'
      let out = ''
      for (let i = 0; i < len; i++) out += chars[randomInt(chars.length)]
      return sendHtml(ctx, `<h2>🔑 ${esc(cmd)} (${len})</h2>${copyBlock('Hasil', out)}`, { title: cmd })
    }

    if (cmd === 'acakangka' || cmd === 'randnum') {
      const parts = rawInlineArg(ctx).split(/\s+/).filter(Boolean).map(Number)
      if (parts.some((x) => !Number.isFinite(x))) return send(ctx, `Format: ${prefix}${cmd} [min] [max]`)
      let min = parts.length ? Math.ceil(parts[0]) : 1
      let max = parts.length >= 2 ? Math.floor(parts[1]) : (parts.length === 1 && parts[0] > 1 ? Math.floor(parts[0]) : 100)
      if (parts.length === 1 && parts[0] > 1) min = 1
      if (max < min) return send(ctx, `❌ Rentang tidak valid (max harus >= min). Contoh: ${prefix}${cmd} 1 100`)
      if (max - min >= 281474976710655) return send(ctx, '❌ Rentang terlalu besar (maks 2^48 - 1).')
      const val = max === min ? min : randomInt(min, max + 1)
      return sendHtml(ctx, `<h2>🎲 Acak Angka</h2><p><b>${val}</b> <i>(${min}–${max})</i></p>`, { title: cmd })
    }

    if (cmd === 'acaknama') {
      const count = Math.min(15, Math.max(1, parseInt(rawInlineArg(ctx), 10) || 5))
      const out = Array.from({ length: count }, () =>
        `${SAMPLE_FIRST_NAMES[randomInt(SAMPLE_FIRST_NAMES.length)]} ${SAMPLE_LAST_NAMES[randomInt(SAMPLE_LAST_NAMES.length)]}`
      )
      return sendHtml(ctx, `<h2>🪪 Acak Nama (${count})</h2>${copyBlock('Daftar Nama', out.map((n, i) => `${i + 1}. ${n}`).join('\n'))}`, { title: cmd })
    }

    if (cmd === 'acak-pilihan' || cmd === 'acaktim') {
      const list = (await resolveInput(ctx, 2500)).split(/[|\n,]+/).map((s) => s.trim()).filter(Boolean)
      if (list.length < 2) return sendHtml(ctx, `<h2>🎯 Acak Pilihan</h2>${copyBlock('Contoh', `${prefix}${cmd} a|b|c`)}`, { title: cmd })
      return sendHtml(ctx, `<h2>🎯 Hasil</h2>${copyBlock('Terpilih', list[randomInt(list.length)])}`, { title: cmd })
    }

    if (cmd === 'acakurutan') {
      const list = (await resolveInput(ctx, 2500)).split(/[|\n,]+/).map((s) => s.trim()).filter(Boolean)
      if (!list.length) return send(ctx, 'Masukkan daftar dipisah |, koma, atau baris baru.')
      return sendHtml(ctx, `<h2>🔀 Acak Urutan</h2>${copyBlock('Hasil', shuffleArr(list).map((x, i) => `${i + 1}. ${x}`).join('\n'))}`, { title: cmd })
    }

    if (cmd === 'bagikelompok') {
      const m = (await resolveInput(ctx, 2500)).match(/^(\d+)\s+([\s\S]+)$/)
      if (!m) return sendHtml(ctx, `<h2>👥 Bagi Kelompok</h2>${copyBlock('Contoh', `${prefix}bagikelompok 2 Andi|Budi|Cici|Dedi`)}`, { title: cmd })
      const n = Math.min(20, Math.max(2, parseInt(m[1], 10)))
      const list = shuffleArr(m[2].split(/[|\n,]+/).map((s) => s.trim()).filter(Boolean))
      if (list.length < 2) return send(ctx, 'Minimal masukkan 2 nama.')
      const groupCount = Math.min(n, list.length)
      const groups = Array.from({ length: groupCount }, () => [])
      list.forEach((x, i) => groups[i % groupCount].push(x))
      const out = groups.map((g, i) => `Kelompok ${i + 1}:\n` + g.map((x) => '• ' + x).join('\n')).join('\n\n')
      return sendHtml(ctx, `<h2>👥 Bagi ${groupCount} Kelompok</h2>${copyBlock('Hasil', out)}`, { title: cmd })
    }

    if (cmd === 'dice20') return sendHtml(ctx, `<h2>🎲 D20</h2><p><b>${randomInt(1, 21)}</b></p>`, { title: cmd })
    if (cmd === 'coinflip2') return sendHtml(ctx, `<h2>🪙 Coin Flip</h2><p><b>${randomInt(2) ? 'Kepala (Head)' : 'Ekor (Tail)'}</b></p>`, { title: cmd })
    if (cmd === 'uuidgen') return sendHtml(ctx, `<h2>🆔 UUID v4</h2>${copyBlock('Hasil', randomUUID())}`, { title: cmd })

    // ===== MATH / KALKULATOR / KONVERSI =====
    if (cmd === 'calc' || cmd === 'kalkulator') {
      const text = await resolveInput(ctx, 300)
      if (!text) return sendHtml(ctx, `<h2>🧮 Kalkulator</h2>${copyBlock('Contoh', `${prefix}calc (25+75)*2^2`)}<p>Dukung: + - * / % ^ () pi e</p>`, { title: 'calc' })
      const result = evalMathSafe(text)
      const fmt = Number.isInteger(result) ? result.toLocaleString('id-ID') : Number(result.toPrecision(12)).toLocaleString('id-ID', { maximumFractionDigits: 10 })
      return sendHtml(ctx, `<h2>🧮 Hasil Kalkulator</h2>
<table bordered striped>
<tr><th>Ekspresi</th><td><code>${esc(text)}</code></td></tr>
<tr><th>Hasil</th><td><b>${esc(fmt)}</b></td></tr>
<tr><th>Raw</th><td><code>${esc(String(result))}</code></td></tr>
</table>`, { title: 'Kalkulator' })
    }

    if (cmd === 'hitungangka') {
      const text = await resolveInput(ctx, 2000)
      if (!text) return sendHtml(ctx, `<h2>🔢 Hitung Angka</h2>${copyBlock('Statistik', `${prefix}hitungangka 10 20 30 40`)}${copyBlock('Ekspresi', `${prefix}hitungangka (12+8)*3`)}`, { title: cmd })
      const pureNums = text.split(/[\s,;]+/).filter(Boolean).map((x) => Number(x.replace(/,/g, '.')))
      if (pureNums.length >= 2 && pureNums.every(Number.isFinite)) {
        const sorted = [...pureNums].sort((a, b) => a - b)
        const sum = sorted.reduce((a, b) => a + b, 0)
        const avg = sum / sorted.length
        const mid = Math.floor(sorted.length / 2)
        const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
        return sendHtml(ctx, `<h2>🔢 Statistik Angka</h2>
<table bordered striped>
<tr><th>Jumlah Data</th><td>${sorted.length}</td></tr>
<tr><th>Total (Sum)</th><td><b>${sum.toLocaleString('id-ID', { maximumFractionDigits: 6 })}</b></td></tr>
<tr><th>Rata-rata</th><td>${avg.toLocaleString('id-ID', { maximumFractionDigits: 6 })}</td></tr>
<tr><th>Median</th><td>${median.toLocaleString('id-ID', { maximumFractionDigits: 6 })}</td></tr>
<tr><th>Min / Max</th><td>${sorted[0]} / ${sorted[sorted.length - 1]}</td></tr>
</table>`, { title: cmd })
      }
      return sendHtml(ctx, `<h2>🔢 Hasil</h2><p><code>${esc(text)}</code> = <b>${esc(String(evalMathSafe(text)))}</b></p>`, { title: cmd })
    }

    if (cmd === 'terbilang') {
      const cleaned = String(await resolveInput(ctx, 100)).replace(/[^0-9-]/g, '')
      const n = Number(cleaned)
      if (!cleaned || !Number.isFinite(n) || Math.abs(n) >= 1e18) {
        return sendHtml(ctx, `<h2>🔢 Terbilang</h2>${copyBlock('Contoh', `${prefix}terbilang 1500000`)}<p>Dukung angka negatif hingga kuadriliun.</p>`, { title: cmd })
      }
      return sendHtml(ctx, `<h2>🔢 Terbilang</h2>${copyBlock(n.toLocaleString('id-ID'), terbilang(n) + ' rupiah')}`, { title: cmd })
    }

    if (cmd === 'hitungbmi') {
      const [bb, tb] = rawInlineArg(ctx).split(/\s+/).map((v) => Number(v.replace(',', '.')))
      if (!Number.isFinite(bb) || !Number.isFinite(tb) || bb <= 0 || tb <= 0) {
        return sendHtml(ctx, `<h2>⚖️ BMI</h2>${copyBlock('Contoh', `${prefix}hitungbmi 65 170`)}<p>Format: berat(kg) tinggi(cm)</p>`, { title: cmd })
      }
      const bmi = bb / ((tb / 100) ** 2)
      const status = bmi < 18.5 ? 'Kurus' : (bmi < 25 ? 'Normal' : (bmi < 30 ? 'Berat Berlebih (Overweight)' : 'Obesitas'))
      return sendHtml(ctx, `<h2>⚖️ Kalkulator BMI</h2>
<table bordered striped>
<tr><th>Berat / Tinggi</th><td>${bb} kg / ${tb} cm</td></tr>
<tr><th>BMI</th><td><b>${bmi.toFixed(1)}</b></td></tr>
<tr><th>Kategori</th><td><b>${status}</b></td></tr>
</table>`, { title: 'BMI' })
    }

    if (cmd === 'hitungkalori') {
      const p = rawInlineArg(ctx).split(/\s+/).filter(Boolean)
      if (p.length < 4) {
        return sendHtml(ctx, `<h2>🔥 Kalori (Mifflin-St Jeor)</h2>${copyBlock('Contoh', `${prefix}hitungkalori pria 25 65 170`)}<p>Format: gender(pria/wanita) umur bb(kg) tb(cm)</p>`, { title: cmd })
      }
      const g = p[0].toLowerCase()
      const isFemale = ['wanita', 'perempuan', 'cewek', 'cewe', 'woman', 'female', 'w', 'f', 'pr'].includes(g)
      const isMale = ['pria', 'laki', 'lakilaki', 'cowok', 'cowo', 'man', 'male', 'l', 'm', 'lk'].includes(g)
      if (!isFemale && !isMale) return send(ctx, 'Gender tidak dikenali. Gunakan "pria" atau "wanita".')
      const [age, bb, tb] = p.slice(1, 4).map((v) => Number(v.replace(',', '.')))
      if (![age, bb, tb].every((x) => Number.isFinite(x) && x > 0)) {
        return send(ctx, 'Umur, berat badan, dan tinggi badan harus angka positif.')
      }
      const bmr = 10 * bb + 6.25 * tb - 5 * age + (isFemale ? -161 : 5)
      return sendHtml(ctx, `<h2>🔥 Estimasi BMR & TDEE</h2>
<table bordered striped>
<tr><th>Profil</th><td>${isFemale ? 'Wanita' : 'Pria'}, ${age} th, ${bb} kg, ${tb} cm</td></tr>
<tr><th>BMR (Istirahat)</th><td><b>${Math.round(bmr)} kkal/hari</b></td></tr>
<tr><th>Ringan (1.375×)</th><td>${Math.round(bmr * 1.375)} kkal/hari</td></tr>
<tr><th>Sedang (1.55×)</th><td>${Math.round(bmr * 1.55)} kkal/hari</td></tr>
<tr><th>Berat (1.725×)</th><td>${Math.round(bmr * 1.725)} kkal/hari</td></tr>
</table>`, { title: 'Kalori' })
    }

    if (cmd === 'hitungair') {
      const p = rawInlineArg(ctx).split(/\s+/).filter(Boolean).map((v) => Number(v.replace(',', '.')))
      const bb = p[0]
      const olahragaMnt = Number.isFinite(p[1]) && p[1] > 0 ? p[1] : 0
      if (!Number.isFinite(bb) || bb <= 0) {
        return sendHtml(ctx, `<h2>💧 Kebutuhan Air</h2>${copyBlock('Contoh', `${prefix}hitungair 60 30`)}<p>Format: berat(kg) [menit_olahraga]</p>`, { title: cmd })
      }
      const ml = Math.round(bb * 33 + (olahragaMnt / 30) * 350)
      return sendHtml(ctx, `<h2>💧 Estimasi Air Harian</h2>
<table bordered striped>
<tr><th>Berat Badan</th><td>${bb} kg</td></tr>
<tr><th>Olahraga</th><td>${olahragaMnt} menit/hari</td></tr>
<tr><th>Target</th><td><b>${(ml / 1000).toFixed(2)} liter</b> (~${Math.ceil(ml / 250)} gelas @250ml)</td></tr>
</table>
<p><i>Estimasi umum; sesuaikan kondisi cuaca & medis.</i></p>`, { title: cmd })
    }

    if (cmd === 'hitung-gaji') {
      const p = rawInlineArg(ctx).split(/\s+/).filter(Boolean).map((x) => Number(x.replace(/[^\d.-]/g, '')))
      const pokok = p[0]
      const tunjangan = Number.isFinite(p[1]) ? p[1] : 0
      const potonganLain = Number.isFinite(p[2]) ? p[2] : 0
      if (!Number.isFinite(pokok) || pokok <= 0) {
        return sendHtml(ctx, `<h2>💰 Hitung Gaji</h2>${copyBlock('Contoh', `${prefix}hitung-gaji 5000000 1000000 200000`)}<p>Format: gaji_pokok [tunjangan] [potongan_lain]</p>`, { title: cmd })
      }
      const bruto = pokok + tunjangan
      const bpjsKes = Math.min(bruto, 12_000_000) * 0.01
      const jht = bruto * 0.02
      const neto = bruto - bpjsKes - jht - potonganLain
      return sendHtml(ctx, `<h2>💰 Estimasi Gaji Bersih</h2>
<table bordered striped>
<tr><th>Bruto (Pokok+Tunj)</th><td>${formatRp(bruto)}</td></tr>
<tr><th>BPJS Kes (1% cap 12 jt)</th><td>-${formatRp(bpjsKes)}</td></tr>
<tr><th>BPJS JHT (2%)</th><td>-${formatRp(jht)}</td></tr>
<tr><th>Potongan Lain</th><td>-${formatRp(potonganLain)}</td></tr>
<tr><th>Bersih / Bulan</th><td><b>${formatRp(neto)}</b></td></tr>
<tr><th>Bersih / Tahun (12×)</th><td>${formatRp(neto * 12)}</td></tr>
</table>
<p><i>Ilustrasi non-PPh 21 & JP; cek slip resmi perusahaan.</i></p>`, { title: cmd })
    }

    if (cmd === 'patungan') {
      const p = rawInlineArg(ctx).split(/\s+/).filter(Boolean)
      if (p.length < 2) {
        return sendHtml(ctx, `<h2>🧾 Patungan</h2>${copyBlock('Contoh', `${prefix}patungan 150000 3 10%`)}<p>Format: total orang [pajak/tip%] [admin]</p>`, { title: cmd })
      }
      const total = Number(p[0].replace(/[^\d.]/g, ''))
      const people = Math.floor(Number(p[1]))
      const pct = p[2] ? Number(String(p[2]).replace('%', '').replace(',', '.')) || 0 : 0
      const admin = p[3] ? Number(p[3].replace(/[^\d.]/g, '')) || 0 : 0
      if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(people) || people < 1) {
        return send(ctx, 'Total dan jumlah orang harus valid.')
      }
      const grand = total * (1 + pct / 100) + admin
      return sendHtml(ctx, `<h2>🧾 Split Bill / Patungan</h2>
<table bordered striped>
<tr><th>Subtotal</th><td>${formatRp(total)}</td></tr>
<tr><th>Pajak / Tip (${pct}%)</th><td>${formatRp(total * pct / 100)}</td></tr>
<tr><th>Admin</th><td>${formatRp(admin)}</td></tr>
<tr><th>Total Akhir</th><td><b>${formatRp(grand)}</b></td></tr>
<tr><th>Per Orang (${people} org)</th><td><b>${formatRp(Math.ceil(grand / people))}</b></td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'hitungwrmlbb') {
      const [matches, curWr, targetWr] = rawInlineArg(ctx).split(/\s+/).filter(Boolean).map((x) => Number(x.replace('%', '').replace(',', '.')))
      if (![matches, curWr, targetWr].every(Number.isFinite) || matches < 0 || curWr < 0 || curWr > 100 || targetWr <= 0 || targetWr >= 100) {
        return sendHtml(ctx, `<h2>🎮 Win Rate MLBB</h2>${copyBlock('Contoh', `${prefix}hitungwrmlbb 500 52 60`)}<p>Format: total_match wr_sekarang(%) wr_target(%)</p>`, { title: cmd })
      }
      const wins = matches * (curWr / 100)
      if (targetWr > curWr) {
        const needWins = Math.ceil((matches * (targetWr / 100) - wins) / (1 - targetWr / 100))
        return sendHtml(ctx, `<h2>🎮 Win Rate MLBB</h2>
<table bordered striped>
<tr><th>Saat Ini</th><td>${matches} match • ${curWr}% (${Math.round(wins)} win)</td></tr>
<tr><th>Target</th><td>${targetWr}%</td></tr>
<tr><th>Win Beruntun</th><td><b>${needWins} match</b> tanpa kalah</td></tr>
</table>`, { title: cmd })
      }
      const canLose = Math.floor(wins / (targetWr / 100) - matches)
      return sendHtml(ctx, `<h2>🎮 Win Rate MLBB</h2>
<table bordered striped>
<tr><th>Saat Ini</th><td>${matches} match • ${curWr}%</td></tr>
<tr><th>Target</th><td>${targetWr}%</td></tr>
<tr><th>Batas Kalah</th><td><b>${Math.max(0, canLose)} match</b> sebelum turun di bawah target</td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'hitungjadian' || cmd === 'countdown') {
      const m = rawInlineArg(ctx).match(/(\d{1,4})[-/](\d{1,2})[-/](\d{1,4})(?:\s+(\d{1,2}):(\d{2}))?/)
      if (!m) {
        const ex = cmd === 'hitungjadian' ? '2024-02-14' : '2027-01-01 00:00'
        return sendHtml(ctx, `<h2>📅 ${esc(cmd)}</h2>${copyBlock('Contoh', `${prefix}${cmd} ${ex}`)}<p>Format: YYYY-MM-DD [HH:MM] atau DD-MM-YYYY</p>`, { title: cmd })
      }
      let y, mo, d
      if (m[1].length === 4) { y = +m[1]; mo = +m[2]; d = +m[3] }
      else { d = +m[1]; mo = +m[2]; y = +m[3] }
      const hh = m[4] ? +m[4] : 0
      const mm = m[5] ? +m[5] : 0
      const target = new Date(Date.UTC(y, mo - 1, d, hh - 7, mm))
      if (!Number.isFinite(target.getTime())) return send(ctx, 'Tanggal tidak valid.')
      const diffMs = cmd === 'countdown' ? target.getTime() - Date.now() : Date.now() - target.getTime()
      const absSec = Math.floor(Math.abs(diffMs) / 1000)
      const days = Math.floor(absSec / 86400)
      const hrs = Math.floor((absSec % 86400) / 3600)
      const mins = Math.floor((absSec % 3600) / 60)
      const label = diffMs >= 0
        ? (cmd === 'countdown' ? 'Sisa waktu' : 'Sudah berjalan')
        : (cmd === 'countdown' ? 'Sudah lewat' : 'Akan datang dalam')
      return sendHtml(ctx, `<h2>📅 ${esc(cmd === 'countdown' ? 'Countdown' : 'Hitung Jadian')}</h2>
<table bordered striped>
<tr><th>Tanggal (WIB)</th><td>${esc(`${String(d).padStart(2, '0')}-${String(mo).padStart(2, '0')}-${y} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`)}</td></tr>
<tr><th>Status</th><td><b>${label}</b></td></tr>
<tr><th>Durasi</th><td><b>${days.toLocaleString('id-ID')} hari</b>, ${hrs} jam, ${mins} menit</td></tr>
<tr><th>Perkiraan</th><td>${Math.floor(days / 365)} tahun, ${Math.floor((days % 365) / 30)} bulan, ${(days % 365) % 30} hari</td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'konversisuhu' || cmd === 'koversi-celcius') {
      const m = rawInlineArg(ctx).replace(',', '.').match(/^(-?[\d.]+)\s*([CFcfKk])?/)
      if (!m) return sendHtml(ctx, `<h2>🌡️ Suhu</h2>${copyBlock('Contoh', `${prefix}${cmd} 36.5C`)}`, { title: cmd })
      const v = parseFloat(m[1])
      const u = (m[2] || 'C').toUpperCase()
      if (!Number.isFinite(v)) return send(ctx, 'Angka suhu tidak valid.')
      const c = u === 'F' ? (v - 32) * 5 / 9 : (u === 'K' ? v - 273.15 : v)
      return sendHtml(ctx, `<h2>🌡️ Konversi Suhu</h2>
<table bordered striped>
<tr><th>Celsius</th><td><b>${c.toFixed(2)} °C</b></td></tr>
<tr><th>Fahrenheit</th><td><b>${(c * 9 / 5 + 32).toFixed(2)} °F</b></td></tr>
<tr><th>Kelvin</th><td><b>${(c + 273.15).toFixed(2)} K</b></td></tr>
</table>`, { title: 'Suhu' })
    }

    if (cmd === 'konversiberat' || cmd === 'koversi-kg') {
      const m = rawInlineArg(ctx).replace(',', '.').match(/^(-?[\d.]+)\s*(kg|g|mg|ton|lb|oz)?/i)
      if (!m) return sendHtml(ctx, `<h2>⚖️ Berat</h2>${copyBlock('Contoh', `${prefix}${cmd} 70kg`)}`, { title: cmd })
      let kg = parseFloat(m[1])
      const u = (m[2] || 'kg').toLowerCase()
      if (!Number.isFinite(kg)) return send(ctx, 'Angka berat tidak valid.')
      if (u === 'g') kg /= 1000
      else if (u === 'mg') kg /= 1e6
      else if (u === 'ton') kg *= 1000
      else if (u === 'lb') kg *= 0.45359237
      else if (u === 'oz') kg *= 0.028349523
      return sendHtml(ctx, `<h2>⚖️ Konversi Berat</h2>
<table bordered striped>
<tr><th>kg</th><td>${kg.toFixed(4)}</td></tr>
<tr><th>g</th><td>${(kg * 1000).toFixed(2)}</td></tr>
<tr><th>lb</th><td>${(kg / 0.45359237).toFixed(4)}</td></tr>
<tr><th>oz</th><td>${(kg / 0.028349523).toFixed(3)}</td></tr>
</table>`, { title: 'Berat' })
    }

    if (cmd === 'konversipanjang' || cmd === 'koversi-meter') {
      const m = rawInlineArg(ctx).replace(',', '.').match(/^(-?[\d.]+)\s*(km|m|cm|mm|mi|ft|in)?/i)
      if (!m) return sendHtml(ctx, `<h2>📏 Panjang</h2>${copyBlock('Contoh', `${prefix}${cmd} 5km`)}`, { title: cmd })
      let meter = parseFloat(m[1])
      const u = (m[2] || 'm').toLowerCase()
      if (!Number.isFinite(meter)) return send(ctx, 'Angka panjang tidak valid.')
      if (u === 'km') meter *= 1000
      else if (u === 'cm') meter /= 100
      else if (u === 'mm') meter /= 1000
      else if (u === 'mi') meter *= 1609.344
      else if (u === 'ft') meter *= 0.3048
      else if (u === 'in') meter *= 0.0254
      return sendHtml(ctx, `<h2>📏 Konversi Panjang</h2>
<table bordered striped>
<tr><th>m</th><td>${meter.toFixed(4)}</td></tr>
<tr><th>km</th><td>${(meter / 1000).toFixed(5)}</td></tr>
<tr><th>cm</th><td>${(meter * 100).toFixed(2)}</td></tr>
<tr><th>ft</th><td>${(meter / 0.3048).toFixed(4)}</td></tr>
<tr><th>mi</th><td>${(meter / 1609.344).toFixed(5)}</td></tr>
</table>`, { title: 'Panjang' })
    }

    if (cmd === 'konversidata') {
      const m = rawInlineArg(ctx).replace(',', '.').match(/^([\d.]+)\s*(b|kb|mb|gb|tb|pb|kib|mib|gib|tib)?$/i)
      if (!m) return sendHtml(ctx, `<h2>💾 Data</h2>${copyBlock('Contoh', `${prefix}konversidata 2.5GB`)}`, { title: cmd })
      const factors = { b: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, pb: 1e15, kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3, tib: 1024 ** 4 }
      const bytes = parseFloat(m[1]) * (factors[(m[2] || 'MB').toLowerCase()] || 1e6)
      return sendHtml(ctx, `<h2>💾 Konversi Ukuran Data</h2>
<table bordered striped>
<tr><th>Byte</th><td>${Math.round(bytes).toLocaleString('id-ID')} B</td></tr>
<tr><th>KB / MB</th><td>${(bytes / 1e3).toFixed(2)} KB / ${(bytes / 1e6).toFixed(4)} MB</td></tr>
<tr><th>GB / TB</th><td>${(bytes / 1e9).toFixed(5)} GB / ${(bytes / 1e12).toFixed(7)} TB</td></tr>
<tr><th>MiB / GiB</th><td>${(bytes / 1024 ** 2).toFixed(4)} MiB / ${(bytes / 1024 ** 3).toFixed(5)} GiB</td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'konversikecepatan') {
      const m = rawInlineArg(ctx).replace(',', '.').match(/^([\d.]+)\s*(m\/s|ms|km\/h|kmh|kpj|mph|knot|kt|ft\/s)?$/i)
      if (!m) return sendHtml(ctx, `<h2>🏎️ Kecepatan</h2>${copyBlock('Contoh', `${prefix}konversikecepatan 100kmh`)}`, { title: cmd })
      const v = parseFloat(m[1])
      const u = (m[2] || 'kmh').toLowerCase()
      const ms = ['km/h', 'kmh', 'kpj'].includes(u) ? v / 3.6 : (u === 'mph' ? v * 0.44704 : (['knot', 'kt'].includes(u) ? v * 0.514444 : (u === 'ft/s' ? v * 0.3048 : v)))
      return sendHtml(ctx, `<h2>🏎️ Konversi Kecepatan</h2>
<table bordered striped>
<tr><th>m/s</th><td>${ms.toFixed(3)}</td></tr>
<tr><th>km/jam</th><td>${(ms * 3.6).toFixed(3)}</td></tr>
<tr><th>mph</th><td>${(ms / 0.44704).toFixed(3)}</td></tr>
<tr><th>knot</th><td>${(ms / 0.514444).toFixed(3)}</td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'konversiwaktu') {
      const ms = parseDurationMs(rawInlineArg(ctx).replace(/\s+/g, ''))
      if (!ms) return sendHtml(ctx, `<h2>⏱️ Waktu</h2>${copyBlock('Contoh', `${prefix}konversiwaktu 2h`)}<p>Unit: ms, s/d, m, h/j</p>`, { title: cmd })
      return sendHtml(ctx, `<h2>⏱️ Konversi Waktu</h2>
<table bordered striped>
<tr><th>Milidetik</th><td>${ms.toLocaleString('id-ID')} ms</td></tr>
<tr><th>Detik</th><td>${(ms / 1000).toLocaleString('id-ID', { maximumFractionDigits: 3 })} dtk</td></tr>
<tr><th>Menit</th><td>${(ms / 60000).toLocaleString('id-ID', { maximumFractionDigits: 3 })} mnt</td></tr>
<tr><th>Jam</th><td>${(ms / 3600000).toLocaleString('id-ID', { maximumFractionDigits: 4 })} jam</td></tr>
<tr><th>Hari</th><td>${(ms / 86400000).toLocaleString('id-ID', { maximumFractionDigits: 5 })} hari</td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'kalkulatormbg' || cmd === 'radarmbg') {
      const raw = rawInlineArg(ctx).replace(/[^\d]/g, '')
      const uang = Number(raw)
      if (!raw || !Number.isFinite(uang) || uang <= 0) {
        return sendHtml(ctx, `<h2>🍱 ${esc(cmd)}</h2>${copyBlock('Contoh', `${prefix}${cmd} 1000000000`)}<p><i>Estimasi ilustratif (konstanta lokal modul bot, bukan data real-time pemerintah).</i></p>`, { title: cmd })
      }
      const hariFloat = uang / 319_600_000_000
      return sendHtml(ctx, `<h2>🍱 ${esc(cmd === 'radarmbg' ? 'Radar MBG (Estimasi)' : 'Kalkulator MBG (Estimasi)')}</h2>
<table bordered striped>
<tr><th>Nominal</th><td><b>${formatRp(uang)}</b></td></tr>
<tr><th>Setara Porsi</th><td>${Math.floor(uang / 15_000).toLocaleString('id-ID')} porsi (@Rp15.000)</td></tr>
<tr><th>Setara Durasi</th><td>${hariFloat >= 1 ? `${hariFloat.toFixed(2)} hari` : `${(hariFloat * 24).toFixed(2)} jam`}</td></tr>
<tr><th>Setara UMR DKI (Rp5,4 jt)</th><td>${(uang / 5_400_000).toFixed(1)}× bulan</td></tr>
</table>
<p><i>Catatan: perhitungan ilustratif berbasis konstanta lokal di modul bot, bukan laporan anggaran resmi.</i></p>`, { title: cmd })
    }

    if (cmd === 'timestamp2date' || cmd === 'parsetime') {
      const raw = rawInlineArg(ctx)
      const n = Number(raw)
      if (!raw || !Number.isFinite(n)) return sendHtml(ctx, `<h2>🕒 Timestamp</h2>${copyBlock('Contoh', `${prefix}${cmd} 1710000000`)}`, { title: cmd })
      const ms = Math.abs(n) < 1e12 ? n * 1000 : n
      const d = new Date(ms)
      if (!Number.isFinite(d.getTime())) return send(ctx, 'Timestamp di luar jangkauan.')
      return sendHtml(ctx, `<h2>🕒 Timestamp</h2>
<table bordered striped>
<tr><th>UTC</th><td><code>${esc(d.toISOString())}</code></td></tr>
<tr><th>WIB</th><td>${esc(d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }))}</td></tr>
<tr><th>Unix (detik)</th><td><code>${Math.floor(ms / 1000)}</code></td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'waktudunia' || cmd === 'worldclock') {
      const zones = [
        ['WIB (Jakarta)', 'Asia/Jakarta'], ['WITA (Makassar)', 'Asia/Makassar'],
        ['WIT (Jayapura)', 'Asia/Jayapura'], ['UTC', 'UTC'],
        ['London', 'Europe/London'], ['Tokyo', 'Asia/Tokyo'], ['New York', 'America/New_York']
      ]
      const rows = zones.map(([name, z]) => {
        try { return `<tr><th>${esc(name)}</th><td>${esc(new Date().toLocaleString('id-ID', { timeZone: z, hour12: false }))}</td></tr>` }
        catch { return '' }
      }).join('')
      return sendHtml(ctx, `<h2>🌍 Waktu Dunia</h2><table bordered striped>${rows}</table>`, { title: cmd })
    }

    if (cmd === 'hitung-faktorial' || cmd === 'faktorial') {
      const n = parseInt(rawInlineArg(ctx), 10)
      if (!Number.isFinite(n) || n < 0 || n > 200) return send(ctx, 'Masukkan bilangan bulat 0–200.')
      let r = 1n
      for (let i = 2n; i <= BigInt(n); i++) r *= i
      return sendHtml(ctx, `<h2>❗ Faktorial ${n}!</h2>${copyBlock(`${n}!`, String(r))}`, { title: cmd })
    }

    if (cmd === 'hitung-fibonacci' || cmd === 'fibonacci') {
      const n = parseInt(rawInlineArg(ctx), 10) || 10
      if (n < 1 || n > 120) return send(ctx, 'Masukkan jumlah suku 1–120.')
      const arr = [0n, 1n]
      for (let i = 2; i < n; i++) arr.push(arr[i - 1] + arr[i - 2])
      return sendHtml(ctx, `<h2>🌀 Fibonacci (${n} suku)</h2>${copyBlock('Deret', arr.slice(0, n).map(String).join(', '))}`, { title: cmd })
    }

    // ===== REMINDERS (in-memory) =====
    if (cmd === 'ingatkan') {
      const m = rawInlineArg(ctx).match(/^(\S+)\s+([\s\S]{1,350})$/)
      if (!m) return sendHtml(ctx, `<h2>⏰ Ingatkan</h2>${copyBlock('Contoh', `${prefix}ingatkan 10m minum air`)}${copyBlock('Kelola', `${prefix}listingat • ${prefix}delingat <id>`)}`, { title: cmd })
      const ms = parseDurationMs(m[1])
      if (ms < 1000 || ms > 24 * 3_600_000) return send(ctx, 'Durasi harus 1 detik sampai 24 jam (contoh: 30s, 10m, 2h).')
      const oKey = ownerKey(ctx)
      if (!reminderStore.has(oKey)) reminderStore.set(oKey, new Map())
      const map = reminderStore.get(oKey)
      const id = randomBytes(3).toString('hex')
      const text = m[2].trim()
      const chatId = ctx.msg.chat.id
      const replyTo = ctx.msg.id
      const dueAt = Date.now() + ms
      const timer = setTimeout(() => {
        map.delete(id)
        ctx.client.sendText(chatId, `⏰ PENGINGAT #${id}\n\n${text}`, { replyTo }).catch(() => {})
      }, ms)
      if (typeof timer.unref === 'function') timer.unref()
      map.set(id, { id, text, dueAt, timer })
      return sendHtml(ctx, `<h2>⏰ Pengingat Disimpan</h2>
<table bordered striped>
<tr><th>ID</th><td><code>${id}</code></td></tr>
<tr><th>Pesan</th><td>${esc(text)}</td></tr>
<tr><th>Waktu (WIB)</th><td>${esc(new Date(dueAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }))}</td></tr>
</table>
<p><i>Catatan: pengingat tersimpan di memori (hilang jika bot restart).</i></p>`, { title: cmd })
    }

    if (cmd === 'listingat') {
      const map = reminderStore.get(ownerKey(ctx))
      if (!map || !map.size) return send(ctx, '📭 Belum ada pengingat aktif.')
      const rows = [...map.values()].map((r) => `<tr><th><code>${r.id}</code></th><td>${esc(r.text.slice(0, 60))} <i>(${esc(new Date(r.dueAt).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' }))})</i></td></tr>`).join('')
      return sendHtml(ctx, `<h2>📋 Daftar Pengingat (${map.size})</h2><table bordered striped>${rows}</table>`, { title: cmd })
    }

    if (cmd === 'delingat') {
      const id = rawInlineArg(ctx).trim().toLowerCase()
      const map = reminderStore.get(ownerKey(ctx))
      if (!id || !map?.has(id)) return send(ctx, `ID tidak ditemukan. Cek daftar lewat ${prefix}listingat`)
      clearTimeout(map.get(id).timer)
      map.delete(id)
      return send(ctx, `✅ Pengingat #${id} dihapus.`)
    }

    // ===== INFO LOKAL (NIK PARSER, CEKPLAT) =====
    if (cmd === 'nikparser') {
      const nik = (await resolveInput(ctx, 40)).replace(/\D/g, '')
      if (!/^\d{16}$/.test(nik)) {
        return sendHtml(ctx, `<h2>🪪 NIK Parser</h2>${copyBlock('Contoh', `${prefix}nikparser 3578010101000001`)}<p>Masukkan 16 digit angka NIK.</p>`, { title: cmd })
      }
      const provCode = nik.slice(0, 2)
      let dd = parseInt(nik.slice(6, 8), 10)
      const mm = parseInt(nik.slice(8, 10), 10)
      const yy = parseInt(nik.slice(10, 12), 10)
      const gender = dd > 40 ? 'Perempuan' : 'Laki-laki'
      if (dd > 40) dd -= 40
      const fullYear = yy <= (new Date().getFullYear() % 100) ? 2000 + yy : 1900 + yy
      const dateOk = dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12
      return sendHtml(ctx, `<h2>🪪 Struktur NIK (Lokal)</h2>
<table bordered striped>
<tr><th>NIK</th><td><code>${nik}</code></td></tr>
<tr><th>Provinsi</th><td>${esc(PROVINSI_ID[provCode] || 'Tidak dikenal')} (kode ${provCode})</td></tr>
<tr><th>Kode Kab/Kota</th><td><code>${nik.slice(0, 4)}</code></td></tr>
<tr><th>Kode Kec.</th><td><code>${nik.slice(0, 6)}</code></td></tr>
<tr><th>Jenis Kelamin</th><td>${gender}</td></tr>
<tr><th>Tanggal Lahir</th><td>${dateOk ? `${String(dd).padStart(2, '0')}-${String(mm).padStart(2, '0')}-${fullYear}` : 'Format tanggal tidak valid'}</td></tr>
<tr><th>No. Urut</th><td><code>${nik.slice(12, 16)}</code></td></tr>
</table>
<p><i>Hanya membaca struktur kode wilayah lokal — bukan verifikasi Dukcapil/identitas resmi.</i></p>`, { title: cmd })
    }

    if (cmd === 'cekplat') {
      const raw = rawInlineArg(ctx).toUpperCase().replace(/[^A-Z0-9\s]/g, '').trim()
      if (!raw) return sendHtml(ctx, `<h2>🚗 Cek Plat Nomor</h2>${copyBlock('Contoh', `${prefix}cekplat L 1234 AB`)}${copyBlock('Kode saja', `${prefix}cekplat AG`)}`, { title: cmd })
      const letters = (raw.match(/^[A-Z]{1,2}/) || [''])[0]
      const info = PLAT_ID[letters]
      if (!info) return send(ctx, `Kode wilayah "${letters || raw}" tidak ada di tabel umum (kode daerah baru pemekaran bisa berbeda).`)
      return sendHtml(ctx, `<h2>🚗 Kode Plat ${esc(letters)}</h2>
<table bordered striped>
<tr><th>Input</th><td><code>${esc(raw)}</code></td></tr>
<tr><th>Wilayah Umum</th><td>${esc(info)}</td></tr>
</table>
<p><i>Berdasarkan kode wilayah umum; bukan cek pajak/kepemilikan kendaraan.</i></p>`, { title: cmd })
    }

    // ===== WEB / API PUBLIK =====
    if (cmd === 'kurs') {
      const p = rawInlineArg(ctx).toUpperCase().split(/\s+/).filter(Boolean)
      const amount = p.length >= 2 && Number.isFinite(Number(p[0].replace(',', '.'))) ? Number(p[0].replace(',', '.')) : 0
      const from = amount ? (p[1] || 'USD') : 'USD'
      const to = amount ? (p[2] || 'IDR') : ''
      const r = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`, { signal: AbortSignal.timeout(12000) })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const rates = (await r.json())?.rates || {}
      if (amount && to) {
        if (rates[to] == null) throw new Error(`Mata uang tujuan "${to}" tidak ditemukan.`)
        return sendHtml(ctx, `<h2>💱 Konversi Kurs</h2>
<table bordered striped>
<tr><th>Asal</th><td>${amount.toLocaleString('en-US')} ${esc(from)}</td></tr>
<tr><th>Hasil</th><td><b>${(amount * Number(rates[to])).toLocaleString('id-ID', { maximumFractionDigits: 4 })} ${esc(to)}</b></td></tr>
<tr><th>Rate</th><td>1 ${esc(from)} = ${Number(rates[to]).toLocaleString('en-US', { maximumFractionDigits: 6 })} ${esc(to)}</td></tr>
</table>
<p><i>Sumber: open.er-api.com</i></p>`, { title: 'Kurs' })
      }
      const rows = ['IDR', 'EUR', 'SGD', 'JPY', 'GBP', 'AUD', 'SAR', 'CNY', 'MYR']
        .map((c) => `<tr><th>${c}</th><td>${rates[c] != null ? Number(rates[c]).toLocaleString('en-US', { maximumFractionDigits: 4 }) : '-'}</td></tr>`).join('')
      return sendHtml(ctx, `<h2>💱 Kurs (base USD)</h2><table bordered striped>${rows}</table><p><i>Tip: <code>${esc(prefix)}kurs 100 USD IDR</code> • open.er-api.com</i></p>`, { title: 'Kurs' })
    }

    if (cmd === 'cuaca') {
      const city = await resolveInput(ctx, 100)
      if (!city) return sendHtml(ctx, `<h2>🌦️ Cuaca</h2>${copyBlock('Contoh', `${prefix}cuaca Surabaya`)}`, { title: 'Cuaca' })
      const r = await fetch('https://wttr.in/' + encodeURIComponent(city) + '?format=j1', {
        headers: { 'User-Agent': 'CelineUserbot/1.0' }, signal: AbortSignal.timeout(15000)
      })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const j = await r.json()
      const cur = j?.current_condition?.[0]
      if (!cur) throw new Error('Data cuaca tidak ditemukan.')
      const area = j?.nearest_area?.[0]?.areaName?.[0]?.value || city
      return sendHtml(ctx, `<h2>🌦️ Cuaca ${esc(area)}</h2>
<table bordered striped>
<tr><th>Suhu</th><td><b>${esc(cur.temp_C)}°C</b> (terasa ${esc(cur.FeelsLikeC)}°C)</td></tr>
<tr><th>Kondisi</th><td>${esc(cur.weatherDesc?.[0]?.value || '-')}</td></tr>
<tr><th>Kelembapan</th><td>${esc(cur.humidity)}%</td></tr>
<tr><th>Angin</th><td>${esc(cur.windspeedKmph)} km/j</td></tr>
</table>`, { title: 'Cuaca' })
    }

    if (cmd === 'kodepos') {
      const q = rawInlineArg(ctx)
      if (!q) return sendHtml(ctx, `<h2>📮 Kode Pos</h2>${copyBlock('Contoh', `${prefix}kodepos Cibubur`)}`, { title: cmd })
      const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
        q: q + ', Indonesia', format: 'jsonv2', addressdetails: '1', limit: '5', countrycodes: 'id'
      })
      const r = await fetch(url, {
        headers: { 'User-Agent': process.env.OSINT_QRIS_USER_AGENT || 'VeyraUbot/1.0' },
        signal: AbortSignal.timeout(12000)
      })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const list = await r.json()
      if (!Array.isArray(list) || !list.length) throw new Error('Lokasi tidak ditemukan.')
      const rows = list.map((x) => `<tr><th><code>${esc(x.address?.postcode || '-')}</code></th><td>${esc(String(x.display_name || '-').slice(0, 75))}</td></tr>`).join('')
      return sendHtml(ctx, `<h2>📮 Kode Pos: ${esc(q)}</h2><table bordered striped>${rows}</table><p><i>Sumber: OpenStreetMap Nominatim</i></p>`, { title: cmd })
    }

    if (cmd === 'gethtml' || cmd === 'cekmeta') {
      const rawUrl = rawInlineArg(ctx).split(/\s+/)[0]
      if (!rawUrl) return sendHtml(ctx, `<h2>🌐 ${esc(cmd)}</h2>${copyBlock('Contoh', `${prefix}${cmd} https://example.com`)}`, { title: cmd })
      const u = await assertPublicHttpUrl(rawUrl)
      const res = await fetch(u.toString(), {
        headers: { 'User-Agent': 'VeyraUserbot/1.0' }, redirect: 'follow', signal: AbortSignal.timeout(15000)
      })
      const html = (await res.text()).slice(0, 300_000)
      if (cmd === 'gethtml') {
        const buf = Buffer.from(html, 'utf8')
        return sendDocBuffer(ctx, buf, `${u.hostname}.html`, 'text/html', `🌐 ${u.toString()} • HTTP ${res.status} (${buf.length} byte)`)
      }
      const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '-').replace(/\s+/g, ' ').trim()
      const desc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1] ||
        html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i)?.[1] || '-'
      const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i)?.[1] || '-'
      const ogImg = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/i)?.[1] || '-'
      return sendHtml(ctx, `<h2>🏷️ Meta Web</h2>
<table bordered striped>
<tr><th>URL</th><td><code>${esc(res.url || u.toString())}</code></td></tr>
<tr><th>Status</th><td>HTTP ${res.status}</td></tr>
<tr><th>Title</th><td>${esc(title.slice(0, 140))}</td></tr>
<tr><th>Description</th><td>${esc(desc.slice(0, 220))}</td></tr>
<tr><th>OG Title</th><td>${esc(ogTitle.slice(0, 140))}</td></tr>
<tr><th>OG Image</th><td><code>${esc(ogImg.slice(0, 160))}</code></td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'phisingataubukan') {
      const rawUrl = (await resolveInput(ctx, 500)).split(/\s+/)[0]
      if (!rawUrl) return sendHtml(ctx, `<h2>🛡️ Cek Risiko URL</h2>${copyBlock('Contoh', `${prefix}phisingataubukan https://example.com`)}`, { title: cmd })
      let u
      try { u = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : 'https://' + rawUrl) }
      catch { return send(ctx, '❌ URL tidak valid.') }
      const host = u.hostname.toLowerCase()
      const flags = []
      let score = 0
      if (u.protocol !== 'https:') { score += 20; flags.push('Tidak memakai HTTPS') }
      if (net.isIP(host)) { score += 35; flags.push('Menggunakan alamat IP langsung') }
      if (host.includes('xn--')) { score += 30; flags.push('Domain punycode (rawan homograf)') }
      if (rawUrl.includes('@')) { score += 30; flags.push('Terdapat karakter "@" di URL') }
      if (host.split('.').length >= 4) { score += 15; flags.push('Subdomain bertingkat (>=4 bagian)') }
      if (/\.(zip|mov|tk|ml|ga|cf|gq|click|top|xyz|icu|rest)$/i.test(host)) { score += 15; flags.push('TLD sering dipakai spam/phishing') }
      if (/(bit\.ly|tinyurl\.com|t\.co|s\.id|cutt\.ly|rb\.gy)/i.test(host)) { score += 15; flags.push('Link shortener (tujuan akhir tersembunyi)') }
      if (/(login|verify|secure|update|bonus|gratis|dana|bca|bri|mandiri|shopee|ovo|gopay)/i.test(u.href) &&
        !/\.(go\.id|co\.id|bankmandiri\.co\.id|bca\.co\.id|bri\.co\.id|dana\.id|shopee\.co\.id)$/.test(host)) {
        score += 20; flags.push('Kata sensitif brand/login pada domain non-resmi')
      }
      const level = score >= 50 ? '🔴 TINGGI (Waspada)' : score >= 25 ? '🟡 SEDANG (Periksa Teliti)' : '🟢 RENDAH (Indikator Aman)'
      return sendHtml(ctx, `<h2>🛡️ Analisis Heuristik URL</h2>
<table bordered striped>
<tr><th>Host</th><td><code>${esc(host)}</code></td></tr>
<tr><th>Skor Risiko</th><td><b>${score}/100 — ${level}</b></td></tr>
<tr><th>Temuan</th><td>${flags.length ? flags.map((f) => '• ' + esc(f)).join('<br>') : 'Tidak ada indikator risiko dasar.'}</td></tr>
</table>
<p><i>Hanya analisis heuristik lokal — bukan jaminan keamanan absolut.</i></p>`, { title: cmd })
    }

    // ===== LOCAL MEDIA (sharp / qris-emv / Code-128 / PDF / ZIP) =====
    if (cmd === 'asciiart') {
      const txt = await resolveInput(ctx, 20)
      if (!txt) return sendHtml(ctx, `<h2>🔤 ASCII Art</h2>${copyBlock('Contoh', `${prefix}asciiart VEYRA`)}`, { title: cmd })
      return sendHtml(ctx, `<h2>🔤 ASCII Art</h2><pre>${esc(renderAsciiBanner(txt))}</pre>`, { title: cmd })
    }

    if (cmd === 'barcode') {
      const txt = await resolveInput(ctx, 60)
      if (!txt) return sendHtml(ctx, `<h2>📊 Barcode Code-128</h2>${copyBlock('Contoh', `${prefix}barcode VEYRA-2026`)}`, { title: cmd })
      const { default: sharp } = await import('sharp')
      const png = await sharp(Buffer.from(code128BSvg(txt), 'utf8')).png().toBuffer()
      return sendPhotoBuffer(ctx, png, 'barcode.png', `📊 Barcode: ${txt}`)
    }

    if (cmd === 'icon') {
      const raw = await resolveInput(ctx, 30)
      if (!raw) return sendHtml(ctx, `<h2>🎨 Icon Monogram</h2>${copyBlock('Contoh', `${prefix}icon VR #7c3aed`)}`, { title: cmd })
      const parts = raw.split(/\s+/)
      const label = parts[0].slice(0, 3).toUpperCase()
      const color = /^#[0-9a-f]{6}$/i.test(parts[1] || '') ? parts[1] : '#2563eb'
      const { default: sharp } = await import('sharp')
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" rx="112" fill="${color}"/><text x="256" y="295" text-anchor="middle" font-family="DejaVu Sans,Arial,sans-serif" font-weight="bold" font-size="180" fill="#fff">${esc(label)}</text></svg>`
      const png = await sharp(Buffer.from(svg, 'utf8')).png().toBuffer()
      return sendPhotoBuffer(ctx, png, 'icon.png', `🎨 Icon: ${label}`)
    }

    if (cmd === 'carbon') {
      const code = await resolveInput(ctx, 2000)
      if (!code) return sendHtml(ctx, `<h2>💻 Carbon Code</h2>${copyBlock('Contoh', `${prefix}carbon console.log("Halo Veyra!")`)}`, { title: cmd })
      const { default: sharp } = await import('sharp')
      const lines = code.split(/\r?\n/).slice(0, 28)
      const w = Math.min(1280, Math.max(600, Math.max(20, ...lines.map((l) => l.length)) * 11 + 120))
      const h = Math.max(220, lines.length * 26 + 130)
      const textEls = lines.map((l, i) => `<text x="56" y="${108 + i * 26}" font-family="DejaVu Sans Mono,monospace" font-size="17" fill="#e2e8f0">${esc(l.slice(0, 100))}</text>`).join('')
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e293b"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs>
<rect width="100%" height="100%" fill="url(#bg)"/>
<rect x="28" y="28" width="${w - 56}" height="${h - 56}" rx="16" fill="#0b1120" stroke="#334155" stroke-width="2"/>
<circle cx="58" cy="58" r="7" fill="#ef4444"/><circle cx="82" cy="58" r="7" fill="#f59e0b"/><circle cx="106" cy="58" r="7" fill="#10b981"/>
${textEls}
</svg>`
      const png = await sharp(Buffer.from(svg, 'utf8')).png().toBuffer()
      return sendPhotoBuffer(ctx, png, 'carbon.png', '💻 Carbon Code Card')
    }

    if (cmd === 'qrcustom' || cmd === 'qrpro' || cmd === 'txt2qr') {
      const raw = rawInlineArg(ctx)
      if (!raw) return sendHtml(ctx, `<h2>📷 ${esc(cmd)}</h2>${copyBlock('Contoh', `${prefix}${cmd} https://example.com`)}${copyBlock('Warna', `${prefix}${cmd} halo dunia | #1d4ed8 | #ffffff`)}`, { title: cmd })
      const [val, darkRaw, lightRaw] = raw.split('|').map((x) => x.trim())
      if (!val || val.length > 800) return send(ctx, 'Teks QR wajib 1–800 karakter.')
      const dark = (darkRaw || '').replace('#', '').replace(/[^0-9a-f]/gi, '').slice(0, 6) || '000000'
      const light = (lightRaw || '').replace('#', '').replace(/[^0-9a-f]/gi, '').slice(0, 6) || 'ffffff'
      const url = `https://quickchart.io/qr?size=500&margin=2&dark=${dark}&light=${light}&text=${encodeURIComponent(val)}`
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const buf = Buffer.from(await res.arrayBuffer())
        if (buf.length < 100) throw new Error('Respons QR kosong')
        return sendPhotoBuffer(ctx, buf, 'qrcode.png', `📷 QR: ${val.slice(0, 200)}`)
      } catch {
        const { generateQrPngBuffer } = await import('../core/helpers/qris-emv.js')
        const buf = await generateQrPngBuffer(val, 260)
        return sendPhotoBuffer(ctx, buf, 'qrcode.png', `📷 QR (fallback): ${val.slice(0, 200)}`)
      }
    }

    if (cmd === 'qrisgen') {
      const qrisMod = await import('../core/helpers/qris-emv.js')
      const raw = rawInlineArg(ctx)
      const replied = await getReplyMsg(ctx)
      let payload = ''
      let amount = 0
      if (replied && isImageMsg(replied)) {
        const buf = await downloadMediaBuffer(ctx, replied, 12 * 1024 * 1024)
        payload = await qrisMod.readQrFromImageBuffer(buf)
        amount = qrisMod.parseAmountToken(raw)
      } else {
        const parts = raw.split(/\s+/).filter(Boolean)
        if (parts.length >= 2) {
          amount = qrisMod.parseAmountToken(parts[parts.length - 1])
          payload = parts.slice(0, -1).join(' ')
        }
      }
      if (!payload || !amount) {
        return sendHtml(ctx, `<h2>💳 QRIS Dinamis</h2><p>1) Reply foto QRIS statis lalu ketik <code>${esc(prefix)}qrisgen 25000</code><br>2) Atau: <code>${esc(prefix)}qrisgen &lt;payload_qris&gt; 25000</code></p>`, { title: cmd })
      }
      const check = qrisMod.validateQrisStatic(payload)
      if (!check.ok) throw new Error(check.error)
      const dyn = qrisMod.toDynamicQris(check.payload, amount)
      const png = await qrisMod.generateQrPngBuffer(dyn, 280)
      return sendPhotoBuffer(ctx, png, 'qris-dinamis.png', `💳 QRIS Dinamis • ${check.merchantName}\nNominal: ${qrisMod.formatRp(amount)}`)
    }

    if (cmd === 'emojitoimage') {
      const raw = rawInlineArg(ctx).trim()
      if (!raw) return sendHtml(ctx, `<h2>😀 Emoji to Image</h2>${copyBlock('Contoh', `${prefix}emojitoimage 🔥`)}`, { title: cmd })
      const codepoints = [...raw].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-')
      const url = `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/${codepoints}.svg`
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) })
      if (!res.ok) throw new Error('Emoji tidak ditemukan di Twemoji CDN.')
      const { default: sharp } = await import('sharp')
      const png = await sharp(Buffer.from(await res.arrayBuffer()), { density: 300 }).resize(512, 512).png().toBuffer()
      return sendPhotoBuffer(ctx, png, 'emoji.png', `😀 Emoji: ${raw}`)
    }

    if (cmd === 'cekpixel') {
      const target = await getTargetMediaMsg(ctx, true)
      if (!target) return send(ctx, `Reply foto/gambar lalu ketik ${prefix}cekpixel`)
      const buf = await downloadMediaBuffer(ctx, target, 20 * 1024 * 1024)
      const { default: sharp } = await import('sharp')
      const metaImg = await sharp(buf).metadata()
      const mp = ((metaImg.width || 0) * (metaImg.height || 0) / 1e6).toFixed(2)
      return sendHtml(ctx, `<h2>🖼️ Info Piksel Gambar</h2>
<table bordered striped>
<tr><th>Resolusi</th><td><b>${metaImg.width} × ${metaImg.height} px</b> (${mp} MP)</td></tr>
<tr><th>Format</th><td>${esc(metaImg.format || '-')}</td></tr>
<tr><th>Color Space</th><td>${esc(metaImg.space || '-')}</td></tr>
<tr><th>Channel / Alpha</th><td>${esc(metaImg.channels || '-')} / ${metaImg.hasAlpha ? 'Ya' : 'Tidak'}</td></tr>
<tr><th>Density</th><td>${metaImg.density ? `${metaImg.density} DPI` : '-'}</td></tr>
<tr><th>Ukuran File</th><td>${(buf.length / 1024).toFixed(1)} KB</td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'palette') {
      const target = await getTargetMediaMsg(ctx, true)
      if (!target) return send(ctx, `Reply foto/gambar lalu ketik ${prefix}palette`)
      const buf = await downloadMediaBuffer(ctx, target, 20 * 1024 * 1024)
      const { default: sharp } = await import('sharp')
      const { data, info } = await sharp(buf).resize(48, 48, { fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      const bins = new Map()
      for (let i = 0; i < data.length; i += info.channels) {
        const r = Math.min(255, Math.round(data[i] / 32) * 32)
        const g = Math.min(255, Math.round(data[i + 1] / 32) * 32)
        const b = Math.min(255, Math.round(data[i + 2] / 32) * 32)
        const hex = '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()
        bins.set(hex, (bins.get(hex) || 0) + 1)
      }
      const totalPx = data.length / info.channels
      const rows = [...bins.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
        .map(([hex, cnt]) => `<tr><th><code>${hex}</code></th><td>${((cnt / totalPx) * 100).toFixed(1)}%</td></tr>`).join('')
      return sendHtml(ctx, `<h2>🎨 Palet Warna Dominan</h2><table bordered striped>${rows}</table>`, { title: cmd })
    }

    if (cmd === 'imagetoasci') {
      const target = await getTargetMediaMsg(ctx, true)
      if (!target) return send(ctx, `Reply foto/gambar lalu ketik ${prefix}imagetoasci [lebar]`)
      const width = Math.min(60, Math.max(16, parseInt(rawInlineArg(ctx), 10) || 40))
      const buf = await downloadMediaBuffer(ctx, target, 15 * 1024 * 1024)
      const { default: sharp } = await import('sharp')
      const ramp = '@%#*+=-:. '
      const { data, info } = await sharp(buf).grayscale().resize(width, Math.max(10, Math.round(width * 0.55)), { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true })
      let out = ''
      for (let y = 0; y < info.height; y++) {
        for (let x = 0; x < info.width; x++) {
          out += ramp[Math.min(ramp.length - 1, Math.floor((data[y * info.width + x] / 256) * ramp.length))]
        }
        out += '\n'
      }
      return sendHtml(ctx, `<h2>🖼️ Image to ASCII</h2><pre>${esc(out)}</pre>`, { title: cmd })
    }

    if (cmd === 'stripmeta') {
      const target = await getTargetMediaMsg(ctx, true)
      if (!target) return send(ctx, `Reply foto/gambar lalu ketik ${prefix}stripmeta`)
      const buf = await downloadMediaBuffer(ctx, target, 20 * 1024 * 1024)
      const { default: sharp } = await import('sharp')
      const clean = await sharp(buf).rotate().jpeg({ quality: 92 }).toBuffer()
      return sendPhotoBuffer(ctx, clean, 'clean.jpg', `🧹 Metadata dibersihkan (${(buf.length / 1024).toFixed(1)} KB → ${(clean.length / 1024).toFixed(1)} KB)`)
    }

    if (cmd === 'toblur') {
      const target = await getTargetMediaMsg(ctx, true)
      if (!target) return send(ctx, `Reply foto/gambar lalu ketik ${prefix}toblur [1-50]`)
      const sigma = Math.min(50, Math.max(1, Number(rawInlineArg(ctx)) || 12))
      const buf = await downloadMediaBuffer(ctx, target, 20 * 1024 * 1024)
      const { default: sharp } = await import('sharp')
      const out = await sharp(buf).rotate().blur(sigma).jpeg({ quality: 90 }).toBuffer()
      return sendPhotoBuffer(ctx, out, 'blur.jpg', `🌫️ Blur (sigma ${sigma})`)
    }

    if (cmd === 'imagejpg' || cmd === 'toimg') {
      const target = await getTargetMediaMsg(ctx, true)
      if (!target) return send(ctx, `Reply foto/stiker statis/gambar lalu ketik ${prefix}${cmd}`)
      const mime = String(target.media.mimeType || target.media.fileMime || '').toLowerCase()
      const fn = String(target.media.fileName || '').toLowerCase()
      if (mime.includes('tgs') || mime.includes('webm') || fn.endsWith('.tgs') || fn.endsWith('.webm')) {
        return send(ctx, 'Stiker animasi (.tgs/.webm) belum didukung langsung oleh Sharp. Gunakan stiker statis.')
      }
      const buf = await downloadMediaBuffer(ctx, target, 20 * 1024 * 1024)
      const { default: sharp } = await import('sharp')
      const out = cmd === 'toimg'
        ? await sharp(buf).png().toBuffer()
        : await sharp(buf).rotate().flatten({ background: '#ffffff' }).jpeg({ quality: 92 }).toBuffer()
      return sendPhotoBuffer(ctx, out, cmd === 'toimg' ? 'image.png' : 'image.jpg', `✅ Berhasil dikonversi (${cmd === 'toimg' ? 'PNG' : 'JPEG'}).`)
    }

    if (cmd === 'watermark') {
      const target = await getTargetMediaMsg(ctx, true)
      const wm = rawInlineArg(ctx) || 'Veyra Userbot'
      if (!target) return send(ctx, `Reply foto lalu ketik ${prefix}watermark <teks>`)
      const buf = await downloadMediaBuffer(ctx, target, 20 * 1024 * 1024)
      const { default: sharp } = await import('sharp')
      const base = sharp(buf).rotate()
      const metaImg = await base.metadata()
      const w = metaImg.width || 800
      const h = metaImg.height || 800
      const fsPx = Math.max(16, Math.round(Math.min(w, h) * 0.045))
      const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="${w - 24}" y="${h - 24}" text-anchor="end" font-family="DejaVu Sans,Arial,sans-serif" font-weight="bold" font-size="${fsPx}" fill="rgba(255,255,255,0.72)" stroke="rgba(0,0,0,0.45)" stroke-width="1">${esc(wm.slice(0, 48))}</text></svg>`, 'utf8')
      const out = await base.composite([{ input: overlay, top: 0, left: 0 }]).jpeg({ quality: 90 }).toBuffer()
      return sendPhotoBuffer(ctx, out, 'watermarked.jpg', `💧 Watermark: ${wm.slice(0, 48)}`)
    }

    if (cmd === 'kompres') {
      const target = await getTargetMediaMsg(ctx, true)
      if (!target) return send(ctx, `Reply foto lalu ketik ${prefix}kompres [kualitas 15-85]`)
      const q = Math.min(85, Math.max(15, parseInt(rawInlineArg(ctx), 10) || 55))
      const buf = await downloadMediaBuffer(ctx, target, 20 * 1024 * 1024)
      const { default: sharp } = await import('sharp')
      const out = await sharp(buf).rotate().jpeg({ quality: q, mozjpeg: true }).toBuffer()
      const saved = buf.length > 0 ? ((1 - out.length / buf.length) * 100).toFixed(1) : '0.0'
      return sendPhotoBuffer(ctx, out, 'compressed.jpg', `📦 Kompres q=${q}: ${(buf.length / 1024).toFixed(1)} KB → ${(out.length / 1024).toFixed(1)} KB (${saved}%)`)
    }

    if (cmd === 'img2pdf') {
      const target = await getTargetMediaMsg(ctx, true)
      if (!target) return send(ctx, `Reply foto/gambar lalu ketik ${prefix}img2pdf`)
      const buf = await downloadMediaBuffer(ctx, target, 20 * 1024 * 1024)
      const { default: sharp } = await import('sharp')
      const { data: jpg, info } = await sharp(buf).rotate().flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toBuffer({ resolveWithObject: true })
      const pdf = jpegToPdfBuffer(jpg, info.width || 800, info.height || 600)
      return sendDocBuffer(ctx, pdf, 'image.pdf', 'application/pdf', `📄 PDF dibuat (${info.width}×${info.height} px • ${(pdf.length / 1024).toFixed(1)} KB)`)
    }

    if (cmd === 'zipfile') {
      const target = await getTargetMediaMsg(ctx, false)
      const fileName = rawInlineArg(ctx).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60)
      if (target?.media) {
        const buf = await downloadMediaBuffer(ctx, target, 12 * 1024 * 1024)
        const innerName = String(target.media.fileName || (isImageMsg(target) ? 'image.jpg' : 'file.bin'))
        const zipBuf = createSingleFileZip(innerName, buf)
        const outName = (fileName || innerName.replace(/\.[^.]+$/, '') || 'archive') + '.zip'
        return sendDocBuffer(ctx, zipBuf, outName, 'application/zip', `🗜️ ZIP dibuat: ${innerName} (${(zipBuf.length / 1024).toFixed(1)} KB)`)
      }
      const txt = await resolveInput(ctx, 3500)
      if (!txt) return send(ctx, `Reply file/foto/teks atau ketik ${prefix}zipfile <teks>`)
      const zipBuf = createSingleFileZip('teks.txt', Buffer.from(txt, 'utf8'))
      return sendDocBuffer(ctx, zipBuf, 'teks.zip', 'application/zip', `🗜️ ZIP berisi teks.txt (${zipBuf.length} byte)`)
    }

    return send(ctx, `Tool "${cmd}" tidak ditemukan. Ketik ${prefix}elytools`)
  } catch (e) {
    return send(ctx, '❌ ' + String(e?.message || e || 'Terjadi kesalahan').slice(0, 220), { title: cmd || 'Error' })
  }
}
