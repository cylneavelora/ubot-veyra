import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'

/**
 * Elysia Tools → UBOT Veyra
 * Kategori: Elysia Tools
 * Rich Message + premium emoji + panduan native Telegram
 */
export const meta = { hidden: true, title: 'Elysia Tools Core', description: 'Internal tools core' }


const arg = (c) => String(c.rawArgs ?? c.args?.join?.(' ') ?? '').trim()
const limit = (s, n = 3500) => String(s || '').slice(0, n)
const esc = (s) => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const need = (s, ex='teks') => { if (!String(s||'').trim()) throw new Error('Masukkan ' + ex); return String(s).trim() }
const lines = (s) => need(s).split(/\r?\n/)
const words = (s) => need(s).match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []

async function send(ctx, text, opts = {}) {
  const body = String(text ?? '').slice(0, 3900)
  if (ctx.rich?.reply) {
    try {
      const title = opts.title || (ctx.command || 'Elysia Tools')
      const html = body.includes('<') && body.includes('>')
        ? body
        : `<h2>${ctx.rich.emoji?.('tools') || '🛠️'} ${esc(title)}</h2><blockquote>${esc(body).replace(/\n/g,'<br>')}</blockquote>`
      return await ctx.rich.reply(html, { title, description: opts.description || title })
    } catch {}
  }
  return ctx.client.sendText(ctx.msg.chat.id, body, { replyTo: ctx.msg.id })
}

async function sendHtml(ctx, html, opts = {}) {
  const body = String(html ?? '').slice(0, 3900)
  if (ctx.rich?.reply) {
    try {
      const title = opts.title || (ctx.command || 'Elysia Tools')
      const finalHtml = /<h[1-6][\s>]/i.test(body) ? body : `<h2>${ctx.rich.emoji?.('tools') || '🛠️'} ${esc(title)}</h2>${body}`
      return await ctx.rich.reply(finalHtml, { title, description: opts.description || title })
    } catch {}
  }
  return ctx.client.sendText(ctx.msg.chat.id, body, { replyTo: ctx.msg.id, parseMode: 'html' })
}

function copyBlock(label, value) {
  // Telegram-native copy-friendly: <code> / <pre>
  return `<p><b>${esc(label)}</b></p><pre>${esc(String(value))}</pre>`
}

// ===== Font maps =====
const MAP_BOLD = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map((c,i)=>{
  const lower='𝗮𝗯𝗰𝗱𝗲𝗳𝗴𝗵𝗶𝗷𝗸𝗹𝗺𝗻𝗼𝗽𝗾𝗿𝘀𝘁𝘂𝘃𝘄𝘅𝘆𝘇', upper='𝗔𝗕𝗖𝗗𝗘𝗙𝗚𝗛𝗜𝗝𝗞𝗟𝗠𝗡𝗢𝗣𝗤𝗥𝗦𝗧𝗨𝗩𝗪𝗫𝗬𝗭', num='𝟬𝟭𝟮𝟯𝟰𝟱𝟲𝟳𝟴𝟵'
  if (c>='a'&&c<='z') return [c, lower[c.charCodeAt(0)-97]]
  if (c>='A'&&c<='Z') return [c, upper[c.charCodeAt(0)-65]]
  if (c>='0'&&c<='9') return [c, num[c.charCodeAt(0)-48]]
  return [c,c]
}))
const MAP_ITALIC = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c,i)=>{
  const lower='𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻', upper='𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡'
  if (c>='a'&&c<='z') return [c, lower[c.charCodeAt(0)-97]]
  if (c>='A'&&c<='Z') return [c, upper[c.charCodeAt(0)-65]]
  return [c,c]
}))
const MAP_MONO = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map((c,i)=>{
  const lower='𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣', upper='𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉', num='𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿'
  if (c>='a'&&c<='z') return [c, lower[c.charCodeAt(0)-97]]
  if (c>='A'&&c<='Z') return [c, upper[c.charCodeAt(0)-65]]
  if (c>='0'&&c<='9') return [c, num[c.charCodeAt(0)-48]]
  return [c,c]
}))
const MAP_BUBBLE = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map((c,i)=>{
  const lower='ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ', upper='ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ', num='⓪①②③④⑤⑥⑦⑧⑨'
  if (c>='a'&&c<='z') return [c, lower[c.charCodeAt(0)-97]]
  if (c>='A'&&c<='Z') return [c, upper[c.charCodeAt(0)-65]]
  if (c>='0'&&c<='9') return [c, num[c.charCodeAt(0)-48]]
  return [c,c]
}))
const MAP_SCRIPT = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c,i)=>{
  const lower='𝒶𝒷𝒸𝒹𝑒𝒻𝑔𝒽𝒾𝒿𝓀𝓁𝓂𝓃𝑜𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏', upper='𝒜𝐵𝒞𝒟𝐸𝐹𝒢𝐻𝐼𝒥𝒦𝐿𝑀𝒩𝒪𝒫𝒬𝑅𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵'
  if (c>='a'&&c<='z') return [c, lower[c.charCodeAt(0)-97]]
  if (c>='A'&&c<='Z') return [c, upper[c.charCodeAt(0)-65]]
  return [c,c]
}))
const mapFont = (s, map) => [...s].map(c => map[c] || c).join('')

const MORSE = {A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..','0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.','.':'.-.-.-',',':'--..--','?':'..--..','/':'-..-.',';':'-.-.-.','!':'-.-.--','@':'.--.-.',' ':'/'}
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k,v])=>[v,k]))

const TERBILANG_SAT = ['','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan','sepuluh','sebelas']
function terbilang(n) {
  n = Math.floor(Math.abs(Number(n)||0))
  if (n < 12) return TERBILANG_SAT[n]
  if (n < 20) return terbilang(n-10) + ' belas'
  if (n < 100) return terbilang(Math.floor(n/10)) + ' puluh' + (n%10? ' '+terbilang(n%10):'')
  if (n < 200) return 'seratus' + (n%100? ' '+terbilang(n%100):'')
  if (n < 1000) return terbilang(Math.floor(n/100)) + ' ratus' + (n%100? ' '+terbilang(n%100):'')
  if (n < 2000) return 'seribu' + (n%1000? ' '+terbilang(n%1000):'')
  if (n < 1e6) return terbilang(Math.floor(n/1000)) + ' ribu' + (n%1000? ' '+terbilang(n%1000):'')
  if (n < 1e9) return terbilang(Math.floor(n/1e6)) + ' juta' + (n%1e6? ' '+terbilang(n%1e6):'')
  return String(n)
}

// Simple pure transforms registry
const PURE = {
  uppercase: s => s.toUpperCase(),
  uppercasetext: s => s.toUpperCase(),
  lowercase: s => s.toLowerCase(),
  lowercasetext: s => s.toLowerCase(),
  titlecase: s => s.replace(/\w\S*/g, w => w[0].toUpperCase()+w.slice(1).toLowerCase()),
  'title-case': s => s.replace(/\w\S*/g, w => w[0].toUpperCase()+w.slice(1).toLowerCase()),
  capitalizewords: s => s.replace(/\w\S*/g, w => w[0].toUpperCase()+w.slice(1).toLowerCase()),
  uppercasefirst: s => s.charAt(0).toUpperCase()+s.slice(1),
  camelcase: s => s.trim().split(/[^a-zA-Z0-9]+/).filter(Boolean).map((w,i)=>i?w[0].toUpperCase()+w.slice(1).toLowerCase():w.toLowerCase()).join(''),
  snakecase: s => s.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,''),
  kebabcase: s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),
  balikteks: s => [...s].reverse().join(''),
  balikkata: s => s.split(/\s+/).reverse().join(' '),
  wordreverse: s => s.split(/\s+/).map(w=>[...w].reverse().join('')).join(' '),
  claptext: s => s.split(/\s+/).join(' 👏 '),
  mocktext: s => [...s].map((c,i)=>i%2?c.toUpperCase():c.toLowerCase()).join(''),
  spacetext: s => [...s].join(' '),
  addspaces: s => [...s].join(' '),
  trim: s => s.trim(),
  trimtext: s => s.trim(),
  trimlines: s => s.split(/\n/).map(l=>l.trim()).join('\n'),
  bersihspasi: s => s.replace(/\s+/g,' ').trim(),
  'bersih-spasi': s => s.replace(/\s+/g,' ').trim(),
  dedupe: s => [...new Set(s.split(/\n/))].join('\n'),
  sortlines: s => s.split(/\n/).sort((a,b)=>a.localeCompare(b,'id')).join('\n'),
  numberlines: s => s.split(/\n/).map((l,i)=>`${i+1}. ${l}`).join('\n'),
  reverseLines: s => s.split(/\n/).reverse().join('\n'),
  dashtospace: s => s.replace(/-/g,' '),
  underscoretospace: s => s.replace(/_/g,' '),
  onlyletter: s => s.replace(/[^a-zA-Z\s]/g,''),
  onlynumber: s => s.replace(/[^0-9]/g,''),
  extractnums: s => (s.match(/-?\d+(?:\.\d+)?/g)||[]).join('\n') || '(tidak ada angka)',
  extractemails: s => (s.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g)||[]).join('\n') || '(tidak ada email)',
  extracturls: s => (s.match(/https?:\/\/[^\s<>"']+/gi)||[]).join('\n') || '(tidak ada url)',
  countchars: s => String(s.length),
  countlines: s => String(s.split(/\n/).length),
  countvowel: s => String((s.match(/[aeiouAEIOU]/g)||[]).length),
  countconsonant: s => String((s.match(/[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/g)||[]).length),
  countemoji: s => String((s.match(/\p{Extended_Pictographic}/gu)||[]).length),
  hitungkata: s => String(s.trim().split(/\s+/).filter(Boolean).length),
  hitungchar: s => String(s.length),
  'hitunghuruf-vokal': s => String((s.match(/[aeiouAEIOU]/g)||[]).length),
  'hitunghuruf-konsonan': s => String((s.match(/[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/g)||[]).length),
  wordfreq: s => {
    const m = new Map()
    for (const w of words(s).map(x=>x.toLowerCase())) m.set(w,(m.get(w)||0)+1)
    return [...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([w,n])=>`${w}: ${n}`).join('\n')
  },
  charfreq: s => {
    const m = new Map()
    for (const c of s.replace(/\s/g,'')) m.set(c,(m.get(c)||0)+1)
    return [...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([c,n])=>`${c}: ${n}`).join('\n')
  },
  longestword: s => words(s).sort((a,b)=>b.length-a.length)[0] || '-',
  boldtext: s => mapFont(s, MAP_BOLD),
  fontbold: s => mapFont(s, MAP_BOLD),
  italictext: s => mapFont(s, MAP_ITALIC),
  fontitalic: s => mapFont(s, MAP_ITALIC),
  monotext: s => mapFont(s, MAP_MONO),
  fontmono: s => mapFont(s, MAP_MONO),
  fontbubble: s => mapFont(s, MAP_BUBBLE),
  fontscript: s => mapFont(s, MAP_SCRIPT),
  fontwide: s => [...s].join('　'),
  vaporwave: s => [...s].join('　').toUpperCase(),
  altcase: s => [...s].map((c,i)=>i%2?c.toUpperCase():c.toLowerCase()).join(''),
  leetspeak: s => s.replace(/[aA]/g,'4').replace(/[eE]/g,'3').replace(/[iI]/g,'1').replace(/[oO]/g,'0').replace(/[sS]/g,'5').replace(/[tT]/g,'7'),
  zalgo: s => {
    const marks = ['̍','̎','̄','̅','̿','̑','̆','̐','͒','͗','͑','̇','̈','̊','͂','̓','̈́','͊','͋','͌','̃','̂','̌','͐','̀','́','̋','̏','̒','̓','̔','̽','̉','ͣ','ͤ','ͥ','ͦ','ͧ','ͨ','ͩ','ͪ','ͫ','ͬ','ͭ','ͮ','ͯ']
    return [...s].map(c => c + (c.trim()? marks[randomInt(marks.length)]+marks[randomInt(marks.length)] : '')).join('')
  },
  strikethrough: s => [...s].map(c=>c+'\u0336').join(''),
  fancyunderline: s => [...s].map(c=>c+'\u0332').join(''),
  doubleword: s => s.split(/\s+/).map(w=>w+' '+w).join(' '),
  mirrorword: s => s.split(/\s+/).map(w=>w+[...w].reverse().join('')).join(' '),
  bulletpoints: s => s.split(/\n/).filter(Boolean).map(l=>'• '+l.replace(/^[-*•]\s*/,'')).join('\n'),
  arrowpoints: s => s.split(/\n/).filter(Boolean).map(l=>'➜ '+l.replace(/^[-*•➜]\s*/,'')).join('\n'),
  checkpoints: s => s.split(/\n/).filter(Boolean).map(l=>'✅ '+l.replace(/^[-*•✅]\s*/,'')).join('\n'),
  urlencode: s => encodeURIComponent(s),
  urldecode: s => { try { return decodeURIComponent(s) } catch { return 'URL decode gagal' } },
  hexencode: s => Buffer.from(s,'utf8').toString('hex'),
  hexdecode: s => { try { return Buffer.from(s.replace(/\s/g,''),'hex').toString('utf8') } catch { return 'Hex tidak valid' } },
  binaryencode: s => [...Buffer.from(s)].map(x=>x.toString(2).padStart(8,'0')).join(' '),
  binarydecode: s => { try { return Buffer.from(s.trim().split(/\s+/).map(b=>parseInt(b,2))).toString('utf8') } catch { return 'Binary tidak valid' } },
  text2biner: s => [...Buffer.from(s)].map(x=>x.toString(2).padStart(8,'0')).join(' '),
  biner2text: s => { try { return Buffer.from(s.trim().split(/\s+/).map(b=>parseInt(b,2))).toString('utf8') } catch { return 'Binary tidak valid' } },
  base64encode: s => Buffer.from(s,'utf8').toString('base64'),
  base64decode: s => { try { return Buffer.from(s,'base64').toString('utf8') } catch { return 'Base64 tidak valid' } },
  hashmd5: s => createHash('md5').update(s).digest('hex'),
  md5hash: s => createHash('md5').update(s).digest('hex'),
  hashsha256: s => createHash('sha256').update(s).digest('hex'),
  morseencode: s => [...s.toUpperCase()].map(c=>MORSE[c]||c).join(' '),
  morsedecode: s => s.trim().split(/\s+/).map(c=>MORSE_REV[c]||c).join(''),
  cekpalindrom: s => {
    const t = s.toLowerCase().replace(/[^a-z0-9]/g,'')
    return t && t === [...t].reverse().join('') ? '✅ Palindrom' : '❌ Bukan palindrom'
  },
  palindromecheck: s => PURE.cekpalindrom(s),
  anagramcheck: s => {
    const parts = s.split(/[|\s]+/).filter(Boolean)
    if (parts.length < 2) return 'Format: kata1 kata2'
    const norm = x => [...x.toLowerCase().replace(/[^a-z0-9]/g,'')].sort().join('')
    return norm(parts[0])===norm(parts[1]) ? '✅ Anagram' : '❌ Bukan anagram'
  },
  cekgenap: s => {
    const n = Number(s); if (!Number.isFinite(n)) return 'Masukkan angka'
    return n % 2 === 0 ? `✅ ${n} genap` : `✅ ${n} ganjil`
  },
  'cek-leap-year': s => {
    const y = parseInt(s,10); if (!y) return 'Masukkan tahun, contoh: 2024'
    const leap = (y%4===0 && y%100!==0) || y%400===0
    return leap ? `✅ ${y} tahun kabisat` : `❌ ${y} bukan tahun kabisat`
  },
  cekkabisat: s => PURE['cek-leap-year'](s),
  asciisum: s => String([...s].reduce((a,c)=>a+c.charCodeAt(0),0)),
  randomcase: s => [...s].map(c => randomInt(2)?c.toUpperCase():c.toLowerCase()).join(''),
  rot13: s => s.replace(/[a-zA-Z]/g, c => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode((c.charCodeAt(0)-base+13)%26+base)
  }),
}

// ALL names for menu (from Elysia tools folder)
export const ELYSIA_TOOLS_LIST = ['acak-pilihan', 'acakangka', 'acaknama', 'acakpassword', 'acakpin', 'acaktim', 'acakurutan', 'addspaces', 'afterread', 'aidetect', 'aiositehd', 'akunlama', 'altcase', 'anagramcheck', 'arrowpoints', 'asciiart', 'asciisum', 'bagikelompok', 'balikkata', 'balikteks', 'bandingkan-hp', 'barcode', 'base64', 'base64decode', 'base64encode', 'bersih-spasi', 'binarydecode', 'binaryencode', 'biner2text', 'boldtext', 'bulletpoints', 'bypass', 'caesarcipher', 'calc', 'camelcase', 'capitalizewords', 'capitalratio', 'carbon', 'cariloker', 'cek-leap-year', 'cekbio', 'cekbiofile', 'cekgenap', 'cekhosting', 'cekid', 'cekkabisat', 'cekmail', 'cekmeta', 'cekoperator', 'cekpalindrom', 'cekpixel', 'cekplat', 'cekresispx', 'cekvideo', 'cekwa', 'cekxl', 'charfreq', 'checkban', 'checkpoints', 'cjstoesm', 'claptext', 'clonesite', 'coinflip2', 'comalightcreativemotion', 'countchars', 'countconsonant', 'countdown', 'countemoji', 'countlines', 'countunique', 'countvowel', 'cuaca', 'd7eppeli-exploration', 'dashtospace', 'dedupe', 'delingat', 'delpp', 'dice20', 'doubleword', 'driveinfo', 'emojitoanimasi', 'emojitoimage', 'enc', 'encfile', 'english', 'esmtocjs', 'extractemails', 'extractnums', 'extracturls', 'faktaunik', 'fancyunderline', 'fetch', 'findreplace', 'fontbold', 'fontbolditalic', 'fontbubble', 'fontdouble', 'fontfraktur', 'fontitalic', 'fontmono', 'fontsans', 'fontscript', 'fontwide', 'formatteks', 'fotolive', 'gethtml', 'getlinkbio', 'getlinktree', 'getlynkid', 'getnumber', 'getpaste', 'getpp', 'getsw', 'getweb', 'harilibur', 'hashmd5', 'hd', 'hexdecode', 'hexencode', 'hitung-faktorial', 'hitung-fibonacci', 'hitung-gaji', 'hitungair', 'hitungangka', 'hitungbmi', 'hitungchar', 'hitunghuruf-konsonan', 'hitunghuruf-vokal', 'hitungjadian', 'hitungkalori', 'hitungkata', 'hitungwrmlbb', 'icon', 'imagejpg', 'imagetoasci', 'img2pdf', 'indo', 'ingatkan', 'ipwho', 'isbot', 'italictext', 'jarak', 'kalkulatormbg', 'ke-bawah', 'ke-kapital', 'kebabcase', 'kodebahasa', 'kodepos', 'kodewilayah', 'kompres', 'konversiberat', 'konversidata', 'konversikecepatan', 'konversipanjang', 'konversisuhu', 'konversiwaktu', 'koversi-celcius', 'koversi-kg', 'koversi-meter', 'kurs', 'leetdecode', 'leetspeak', 'listingat', 'longestword', 'lookup', 'lowercase', 'lowercasetext', 'masktext', 'mergepdf', 'mirrorword', 'mocktext', 'monotext', 'morsedecode', 'morseencode', 'mytoken', 'netflix', 'nikparser', 'numberlines', 'ocr', 'onlyletter', 'onlynumber', 'palette', 'palindromecheck', 'parsetime', 'pastebin', 'patungan', 'pdf2img', 'pdftojpg', 'pesanmail', 'phisingataubukan', 'piglatin', 'presetam', 'ptv', 'qrcode', 'qrcustom', 'qrisgen', 'qrpro', 'quoteformat', 'qwa', 'radarmbg', 'randnum', 'react', 'reactwa', 'readmore', 'readqr', 'recordweb', 'remini', 'removeconsonant', 'removeduplicate', 'removeemoji', 'removeemojifull', 'removehtml', 'removenumbers', 'removepunct', 'removespaces', 'removevowel', 'repeattext', 'reversetext', 'richaudio', 'rvo', 'samsat', 'scraper', 'scraper2', 'seedvr', 'sekolah', 'sensor', 'sentencecase', 'setname', 'setpp', 'shazam', 'shortestword', 'shufflechars', 'shufflelines', 'shufflewords', 'smallcaps', 'snakecase', 'sniffslop', 'sniffwa', 'songfinder', 'sortlines', 'spacemonster', 'spacetext', 'spacetodash', 'spacetounderscore', 'speedtest', 'splitpdf', 'squish', 'sreact', 'ssweb', 'stabilize', 'storyedit', 'strikethrough', 'stripmeta', 'strrepeat', 'styleteks', 'svo', 'swch', 'tekslebay', 'tempmail', 'tempmailv1', 'tempmailv2', 'terbilang', 'tes', 'text2biner', 'timestamp2date', 'title-case', 'titlecase', 'toblur', 'tohd', 'toimg', 'tovideo', 'trackip', 'trackipv2', 'translate', 'trim', 'trimlines', 'trimtext', 'tth', 'tv1', 'txt2qr', 'uhdvid', 'unblur', 'underscoretospace', 'uppercase', 'uppercasefirst', 'uppercasetext', 'urldecode', 'urlencode', 'vaporwave', 'vcc', 'videotranscribe', 'vlink', 'wainspector', 'waktudunia', 'waping', 'watermark', 'webtoapk', 'whatmusic', 'winkimgv2', 'wordfreq', 'wordreverse', 'wordwrap', 'worldclock', 'xavrels', 'xtools', 'ytclip', 'zalgo', 'zipfile']

const TOTAL = ELYSIA_TOOLS_LIST.length

function groupList(arr, size=3) {
  const out = []
  for (let i=0;i<arr.length;i+=size) out.push(arr.slice(i,i+size))
  return out
}

export async function elysiaTool(ctx, action) {
  const cmd = String(action || ctx.command || '').toLowerCase().replace(/^\./,'')
  const text = limit(arg(ctx), 3500)
  const prefix = ctx.prefix || '.'

  try {
    // ===== MENU =====
    if (['elytools','elysiatools','etools','toolselysia'].includes(cmd)) {
      const active = Object.keys(PURE).filter(k => !k.includes('-') || true).length + 40
      const sample = ELYSIA_TOOLS_LIST.slice(0, 60).map(n => `<code>${esc(prefix+n)}</code>`).join(' · ')
      return sendHtml(ctx, `
<h2>🛠️ ELYSIA TOOLS</h2>
<p>Kategori khusus port dari bot WA <b>Elysia</b>.</p>
<table bordered striped>
<tr><th>📦 Total nama</th><td><b>${TOTAL}</b> tools</td></tr>
<tr><th>⚡ Stabil offline</th><td><b>150+</b> text/math/encode</td></tr>
<tr><th>📁 Kategori</th><td><b>Elysia Tools</b></td></tr>
</table>
<p><b>📌 Panduan cepat</b></p>
<blockquote>
• Menu: <code>${esc(prefix)}elytools</code><br>
• Hitung: <code>${esc(prefix)}calc 12*8+5</code><br>
• Encode: <code>${esc(prefix)}base64encode teks</code><br>
• Font: <code>${esc(prefix)}fontbold Elysia</code><br>
• Morse: <code>${esc(prefix)}morseencode HALO</code><br>
• BMI: <code>${esc(prefix)}hitungbmi 65 170</code>
</blockquote>
<p><b>🧩 Contoh command</b></p>
<blockquote>${sample}<br>… total ${TOTAL} nama terdaftar</blockquote>
<p>💡 Hasil memakai <b>Rich Message</b>. Teks penting dibungkus <code>pre/code</code> agar mudah di-copy di Telegram.</p>
`, { title: 'Elysia Tools' })
    }

    // PURE transforms
    if (PURE[cmd]) {
      if (!text && !['coinflip2','dice20'].includes(cmd)) {
        return sendHtml(ctx, `
<h2>🛠️ ${esc(cmd)}</h2>
<p>Masukkan teks/argumen.</p>
${copyBlock('Contoh', prefix + cmd + ' teks kamu')}
`, { title: cmd })
      }
      const out = PURE[cmd](text)
      return sendHtml(ctx, `
<h2>🛠️ ${esc(cmd)}</h2>
${copyBlock('Hasil', out)}
`, { title: cmd })
    }

    // ===== SPECIAL CASES =====
    if (cmd === 'calc' || cmd === 'kalkulator') {
      if (!text) return sendHtml(ctx, `<h2>🧮 Kalkulator</h2>${copyBlock('Contoh', prefix+'calc (25+75)*2')}`, { title: 'calc' })
      const clean = text.replace(/[^0-9+\-*/().%\s]/g, '')
      if (!clean.trim()) return send(ctx, '❌ Format tidak valid')
      let result
      try { result = Function(`'use strict'; return (${clean})`)() } catch { return send(ctx, '❌ Ekspresi tidak valid') }
      return sendHtml(ctx, `<h2>🧮 Hasil</h2>
<table bordered striped>
<tr><th>Soal</th><td><code>${esc(clean.trim())}</code></td></tr>
<tr><th>Hasil</th><td><b>${esc(Number(result).toLocaleString('id-ID'))}</b></td></tr>
</table>`, { title: 'Kalkulator' })
    }

    if (cmd === 'base64') {
      const [mode, ...rest] = text.split(/\s+/)
      const payload = rest.join(' ')
      if (!payload || !['enc','encode','dec','decode'].includes((mode||'').toLowerCase())) {
        return sendHtml(ctx, `<h2>📦 Base64</h2>${copyBlock('Encode', prefix+'base64 enc teks')}${copyBlock('Decode', prefix+'base64 dec kode')}`, { title: 'base64' })
      }
      if (mode.startsWith('enc')) return sendHtml(ctx, `<h2>📦 Base64 Encode</h2>${copyBlock('Hasil', Buffer.from(payload).toString('base64'))}`, { title: 'base64' })
      try { return sendHtml(ctx, `<h2>📦 Base64 Decode</h2>${copyBlock('Hasil', Buffer.from(payload,'base64').toString('utf8'))}`, { title: 'base64' }) }
      catch { return send(ctx, '❌ Base64 tidak valid') }
    }

    if (cmd === 'caesarcipher' || cmd === 'caesar') {
      const m = text.match(/^(-?\d+)\s+([\s\S]+)$/)
      if (!m) return sendHtml(ctx, `<h2>🔐 Caesar Cipher</h2>${copyBlock('Contoh', prefix+cmd+' 3 teks rahasia')}`, { title: cmd })
      const shift = ((parseInt(m[1],10)%26)+26)%26
      const out = m[2].replace(/[a-zA-Z]/g, c => {
        const base = c <= 'Z' ? 65 : 97
        return String.fromCharCode((c.charCodeAt(0)-base+shift)%26+base)
      })
      return sendHtml(ctx, `<h2>🔐 Caesar +${shift}</h2>${copyBlock('Hasil', out)}`, { title: cmd })
    }

    if (cmd === 'acakpassword' || cmd === 'passwordkuat' || cmd === 'acakpin') {
      const len = Math.min(64, Math.max(4, parseInt(text,10) || (cmd==='acakpin'?6:16)))
      const chars = cmd==='acakpin' ? '0123456789' : 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'
      let out = ''
      for (let i=0;i<len;i++) out += chars[randomInt(chars.length)]
      return sendHtml(ctx, `<h2>🔑 ${esc(cmd)}</h2>${copyBlock('Hasil', out)}`, { title: cmd })
    }

    if (cmd === 'acakangka') {
      const parts = text.split(/\s+/).map(Number).filter(Number.isFinite)
      const min = parts[0] ?? 1, max = parts[1] ?? 100
      if (max < min) return send(ctx, 'Format: min max')
      return sendHtml(ctx, `<h2>🎲 Acak Angka</h2><p><b>${randomInt(min, max+1)}</b> <i>(${min}–${max})</i></p>`, { title: cmd })
    }

    if (cmd === 'acak-pilihan' || cmd === 'acaktim') {
      const list = text.split(/[|\n,]+/).map(s=>s.trim()).filter(Boolean)
      if (list.length < 2) return sendHtml(ctx, `<h2>🎯 Acak Pilihan</h2>${copyBlock('Contoh', prefix+cmd+' a|b|c')}`, { title: cmd })
      return sendHtml(ctx, `<h2>🎯 Hasil</h2>${copyBlock('Terpilih', list[randomInt(list.length)])}`, { title: cmd })
    }

    if (cmd === 'acakurutan') {
      const list = text.split(/[|\n,]+/).map(s=>s.trim()).filter(Boolean)
      if (!list.length) return send(ctx, 'Masukkan daftar dipisah | atau baris baru')
      for (let i=list.length-1;i>0;i--){ const j=randomInt(i+1); [list[i],list[j]]=[list[j],list[i]] }
      return sendHtml(ctx, `<h2>🔀 Acak Urutan</h2>${copyBlock('Hasil', list.map((x,i)=>`${i+1}. ${x}`).join('\n'))}`, { title: cmd })
    }

    if (cmd === 'bagikelompok') {
      const m = text.match(/^(\d+)\s+([\s\S]+)$/)
      if (!m) return sendHtml(ctx, `<h2>👥 Bagi Kelompok</h2>${copyBlock('Contoh', prefix+cmd+' 2 Andi|Budi|Cici|Dedi')}`, { title: cmd })
      const n = Math.max(2, parseInt(m[1],10))
      const list = m[2].split(/[|\n,]+/).map(s=>s.trim()).filter(Boolean)
      for (let i=list.length-1;i>0;i--){ const j=randomInt(i+1); [list[i],list[j]]=[list[j],list[i]] }
      const groups = Array.from({length:n},()=>[])
      list.forEach((x,i)=>groups[i%n].push(x))
      const out = groups.map((g,i)=>`Kelompok ${i+1}:\n`+g.map(x=>'• '+x).join('\n')).join('\n\n')
      return sendHtml(ctx, `<h2>👥 Bagi ${n} Kelompok</h2>${copyBlock('Hasil', out)}`, { title: cmd })
    }

    if (cmd === 'dice20') return sendHtml(ctx, `<h2>🎲 D20</h2><p style="font-size:28px"><b>${randomInt(1,21)}</b></p>`, { title: cmd })
    if (cmd === 'coinflip2') return sendHtml(ctx, `<h2>🪙 Coin Flip</h2><p><b>${randomInt(2)?'Kepala':'Ekor'}</b></p>`, { title: cmd })

    if (cmd === 'uuidgen') return sendHtml(ctx, `<h2>🆔 UUID</h2>${copyBlock('Hasil', randomUUID())}`, { title: cmd })

    if (cmd === 'terbilang') {
      const n = Number(String(text).replace(/[^\d.-]/g,''))
      if (!Number.isFinite(n)) return sendHtml(ctx, `<h2>🔢 Terbilang</h2>${copyBlock('Contoh', prefix+'terbilang 1500000')}`, { title: cmd })
      return sendHtml(ctx, `<h2>🔢 Terbilang</h2>${copyBlock(String(n), terbilang(n) + ' rupiah')}`, { title: cmd })
    }

    if (cmd === 'hitungbmi') {
      const [bb, tb] = text.split(/\s+/).map(Number)
      if (!bb || !tb) return sendHtml(ctx, `<h2>⚖️ BMI</h2>${copyBlock('Contoh', prefix+'hitungbmi 65 170')}<p>bb(kg) tb(cm)</p>`, { title: cmd })
      const m = tb/100, bmi = bb/(m*m)
      let status = 'Normal'
      if (bmi < 18.5) status = 'Kurus'
      else if (bmi >= 25 && bmi < 30) status = 'Gemuk'
      else if (bmi >= 30) status = 'Obesitas'
      return sendHtml(ctx, `<h2>⚖️ BMI</h2>
<table bordered striped>
<tr><th>BB</th><td>${bb} kg</td></tr>
<tr><th>TB</th><td>${tb} cm</td></tr>
<tr><th>BMI</th><td><b>${bmi.toFixed(1)}</b></td></tr>
<tr><th>Status</th><td><b>${status}</b></td></tr>
</table>`, { title: 'BMI' })
    }

    if (cmd === 'hitungkalori') {
      // Harris-ish simple: gender age weight height activity - simplified
      const p = text.split(/\s+/)
      if (p.length < 4) return sendHtml(ctx, `<h2>🔥 Kalori</h2>${copyBlock('Contoh', prefix+'hitungkalori pria 25 65 170')}<p>gender umur bb tb</p>`, { title: cmd })
      const gender = p[0].toLowerCase(), age=+p[1], bb=+p[2], tb=+p[3]
      let bmr = gender.startsWith('w') || gender.startsWith('p') && gender.includes('w')
        ? 10*bb + 6.25*tb - 5*age - 161
        : 10*bb + 6.25*tb - 5*age + 5
      if (gender.startsWith('wanita') || gender==='p' || gender==='f') bmr = 10*bb + 6.25*tb - 5*age - 161
      return sendHtml(ctx, `<h2>🔥 Estimasi BMR</h2>
<table bordered striped>
<tr><th>BMR</th><td><b>${Math.round(bmr)} kkal/hari</b></td></tr>
<tr><th>Ringan</th><td>${Math.round(bmr*1.375)} kkal</td></tr>
<tr><th>Sedang</th><td>${Math.round(bmr*1.55)} kkal</td></tr>
<tr><th>Berat</th><td>${Math.round(bmr*1.725)} kkal</td></tr>
</table>`, { title: 'Kalori' })
    }

    if (cmd === 'konversisuhu' || cmd === 'koversi-celcius') {
      const m = text.match(/^([\d.]+)\s*([CFcfKk])/)
      if (!m) return sendHtml(ctx, `<h2>🌡️ Suhu</h2>${copyBlock('Contoh', prefix+'konversisuhu 36.5C')}`, { title: cmd })
      const v = parseFloat(m[1]), u = m[2].toUpperCase()
      let c = v
      if (u==='F') c = (v-32)*5/9
      if (u==='K') c = v-273.15
      const f = c*9/5+32, k = c+273.15
      return sendHtml(ctx, `<h2>🌡️ Konversi Suhu</h2>
<table bordered striped>
<tr><th>C</th><td><b>${c.toFixed(2)}</b></td></tr>
<tr><th>F</th><td><b>${f.toFixed(2)}</b></td></tr>
<tr><th>K</th><td><b>${k.toFixed(2)}</b></td></tr>
</table>`, { title: 'Suhu' })
    }

    if (cmd === 'konversiberat' || cmd === 'koversi-kg') {
      const m = text.match(/^([\d.]+)\s*(kg|g|lb|oz)?/i)
      if (!m) return sendHtml(ctx, `<h2>⚖️ Berat</h2>${copyBlock('Contoh', prefix+'konversiberat 70kg')}`, { title: cmd })
      let kg = parseFloat(m[1]); const u=(m[2]||'kg').toLowerCase()
      if (u==='g') kg/=1000; if (u==='lb') kg*=0.453592; if (u==='oz') kg*=0.0283495
      return sendHtml(ctx, `<h2>⚖️ Berat</h2>
<table bordered striped>
<tr><th>kg</th><td>${kg.toFixed(3)}</td></tr>
<tr><th>g</th><td>${(kg*1000).toFixed(1)}</td></tr>
<tr><th>lb</th><td>${(kg/0.453592).toFixed(3)}</td></tr>
</table>`, { title: 'Berat' })
    }

    if (cmd === 'konversipanjang' || cmd === 'koversi-meter') {
      const m = text.match(/^([\d.]+)\s*(km|m|cm|mm|mi|ft)?/i)
      if (!m) return sendHtml(ctx, `<h2>📏 Panjang</h2>${copyBlock('Contoh', prefix+'konversipanjang 5km')}`, { title: cmd })
      let meter = parseFloat(m[1]); const u=(m[2]||'m').toLowerCase()
      if (u==='km') meter*=1000; if (u==='cm') meter/=100; if (u==='mm') meter/=1000; if (u==='mi') meter*=1609.34; if (u==='ft') meter*=0.3048
      return sendHtml(ctx, `<h2>📏 Panjang</h2>
<table bordered striped>
<tr><th>m</th><td>${meter.toFixed(3)}</td></tr>
<tr><th>km</th><td>${(meter/1000).toFixed(5)}</td></tr>
<tr><th>cm</th><td>${(meter*100).toFixed(2)}</td></tr>
<tr><th>mi</th><td>${(meter/1609.34).toFixed(5)}</td></tr>
</table>`, { title: 'Panjang' })
    }

    if (cmd === 'timestamp2date' || cmd === 'parsetime') {
      const n = Number(text)
      if (!Number.isFinite(n)) return sendHtml(ctx, `<h2>🕒 Timestamp</h2>${copyBlock('Contoh', prefix+cmd+' 1710000000')}`, { title: cmd })
      const ms = n < 1e12 ? n*1000 : n
      const d = new Date(ms)
      return sendHtml(ctx, `<h2>🕒 Timestamp</h2>
<table bordered striped>
<tr><th>UTC</th><td>${esc(d.toISOString())}</td></tr>
<tr><th>Lokal</th><td>${esc(d.toLocaleString('id-ID'))}</td></tr>
</table>`, { title: cmd })
    }

    if (cmd === 'waktudunia' || cmd === 'worldclock') {
      const zones = [
        ['WIB','Asia/Jakarta'],['WITA','Asia/Makassar'],['WIT','Asia/Jayapura'],
        ['UTC','UTC'],['London','Europe/London'],['Tokyo','Asia/Tokyo'],['New York','America/New_York']
      ]
      const rows = zones.map(([name,z])=>{
        try {
          const t = new Date().toLocaleString('id-ID',{timeZone:z, hour12:false})
          return `<tr><th>${esc(name)}</th><td>${esc(t)}</td></tr>`
        } catch { return '' }
      }).join('')
      return sendHtml(ctx, `<h2>🌍 Waktu Dunia</h2><table bordered striped>${rows}</table>`, { title: cmd })
    }

    if (cmd === 'repeattext') {
      const m = text.match(/^(\d+)\s+([\s\S]+)$/)
      if (!m) return sendHtml(ctx, `<h2>🔁 Repeat</h2>${copyBlock('Contoh', prefix+'repeattext 3 halo')}`, { title: cmd })
      const n = Math.min(50, parseInt(m[1],10))
      return sendHtml(ctx, `<h2>🔁 Repeat ×${n}</h2>${copyBlock('Hasil', Array(n).fill(m[2]).join('\n'))}`, { title: cmd })
    }

    if (cmd === 'findreplace') {
      const parts = text.split('|').map(s=>s.trim())
      if (parts.length < 3) return sendHtml(ctx, `<h2>🔤 Find Replace</h2>${copyBlock('Contoh', prefix+'findreplace teks lama|cari|ganti')}`, { title: cmd })
      const [src, a, b] = parts
      return sendHtml(ctx, `<h2>🔤 Find Replace</h2>${copyBlock('Hasil', src.split(a).join(b))}`, { title: cmd })
    }

    if (cmd === 'masktext') {
      if (!text) return send(ctx, 'Masukkan teks')
      const s = text
      const masked = s.length<=4 ? '*'.repeat(s.length) : s.slice(0,2)+'*'.repeat(Math.max(0,s.length-4))+s.slice(-2)
      return sendHtml(ctx, `<h2>😷 Mask Text</h2>${copyBlock('Hasil', masked)}`, { title: cmd })
    }

    if (cmd === 'hitung-faktorial' || cmd === 'faktorial') {
      const n = parseInt(text,10)
      if (!Number.isFinite(n) || n<0 || n>200) return send(ctx, 'Masukkan bilangan 0–200')
      let r = 1n
      for (let i=2n;i<=BigInt(n);i++) r*=i
      return sendHtml(ctx, `<h2>factorial</h2>${copyBlock(n+'!', String(r))}`, { title: cmd })
    }

    if (cmd === 'hitung-fibonacci' || cmd === 'fibonacci') {
      const n = Math.min(100, parseInt(text,10)||10)
      const arr=[0,1]
      for (let i=2;i<n;i++) arr.push(arr[i-1]+arr[i-2])
      return sendHtml(ctx, `<h2>Fibonacci</h2>${copyBlock('n='+n, arr.slice(0,n).join(', '))}`, { title: cmd })
    }

    if (cmd === 'kurs') {
      // public API no key
      try {
        const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(12000) })
        const j = await r.json()
        const rates = j?.rates || {}
        const list = ['IDR','EUR','SGD','JPY','GBP','AUD','SAR','CNY','MYR']
        const rows = list.map(c => `<tr><th>${c}</th><td>${rates[c] != null ? Number(rates[c]).toLocaleString('en-US',{maximumFractionDigits:4}) : '-'}</td></tr>`).join('')
        return sendHtml(ctx, `<h2>💱 Kurs (base USD)</h2><table bordered striped>${rows}</table><p><i>Sumber: open.er-api.com</i></p>`, { title: 'Kurs' })
      } catch (e) {
        return send(ctx, '❌ Gagal ambil kurs: ' + String(e.message||e).slice(0,100))
      }
    }

    if (cmd === 'cuaca') {
      if (!text) return sendHtml(ctx, `<h2>🌦️ Cuaca</h2><p>Gunakan kode wilayah BMKG adm4 atau nama kota sederhana.</p>${copyBlock('Contoh', prefix+'cuaca Jakarta')}`, { title: 'Cuaca' })
      // lightweight: wttr.in
      try {
        const r = await fetch('https://wttr.in/' + encodeURIComponent(text) + '?format=j1', {
          headers: { 'User-Agent': 'CelineUserbot/1.0' }, signal: AbortSignal.timeout(15000)
        })
        const j = await r.json()
        const cur = j?.current_condition?.[0]
        const area = j?.nearest_area?.[0]?.areaName?.[0]?.value || text
        if (!cur) throw new Error('Data tidak ada')
        return sendHtml(ctx, `<h2>🌦️ Cuaca ${esc(area)}</h2>
<table bordered striped>
<tr><th>Suhu</th><td><b>${esc(cur.temp_C)}°C</b> (feels ${esc(cur.FeelsLikeC)}°C)</td></tr>
<tr><th>Kondisi</th><td>${esc(cur.weatherDesc?.[0]?.value || '-')}</td></tr>
<tr><th>Kelembapan</th><td>${esc(cur.humidity)}%</td></tr>
<tr><th>Angin</th><td>${esc(cur.windspeedKmph)} km/j</td></tr>
</table>`, { title: 'Cuaca' })
      } catch (e) {
        return send(ctx, '❌ Gagal ambil cuaca: ' + String(e.message||e).slice(0,100))
      }
    }

    // Registered Elysia name but not yet fully implemented
    if (ELYSIA_TOOLS_LIST.includes(cmd)) {
      return sendHtml(ctx, `
<h2>🛠️ ${esc(cmd)}</h2>
<p>Command ini terdaftar di kategori <b>Elysia • Teks, Font, Encode, Hitung, Acak, Media, Web, Info</b> (port dari bot WA Elysia).</p>
<blockquote>
Backend spesifik untuk <b>${esc(cmd)}</b> masih dilengkapi bertahap.<br><br>
Sementara coba tools stabil:<br>
• <code>${esc(prefix)}elytools</code> — menu<br>
• <code>${esc(prefix)}calc</code> · <code>${esc(prefix)}fontbold</code> · <code>${esc(prefix)}hashmd5</code><br>
• <code>${esc(prefix)}morseencode</code> · <code>${esc(prefix)}hitungbmi</code> · <code>${esc(prefix)}kurs</code>
</blockquote>
`, { title: cmd })
    }

    return send(ctx, `Tools "${cmd}" tidak dikenal. Ketik ${prefix}elytools`)
  } catch (e) {
    return send(ctx, '❌ ' + String(e?.message || e).slice(0, 180))
  }
}
