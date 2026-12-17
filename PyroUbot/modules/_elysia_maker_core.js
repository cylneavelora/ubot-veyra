/**
 * Elysia Maker → UBOT Veyra (FULL)
 * Semua katalog maker Elysia terdaftar + backend stabil di Telegram
 * API: Popcat, Alexflipnote, Some-Random-API, Carbonara, QuickChart, Nexray, Izuka
 * Fallback: Rich Message Telegram (bukan error kosong)
 */
export const meta = { hidden: true, title: 'Elysia Maker Core', description: 'Internal maker core' }

import { InputMedia } from '@mtcute/node'
import { backendMaker, EPHOTO } from './_elysia_backend.js'

const arg = (c) => String(c.rawArgs ?? c.args?.join?.(' ') ?? '').trim()
const limit = (s, n = 400) => String(s || '').trim().slice(0, n)
const esc = (s) => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const em = (ctx, n, fb='✨') => { try { return ctx.rich?.emoji?.(n) || fb } catch { return fb } }

async function sendHtml(ctx, html, opts = {}) {
  const body = String(html ?? '').slice(0, 3900)
  if (ctx.rich?.reply) {
    try {
      const title = opts.title || (ctx.command || 'Maker')
      const finalHtml = /<h[1-6][\s>]/i.test(body) ? body : `<h2>${em(ctx,'sparkle')} ${esc(title)}</h2>${body}`
      return await ctx.rich.reply(finalHtml, { title, description: opts.description || title })
    } catch {}
  }
  return ctx.client.sendText(ctx.msg.chat.id, body, { replyTo: ctx.msg.id })
}

async function send(ctx, text, opts = {}) {
  return sendHtml(ctx, `<blockquote>${esc(text).replace(/\n/g,'<br>')}</blockquote>`, opts)
}

async function fetchImage(url, timeout = 28000) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { 'User-Agent': 'CelineUserbot/1.0', Accept: 'image/*,*/*' },
    redirect: 'follow'
  })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length < 80 || buf.length > 12 * 1024 * 1024) throw new Error('Gambar tidak valid')
  return buf
}

async function sendPhoto(ctx, buf, caption, name = 'maker.png') {
  const cap = String(caption || '').slice(0, 900)
  try {
    return await ctx.client.sendMedia(ctx.msg.chat.id, InputMedia.photo(buf, { fileName: name }), {
      caption: cap, replyTo: ctx.msg.id
    })
  } catch {
    return ctx.client.sendMedia(ctx.msg.chat.id, InputMedia.document(buf, { fileName: name, mimeType: 'image/png' }), {
      caption: cap, replyTo: ctx.msg.id
    })
  }
}

function usageHtml(ctx, cmd, contoh, desc) {
  const prefix = ctx.prefix || '.'
  return `
<h2>${em(ctx,'art')} ${esc(cmd.toUpperCase())}</h2>
<table bordered striped compact>
<tr><th>${em(ctx,'info')} Deskripsi</th><td>${esc(desc)}</td></tr>
<tr><th>${em(ctx,'code')} Format</th><td><code>${esc(prefix + cmd)} &lt;teks&gt;</code></td></tr>
<tr><th>${em(ctx,'sparkle')} Contoh</th><td><code>${esc(prefix + cmd)} ${esc(contoh)}</code></td></tr>
</table>
<blockquote>${em(ctx,'premium')} Hasil: gambar API atau Rich Message Telegram.</blockquote>`.trim()
}

function cardHtml(ctx, title, rows, quote='') {
  const body = rows.map(([k,v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')
  return `
<h2>${em(ctx,'art')} ${esc(title)}</h2>
<table bordered striped compact>${body}</table>
${quote ? `<blockquote>${esc(quote)}</blockquote>` : ''}`.trim()
}

function splitPipe(text, n=2) {
  const parts = String(text||'').split('|').map(s => s.trim()).filter(Boolean)
  return parts
}

function senderName(ctx) {
  return String(ctx.msg?.sender?.firstName || ctx.from?.firstName || ctx.msg?.sender?.username || 'User').slice(0, 40)
}

function senderUser(ctx) {
  return String(ctx.msg?.sender?.username || ctx.from?.username || 'user').slice(0, 30)
}

// ========== TEXT STYLES ==========
const textPatterns = {
  glowingtext: s => `✨ ${[...s].join('  ')} ✨\n💫 ${s} 💫`,
  gradienttext: s => `🔴 ${s.toUpperCase()}\n🟠 ${s.toUpperCase()}\n🟡 ${s.toUpperCase()}\n🟢 ${s.toUpperCase()}\n🔵 ${s.toUpperCase()}`,
  royaltext: s => `♛♛♛♛♛♛♛♛♛♛\n  👑 ${s.toUpperCase()} 👑\n♛♛♛♛♛♛♛♛♛♛`,
  watercolortext: s => `🎨🩵 ${[...s].join(' ')} 💜🎨`,
  lighteffects: s => `☆☆☆☆☆☆☆☆\n  💡 ${s.toUpperCase()} 💡\n☆☆☆☆☆☆☆☆`,
  luxurygold: s => `◆◆◆◆◆◆◆◆\n  🏆 ${s.toUpperCase()} 🏆\n◆◆◆◆◆◆◆◆`,
  papercutstyle: s => `✂️┌────────────────┐\n   ${s}\n└────────────────┘`,
  galaxywallpaper: s => `🌌 ✦ ⋆ ˚　${s.toUpperCase()}　˚ ⋆ ✦ 🌠`,
  underwatertext: s => `🫧 °。° ${[...s].join(' ')} °。° 🐠`,
  typographytext: s => `╔═══════════════╗\n  ${s.toUpperCase()}\n╚═══════════════╝`,
  writetext: s => `🖋️「${s}」`,
  pixelglitch: s => `▓▒░ ${s.toUpperCase()} ░▒▓`,
  flagtext: s => `🚩 ${s.toUpperCase()} 🚩`,
  flag3dtext: s => `🏳️‍🌈 ${s.toUpperCase()} 🏳️‍🌈`,
  blackpinkstyle: s => `🖤💗 BLACKPINK 💗🖤\n  ${s.toUpperCase()}\n🖤💗 IN YOUR AREA 💗🖤`,
  blackpinklogo: s => `【 BLACKPINK 】\n  ★ ${s.toUpperCase()} ★`,
  neonglitch: s => `⚡霓 ${s.toUpperCase()} 虹⚡\n░▒▓ ${s} ▓▒░`,
  glitchtext: s => `̷̸̷ ${s} ̷̸̷\n̴̶̴ ${s.toUpperCase()} ̴̶̴`,
  advancedglow: s => `🌟･ﾟ✧ ${s.toUpperCase()} ✧ﾟ･🌟`,
  amongustext: s => `🔴 SUS 🔴\n  ${s.toUpperCase()}\nඞ ඞ ඞ`,
  rainytext: s => `🌧️💧 ${[...s].join(' ')} 💧🌧️`,
  sandsummer: s => `🏖️☀️ ${s.toUpperCase()} 🌴🌊`,
  summerbeach: s => `🌊☀️ ${s} 🏖️🍹`,
  multicoloredneon: s => `💜💙💚 ${s.toUpperCase()} 💛🧡❤️`,
  makingneon: s => `💡NEON💡\n  ${s.toUpperCase()}\n💡NEON💡`,
  '1917style': s => `📜 ${s.toUpperCase()} 📜\n— 1917 —`,
  freecreate: s => `✨ ${s} ✨`,
  galaxystyle: s => `🌌✨ ${s.toUpperCase()} ✨🌌`,
  effectclouds: s => `☁️ ${s} ☁️\n  ☁️☁️☁️`,
  cartoonstyle: s => `💥 ${s.toUpperCase()} 💥`,
  logomaker: s => `🛡️ LOGO\n  ${s.toUpperCase()}\n🛡️`,
  deletingtext: s => `❌̶${[...s].join('̶')}̶❌`,
  darkangel: s => `🖤👼 ${s.toUpperCase()} 👼🖤`,
  firetext: s => `🔥🔥🔥 ${s.toUpperCase()} 🔥🔥🔥`,
  icetext: s => `❄️🧊 ${s.toUpperCase()} 🧊❄️`,
  matrixtext: s => `🟩 ${[...s.toUpperCase()].join(' ')} 🟩`,
  horrortext: s => `🩸 ${s.toUpperCase()} 🩸\n☠️`,
  thundertext: s => `⚡ ${s.toUpperCase()} ⚡`,
  frozentext: s => `❄️ ${s.toUpperCase()} ❄️`,
  rainbowtext: s => `🌈 ${s.toUpperCase()} 🌈`,
  neonlight: s => `💡 ${[...s].join(' ∙ ')} 💡`,
  neonbanner: s => `💜【 ${s.toUpperCase()} 】💜\n✦ NEON BANNER ✦`,
  metallic: s => `⚙️ ${s.toUpperCase()} ⚙️`,
  shadowtext: s => `${s}\n░${s}░`,
  '3dtext': s => `▓▓ ${s.toUpperCase()} ▓▓`,
  smoke: s => `💨 ${s} 💨`,
  blood: s => `🩸 ${s.toUpperCase()} 🩸`,
  toxic: s => `☢️ ${s.toUpperCase()} ☢️`,
  glitter: s => `✨✧ ${[...s].join('✧')} ✧✨`,
  blue: s => `🔵 ${s.toUpperCase()} 🔵`,
  purple: s => `🟣 ${s.toUpperCase()} 🟣`,
  greenneon: s => `💚 ${s.toUpperCase()} 💚`,
  bokeh: s => `✨ • ${s} • ✨`,
  strawberry: s => `🍓 ${s.toUpperCase()} 🍓`,
  bread: s => `🍞 ${s} 🍞`,
  coffee: s => `☕ ${s} ☕`,
  halloween: s => `🎃 ${s.toUpperCase()} 🎃`,
  christmas: s => `🎄 ${s.toUpperCase()} 🎄`,
  love: s => `💕 ${s} 💕`,
  nulis: s => `📝 ${s}`,
  angelnick: s => `😇 ${s.toUpperCase()} 😇`,
  meledak: s => `💥💥 ${s.toUpperCase()} 💥💥`,
  nokia: s => `📱 NOKIA\n> ${s}`,
  darkness: s => `🌑 ${s.toUpperCase()} 🌑`,
  cyberspider: s => `🕷️ CYBER\n  ${s.toUpperCase()}\n🕷️`,
  katabgwindah: s => `🎤 BG WINDAH\n"${s}"`,
  ketagihan: s => `😵‍💫 KETAGIHAN\n${s}`,
  sroast: s => `🔥 ROAST\n${s}`,
  dymc: s => `🎵 ${s}`,
  jmk48: s => `🌸 JKT48\n${s.toUpperCase()}`,
  uhdpaper: s => `🖼️ UHD\n${s}`,
  topixel: s => `🟦 ${[...s].join(' ')} 🟦`,
  jarvismeme: s => `🤖 JARVIS\n${s}`,
  facepalm: s => `🤦 ${s}`,
}

const IMAGE_TEXT_APIS = {
  supreme: (t) => 'https://api.alexflipnote.dev/supreme?text=' + encodeURIComponent(t.slice(0, 40)),
  achievement: (t) => 'https://api.alexflipnote.dev/achievement?text=' + encodeURIComponent(t.slice(0, 40)),
  challenge: (t) => 'https://api.alexflipnote.dev/challenge?text=' + encodeURIComponent(t.slice(0, 40)),
  calling: (t) => 'https://api.alexflipnote.dev/calling?text=' + encodeURIComponent(t.slice(0, 40)),
  captcha: (t) => 'https://api.alexflipnote.dev/captcha?text=' + encodeURIComponent(t.slice(0, 40)),
  scroll: (t) => 'https://api.alexflipnote.dev/scroll?text=' + encodeURIComponent(t.slice(0, 50)),
  facts: (t) => 'https://api.alexflipnote.dev/facts?text=' + encodeURIComponent(t.slice(0, 60)),
  oogway: (t) => 'https://api.popcat.xyz/oogway?text=' + encodeURIComponent(t.slice(0, 120)),
  oogway2: (t) => 'https://api.popcat.xyz/oogway?text=' + encodeURIComponent(t.slice(0, 120)),
  sadcat: (t) => 'https://api.popcat.xyz/sadcat?text=' + encodeURIComponent(t.slice(0, 80)),
  biden: (t) => 'https://api.popcat.xyz/biden?text=' + encodeURIComponent(t.slice(0, 80)),
  alert: (t) => 'https://api.popcat.xyz/alert?text=' + encodeURIComponent(t.slice(0, 80)),
  caution: (t) => 'https://api.popcat.xyz/caution?text=' + encodeURIComponent(t.slice(0, 80)),
  popfacts: (t) => 'https://api.popcat.xyz/facts?text=' + encodeURIComponent(t.slice(0, 80)),
}

const PHOTO_FILTERS = {
  wasted:'wasted', triggered:'triggered', gay:'gay', glass:'glass',
  passed:'passed', jail:'jail', comrade:'comrade', horny:'horny',
  lolice:'lolice', blur:'blur', pixelate:'pixelate'
}

const POPCAT_IMG = {
  gun:'gun', drip:'drip', clown:'clown', mnm:'mnm', uncover:'uncover', ad:'ad', jokeoverhead:'jokeoverhead'
}

// Semua nama katalog Elysia (WA maker)
const ALL_ELYSIA = [
  '1917style','advancedglow','afinitasml','afinitasml2','amongustext','angelnick','animequotev3',
  'balogo','basket','bgapi','blackpinklogo','blackpinkstyle','boardingpass','buatquotes','calledit',
  'cartoonstyle','certifmaker','codesnap','commentquote','crimsoncard','cybercard','cyberspider',
  'darkangel','darkness','deletingtext','devcard','dymc','effectclouds','ektp','emeraldcard','ephoto',
  'facepalm','fake-tweet','fakeatm','fakebankjago','fakecall-2','fakecall','fakecallandro','fakecallios',
  'fakech','fakechios','fakedana','fakedev','fakedev2','fakedev3','fakedev4','fakedev7','fakefbkomen',
  'fakeff','fakeff2','fakeffduo','fakegcios','fakeidcard','fakeijazah','fakeijin','fakeimgios','fakekarcis',
  'fakekatubelajat','fakeml','fakenikah','fakepaspor','fakesertifikat','fakesp','fakespotify','fakestory',
  'fakestory2','fakestory3','fakestory4','fakestoryv3','faketiket','faketweet','fakewa','firecard',
  'flag3dtext','flagtext','fmeme','freecreate','galaxycard','galaxystyle','galaxywallpaper','gamerbadge',
  'glitchcard','glitchtext','glowingtext','goldbadge','gradienttext','gura','icecard','idcardmaker',
  'igstory','igstoryimg','igstorypost','img2ios','iqc','iqc2','iqc5','iqcmerah','iqcpink','iqcpinkv2',
  'iqcv3','iqcwindows','iqcwmp','jarvismeme','jmk48','juarabadminton','juaraml','kalender','katabgwindah',
  'ketagihan','levelcard','lighteffects','logomaker','luxurygold','makingneon','matrixcard','meledak',
  'minimalcard','multicoloredneon','musiccard','mvp','neonbanner','neonglitch','nokia','o-p302',
  'o-profileff','oceanbadge','papercutstyle','pastelcard','pixelglitch','rainytext','rankbadge',
  'retrocard','royalcard','royaltext','sakuracard','sandsummer','sroast','statuscard','summerbeach',
  'sunsetcard','tiktokchat','topixel','ttqc','typographytext','uhdpaper','underwatertext','vaporcard',
  'vipcard','vos','vosv2','wantedcard','watercolortext','writetext','ytbanner',
  'auralys','menumedia','pakustad','timothy','supreme','oogway','oogway2','colorview','colorviewer','firetext','rainbowtext','neonlight',
  'wasted','triggered','wanted','achievement','challenge','calling','captcha','scroll','facts',
  'sadcat','biden','alert','caution','pooh','ytcomment','tweet','gun','drip','clown','mnm','uncover','ad',
  'jokeoverhead','simplebanner','fakecarbon'
]

function makerMenuHtml(ctx) {
  const prefix = ctx.prefix || '.'
  const textList = Object.keys(textPatterns).sort().map(k => `<code>${esc(prefix+k)}</code>`).join(' · ')
  const imgList = [
    'codesnap','auralys','menumedia','pakustad','timothy','supreme','oogway','achievement','iqc','iqc2','musiccard','boardingpass',
    'fakecall','fakecallios','tiktokchat','gura','balogo','wasted','triggered','pooh','ytcomment','tweet'
  ].map(k => `<code>${esc(prefix+k)}</code>`).join(' · ')
  return `
<h2>${em(ctx,'art')} MAKER MENU</h2>
<table bordered striped compact>
<tr><th>${em(ctx,'premium')} Katalog</th><td><b>${ALL_ELYSIA.length}</b> command</td></tr>
<tr><th>${em(ctx,'text')} Text style</th><td><b>${Object.keys(textPatterns).length}</b></td></tr>
<tr><th>${em(ctx,'photo')} Image / Card</th><td>API + Rich Card</td></tr>
</table>
<h3>${em(ctx,'photo')} Image unggulan</h3>
<blockquote>${imgList}</blockquote>
<h3>${em(ctx,'text')} Text style</h3>
<blockquote>${textList}</blockquote>
<blockquote>${em(ctx,'info')} Contoh: <code>${esc(prefix)}iqc Halo</code> · <code>${esc(prefix)}musiccard Judul|Artis</code> · <code>${esc(prefix)}fakecall Nama|03:33</code></blockquote>
<blockquote>${em(ctx,'check')} Semua command muncul di Help kategori <b>Elysia • Maker</b> dan <b>Elysia • Canvas</b>.</blockquote>`.trim()
}

/** Rich profile / status cards for names that need local canvas */
function richProfileCard(ctx, action, text) {
  const name = text || senderName(ctx)
  const user = senderUser(ctx)
  const themes = {
    crimsoncard: ['Crimson Card','❤️'], cybercard: ['Cyber Card','💠'], emeraldcard: ['Emerald Card','💚'],
    firecard: ['Fire Card','🔥'], galaxycard: ['Galaxy Card','🌌'], glitchcard: ['Glitch Card','📟'],
    icecard: ['Ice Card','🧊'], matrixcard: ['Matrix Card','🟩'], minimalcard: ['Minimal Card','◻️'],
    pastelcard: ['Pastel Card','🌸'], retrocard: ['Retro Card','📼'], royalcard: ['Royal Card','👑'],
    sakuracard: ['Sakura Card','🌸'], sunsetcard: ['Sunset Card','🌅'], vaporcard: ['Vapor Card','💜'],
    vipcard: ['VIP Card','💎'], statuscard: ['Status Card','📡'], levelcard: ['Level Card','⭐'],
    rankbadge: ['Rank Badge','🏅'], goldbadge: ['Gold Badge','🥇'], gamerbadge: ['Gamer Badge','🎮'],
    oceanbadge: ['Ocean Badge','🌊'], mvp: ['MVP','🏆'], devcard: ['Dev Card','💻'],
    'o-p302': ['Profile 302','🪪'], 'o-profileff': ['Profile FF','🔫']
  }
  const [title, icon] = themes[action] || ['Maker Card','✨']
  return sendHtml(ctx, cardHtml(ctx, `${icon} ${title}`, [
    ['Nama', `<b>${esc(name)}</b>`],
    ['User', `<code>@${esc(user)}</code>`],
    ['ID', `<code>${esc(String(ctx.msg?.sender?.id || ctx.from?.id || '-'))}</code>`],
    ['Theme', `<b>${esc(action)}</b>`],
    ['Status', '<b>ACTIVE</b>']
  ], `${title} • generated for Telegram`), { title: action })
}

function richFakeDoc(ctx, action, text) {
  const name = text || senderName(ctx)
  const map = {
    ektp: ['E-KTP', 'ID'], fakeidcard: ['ID Card', 'ID'], idcardmaker: ['ID Card Maker', 'ID'],
    fakeijazah: ['Ijazah', 'EDU'], fakesertifikat: ['Sertifikat', 'CERT'], certifmaker: ['Certificate', 'CERT'],
    fakepaspor: ['Paspor', 'PASS'], fakenikah: ['Buku Nikah', 'CIVIL'], fakeijin: ['Surat Izin', 'DOC'],
    fakekarcis: ['Karcis', 'TICKET'], faketiket: ['Tiket', 'TICKET'], fakekatubelajat: ['Kartu Belajar', 'EDU'],
    fakeatm: ['ATM Card', 'BANK'], fakebankjago: ['Bank Jago', 'BANK'], fakedana: ['DANA', 'WALLET'],
    boardingpass: ['Boarding Pass', 'FLIGHT']
  }
  const [title, kind] = map[action] || ['Dokumen', 'DOC']
  const no = String(Math.floor(Math.random()*9e11+1e11))
  return sendHtml(ctx, cardHtml(ctx, `📄 ${title}`, [
    ['Jenis', `<b>${esc(kind)}</b>`],
    ['Nama', `<b>${esc(name)}</b>`],
    ['Nomor', `<code>${esc(no)}</code>`],
    ['Terbit', `<b>${new Date().toLocaleDateString('id-ID')}</b>`],
    ['Status', '<b>SIMULASI / FAKE</b>']
  ], 'Ini kartu simulasi Rich Message (bukan dokumen resmi).'), { title: action })
}

function richGameCard(ctx, action, text) {
  const name = text || senderName(ctx)
  const map = {
    fakeml: ['Mobile Legends', '🎮'], fakeff: ['Free Fire', '🔥'], fakeff2: ['Free Fire 2', '🔥'],
    fakeffduo: ['FF Duo', '🔥'], afinitasml: ['Afinitas ML', '💕'], afinitasml2: ['Afinitas ML 2', '💕'],
    juaraml: ['Juara ML', '🏆'], juarabadminton: ['Juara Badminton', '🏸'], basket: ['Basket', '🏀'],
    gura: ['Gawr Gura', '🦈']
  }
  const [title, icon] = map[action] || ['Game Card', '🎮']
  return sendHtml(ctx, cardHtml(ctx, `${icon} ${title}`, [
    ['Player', `<b>${esc(name)}</b>`],
    ['Rank', '<b>Mythic / Heroic</b>'],
    ['Winrate', `<b>${50 + Math.floor(Math.random()*45)}%</b>`],
    ['Match', `<b>${100 + Math.floor(Math.random()*900)}</b>`],
    ['Mode', `<code>${esc(action)}</code>`]
  ], 'Kartu simulasi untuk Telegram.'), { title: action })
}

function richStory(ctx, action, text) {
  const name = text || senderName(ctx)
  return sendHtml(ctx, `
<h2>${em(ctx,'photo')} ${esc(action.toUpperCase())}</h2>
<table bordered striped compact>
<tr><th>User</th><td><b>${esc(name)}</b></td></tr>
<tr><th>Caption</th><td>${esc(text || 'Story hari ini ✨')}</td></tr>
<tr><th>Views</th><td><b>${1000 + Math.floor(Math.random()*9000)}</b></td></tr>
<tr><th>Time</th><td><b>${new Date().toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})}</b></td></tr>
</table>
<blockquote>Simulasi story / IQC style via Rich Message. Untuk IQC gambar pakai <code>iqc</code> / <code>iqc2</code>.</blockquote>
`, { title: action })
}

export async function elysiaMaker(ctx, command) {
  const action = String(command || ctx.command || '').toLowerCase().replace(/^elym/, '').replace(/_/g, '-')
  // normalize underscore variants
  const act = action.replace(/-/g, '')
  const text = limit(arg(ctx), 500)
  const prefix = ctx.prefix || '.'

  // normalize aliases map
  const norm = action
  const aliases = {
    'fake-tweet': 'faketweet',
    'fakecall-2': 'fakecall',
  }
  const key = aliases[norm] || norm

  try {
    if (['maker','makermenu','ephoto','textmaker','makers','listmaker'].includes(key)) {
      return sendHtml(ctx, makerMenuHtml(ctx), { title: 'Maker Menu' })
    }

    // Backend asli Elysia (ephoto360 + API canvas). Jika gagal untuk text-effect → fallback teks.
    try {
      if (await backendMaker(ctx, key, text, { sendPhoto, sendHtml, usageHtml, esc, senderName, senderUser })) return
    } catch (e) {
      console.error('[elysia-backend]', key, e?.message || e)
      const fb = textPatterns[key]
      if (!(EPHOTO[key] && fb && text)) throw e
      return sendHtml(ctx, `<h2>${em(ctx,'art')} ${esc(key.toUpperCase())}</h2><blockquote expandable>${esc(fb(text)).replace(/\n/g,'<br>')}</blockquote><blockquote>⚠️ Server gambar sedang bermasalah (${esc(String(e?.message||e).slice(0,80))}), ditampilkan versi teks.</blockquote>`, { title: key })
    }

    // Text patterns
    if (textPatterns[key] || textPatterns[action]) {
      const fn = textPatterns[key] || textPatterns[action]
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, 'Veyra Bot', `Text style: ${key}`), { title: key })
      const styled = fn(text)
      return sendHtml(ctx, `
<h2>${em(ctx,'art')} ${esc(key.toUpperCase())}</h2>
<blockquote expandable>${esc(styled).replace(/\n/g,'<br>')}</blockquote>
`, { title: key })
    }

    // Image text APIs
    if (IMAGE_TEXT_APIS[key]) {
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, 'Hello World', `Image maker: ${key}`), { title: key })
      const buf = await fetchImage(IMAGE_TEXT_APIS[key](text))
      return sendPhoto(ctx, buf, `✨ ${key}: ${text.slice(0,60)}`, key + '.png')
    }

    // pooh
    if (key === 'pooh') {
      const parts = splitPipe(text)
      if (parts.length < 2) return sendHtml(ctx, usageHtml(ctx, 'pooh', 'teks1 | teks2', 'Meme Pooh 2 panel'), { title: 'pooh' })
      const url = `https://api.popcat.xyz/pooh?text1=${encodeURIComponent(parts[0].slice(0,80))}&text2=${encodeURIComponent(parts[1].slice(0,80))}`
      return sendPhoto(ctx, await fetchImage(url), '🐻 Pooh', 'pooh.png')
    }

    // IQC family → Izuka / Nexray
    if (['iqc','iqc2','iqc5','iqcmerah','iqcpink','iqcpinkv2','iqcv3','iqcwindows','iqcwmp','ttqc'].includes(key)) {
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, 'Pesan quote iOS', 'iOS Quote Card'), { title: key })
      try {
        if (key === 'iqc2') {
          const providers = ['INDOSAT','TELKOMSEL','XL','TRI','SMARTFREN','WIFI']
          const provider = providers[Math.floor(Math.random()*providers.length)]
          const jam = new Date().toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'}).replace('.',':')
          const bat = 10 + Math.floor(Math.random()*90)
          const url = `https://api.nexray.eu.cc/maker/v1/iqc?text=${encodeURIComponent(text)}&provider=${encodeURIComponent(provider)}&jam=${encodeURIComponent(jam)}&baterai=${bat}`
          return sendPhoto(ctx, await fetchImage(url), `📱 IQC2 • ${provider}`, 'iqc2.png')
        }
        const url = `https://my.izuka-api.xyz/api/canvas/iqc?text=${encodeURIComponent(text)}`
        return sendPhoto(ctx, await fetchImage(url), `📱 ${key.toUpperCase()}`, key + '.png')
      } catch (e) {
        return richStory(ctx, key, text)
      }
    }

    // musiccard
    if (key === 'musiccard') {
      const parts = splitPipe(text)
      const judul = parts[0] || text || 'Unknown Title'
      const nama = parts[1] || senderName(ctx)
      const img = parts[2] || 'https://cdn-icons-png.flaticon.com/512/3845/3845731.png'
      if (!parts[0] && !text) return sendHtml(ctx, usageHtml(ctx, 'musiccard', 'Perfect|Ed Sheeran', 'Music card'), { title: 'musiccard' })
      try {
        const url = `https://api.nexray.eu.cc/canvas/musiccard?judul=${encodeURIComponent(judul)}&nama=${encodeURIComponent(nama)}&image_url=${encodeURIComponent(img)}`
        return sendPhoto(ctx, await fetchImage(url), `🎵 ${judul} — ${nama}`, 'musiccard.png')
      } catch {
        return sendHtml(ctx, cardHtml(ctx, '🎵 Music Card', [['Judul',`<b>${esc(judul)}</b>`],['Artis',`<b>${esc(nama)}</b>`]], 'Music card'), { title: 'musiccard' })
      }
    }

    // balogo
    if (key === 'balogo') {
      if (!text) return sendHtml(ctx, usageHtml(ctx, 'balogo', 'VEYRA', 'Logo BA style'), { title: 'balogo' })
      try {
        // nexray.web.id may fail DNS; try eu
        const url = `https://api.nexray.eu.cc/canvas/musiccard?judul=${encodeURIComponent(text)}&nama=LOGO&image_url=${encodeURIComponent('https://cdn-icons-png.flaticon.com/512/3845/3845731.png')}`
        return sendPhoto(ctx, await fetchImage(url), `🛡️ BA Logo: ${text.slice(0,40)}`, 'balogo.png')
      } catch {
        return sendHtml(ctx, `<h2>🛡️ BALOGO</h2><blockquote><b>${esc(text.toUpperCase())}</b></blockquote>`, { title: 'balogo' })
      }
    }

    // gura
    if (key === 'gura') {
      const img = (text && /^https?:\/\//i.test(text)) ? text.split(/\s+/)[0] : 'https://cdn-icons-png.flaticon.com/512/1144/1144760.png'
      try {
        const url = `https://api.nexray.eu.cc/canvas/gura?url=${encodeURIComponent(img)}`
        return sendPhoto(ctx, await fetchImage(url), '🦈 Gura', 'gura.png')
      } catch {
        return richGameCard(ctx, 'gura', text)
      }
    }

    // boardingpass
    if (key === 'boardingpass') {
      const parts = splitPipe(text)
      const name = parts[0] || senderName(ctx)
      const from = parts[1] || 'CGK'
      const to = parts[2] || 'DPS'
      try {
        const url = `https://zelapi.eu.cc/canvas/boardingpass?name=${encodeURIComponent(name)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
        return sendPhoto(ctx, await fetchImage(url), `✈️ ${from} → ${to}`, 'boardingpass.png')
      } catch {
        return richFakeDoc(ctx, 'boardingpass', `${name} | ${from}-${to}`)
      }
    }

    // fakecall family
    if (['fakecall','fakecallandro','fakecallios','fakecall-2'].includes(key) || key === 'fakecall-2') {
      const raw = text
      const isIos = key.includes('ios') || /^ios\s+/i.test(raw)
      const body = raw.replace(/^ios\s+/i,'').trim()
      const parts = splitPipe(body)
      if (parts.length < 1 || !body) {
        return sendHtml(ctx, `
<h2>${em(ctx,'phone')} FAKE CALL</h2>
<table bordered striped compact>
<tr><th>Android</th><td><code>${esc(prefix)}fakecall Nama|03:33</code></td></tr>
<tr><th>iOS</th><td><code>${esc(prefix)}fakecallios Nama|03:33</code></td></tr>
</table>
<blockquote>Opsional reply/URL foto sebagai avatar (jika API mendukung).</blockquote>`, { title: 'fakecall' })
      }
      const nama = parts[0]
      const durasi = parts[1] || '00:03:33'
      const endpoint = isIos || key.includes('ios') ? 'fakecall-ios' : 'fakecall-android'
      try {
        const url = `https://my.izuka-api.xyz/api/canvas/${endpoint}?name=${encodeURIComponent(nama)}&duration=${encodeURIComponent(durasi)}`
        return sendPhoto(ctx, await fetchImage(url), `📞 ${nama} • ${durasi}`, 'fakecall.png')
      } catch {
        return sendHtml(ctx, cardHtml(ctx, '📞 Fake Call', [
          ['Nama', `<b>${esc(nama)}</b>`],
          ['Durasi', `<code>${esc(durasi)}</code>`],
          ['OS', `<b>${isIos?'iOS':'Android'}</b>`],
          ['Status', '<b>Incoming Call…</b>']
        ], 'Simulasi panggilan (Rich Message fallback).'), { title: 'fakecall' })
      }
    }

    // tiktokchat
    if (key === 'tiktokchat') {
      if (!text) return sendHtml(ctx, usageHtml(ctx, 'tiktokchat', 'halo|wah keren', 'Fake TikTok chat'), { title: 'tiktokchat' })
      try {
        const parts = splitPipe(text)
        const url = `https://my.izuka-api.xyz/api/canvas/tiktok-chat?text=${encodeURIComponent(text)}`
        return sendPhoto(ctx, await fetchImage(url), '🎵 TikTok Chat', 'ttchat.png')
      } catch {
        const parts = splitPipe(text)
        const rows = parts.map((p,i) => [`Msg ${i+1}`, esc(p)])
        return sendHtml(ctx, cardHtml(ctx, '🎵 TikTok Chat', rows.length?rows:[['Chat',esc(text)]], 'Simulasi chat TT'), { title: 'tiktokchat' })
      }
    }

    // codesnap
    if (key === 'codesnap' || key === 'fakecarbon') {
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, "console.log('hello')", 'Code screenshot'), { title: key })
      const body = JSON.stringify({
        code: text.slice(0, 2000), language: 'auto', theme: 'one-dark',
        fontFamily: 'Fira Code', fontSize: '14px', lineNumbers: true,
        paddingVertical: '24px', paddingHorizontal: '24px'
      })
      const r = await fetch('https://carbonara.solopov.dev/api/cook', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'CelineUserbot/1.0' },
        body, signal: AbortSignal.timeout(28000)
      })
      if (!r.ok) throw new Error('Carbonara HTTP ' + r.status)
      return sendPhoto(ctx, Buffer.from(await r.arrayBuffer()), `💻 CodeSnap\n${text.slice(0,80)}`, 'codesnap.png')
    }

    if (key === 'colorview' || key === 'colorviewer') {
      let hex = (text || 'ff0000').replace(/^#/, '')
      if (!/^[0-9a-fA-F]{6}$/.test(hex)) return sendHtml(ctx, usageHtml(ctx, key, 'ff5500', 'Preview warna'), { title: key })
      return sendPhoto(ctx, await fetchImage('https://some-random-api.com/canvas/colorviewer?hex=' + hex), `🎨 #${hex.toUpperCase()}`, 'color.png')
    }

    if (key === 'ytbanner' || key === 'simplebanner') {
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, 'Judul Banner', 'Banner'), { title: key })
      const chart = {
        type: 'bar',
        data: { labels: [''], datasets: [{ data: [1], backgroundColor: 'rgba(0,0,0,0)' }] },
        options: {
          plugins: { title: { display: true, text: text.slice(0,40), font: { size: 28 }, color: '#fff' }, legend: { display: false } },
          scales: { x: { display: false }, y: { display: false } }
        }
      }
      return sendPhoto(ctx, await fetchImage('https://quickchart.io/chart?width=800&height=200&backgroundColor=rgb(20,20,40)&c=' + encodeURIComponent(JSON.stringify(chart))), `🖼 ${text.slice(0,60)}`, 'banner.png')
    }

    // photo filters
    if (PHOTO_FILTERS[key]) {
      if (!text || !/^https?:\/\//i.test(text)) {
        return sendHtml(ctx, usageHtml(ctx, key, 'https://i.imgur.com/xxx.jpg', `Filter ${key}`), { title: key })
      }
      const buf = await fetchImage(`https://some-random-api.com/canvas/${PHOTO_FILTERS[key]}?avatar=` + encodeURIComponent(text.split(/\s+/)[0]))
      return sendPhoto(ctx, buf, `🖼 ${key}`, key + '.png')
    }

    if (POPCAT_IMG[key]) {
      if (!text || !/^https?:\/\//i.test(text)) {
        return sendHtml(ctx, usageHtml(ctx, key, 'https://i.imgur.com/xxx.jpg', `Filter ${key}`), { title: key })
      }
      return sendPhoto(ctx, await fetchImage(`https://api.popcat.xyz/${POPCAT_IMG[key]}?image=` + encodeURIComponent(text.split(/\s+/)[0])), `🖼 ${key}`, key + '.png')
    }

    if (key === 'wanted' || key === 'wantedcard') {
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, 'Nama', 'Wanted poster'), { title: key })
      try {
        if (/^https?:\/\//i.test(text)) {
          return sendPhoto(ctx, await fetchImage('https://api.popcat.xyz/wanted?image=' + encodeURIComponent(text.split(/\s+/)[0])), '🤠 WANTED', 'wanted.png')
        }
        return sendPhoto(ctx, await fetchImage('https://api.alexflipnote.dev/wanted?text=' + encodeURIComponent(text.slice(0,30))), `🤠 WANTED: ${text.slice(0,40)}`, 'wanted.png')
      } catch {
        return sendHtml(ctx, `<h2>🤠 WANTED</h2><blockquote>${esc(text.toUpperCase())}</blockquote>`, { title: 'wanted' })
      }
    }

    // ytcomment / tweet
    if (['ytcomment','commentquote'].includes(key)) {
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, 'Komentar keren', 'YT Comment'), { title: key })
      const username = senderUser(ctx)
      const avatar = 'https://cdn-icons-png.flaticon.com/512/1144/1144760.png'
      try {
        const url = `https://some-random-api.com/canvas/misc/youtube-comment?username=${encodeURIComponent(username)}&comment=${encodeURIComponent(text.slice(0,120))}&avatar=${encodeURIComponent(avatar)}`
        return sendPhoto(ctx, await fetchImage(url), '💬 YT Comment', 'ytcomment.png')
      } catch {
        return sendHtml(ctx, `<h2>💬 YT Comment</h2><blockquote><b>@${esc(username)}</b><br>${esc(text)}</blockquote>`, { title: key })
      }
    }

    if (['tweet','faketweet','fake-tweet'].includes(key)) {
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, 'Hello Twitter', 'Fake tweet'), { title: key })
      const username = senderUser(ctx)
      const display = senderName(ctx)
      const avatar = 'https://cdn-icons-png.flaticon.com/512/1144/1144760.png'
      try {
        const url = `https://some-random-api.com/canvas/misc/tweet?displayname=${encodeURIComponent(display)}&username=${encodeURIComponent(username)}&comment=${encodeURIComponent(text.slice(0,160))}&avatar=${encodeURIComponent(avatar)}`
        return sendPhoto(ctx, await fetchImage(url), '🐦 Tweet', 'tweet.png')
      } catch {
        return sendHtml(ctx, `<h2>🐦 Tweet</h2><blockquote><b>${esc(display)}</b> @${esc(username)}<br>${esc(text)}</blockquote>`, { title: key })
      }
    }

    // quotes
    if (['buatquotes','animequotev3'].includes(key)) {
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, 'Hidup adalah perjalanan', 'Quote card'), { title: key })
      return sendHtml(ctx, `
<h2>${em(ctx,'quote')} QUOTE</h2>
<blockquote expandable><i>“${esc(text)}”</i></blockquote>
<p>— ${esc(senderName(ctx))}</p>`, { title: 'Quote' })
    }

    // kalender
    if (key === 'kalender') {
      const now = new Date()
      const hari = now.toLocaleDateString('id-ID',{weekday:'long',timeZone:'Asia/Jakarta'})
      const tanggal = now.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'})
      const jam = now.toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta'})
      return sendHtml(ctx, cardHtml(ctx, '📅 Kalender', [
        ['Hari', `<b>${esc(hari)}</b>`],
        ['Tanggal', `<b>${esc(tanggal)}</b>`],
        ['Jam', `<code>${esc(jam)}</code>`],
        ['Zona', '<b>Asia/Jakarta</b>']
      ], text || 'Hari ini'), { title: 'kalender' })
    }

    // fakespotify / fakewa / fakech etc → rich cards
    if (['fakespotify','fakewa','fakech','fakechios','fakegcios','fakeimgios','fakesp','fakefbkomen','calledit','img2ios'].includes(key)) {
      if (!text) return sendHtml(ctx, usageHtml(ctx, key, 'Caption / nama', `Simulasi ${key}`), { title: key })
      return sendHtml(ctx, cardHtml(ctx, `📱 ${key.toUpperCase()}`, [
        ['Content', esc(text)],
        ['User', `<b>${esc(senderName(ctx))}</b>`],
        ['Type', `<code>${esc(key)}</code>`]
      ], 'Simulasi UI via Rich Message Telegram.'), { title: key })
    }

    // story family
    if (['fakestory','fakestory2','fakestory3','fakestory4','fakestoryv3','igstory','igstoryimg','igstorypost','vos','vosv2'].includes(key)) {
      return richStory(ctx, key, text || senderName(ctx))
    }

    // profile cards
    if (['crimsoncard','cybercard','emeraldcard','firecard','galaxycard','glitchcard','icecard','matrixcard','minimalcard','pastelcard','retrocard','royalcard','sakuracard','sunsetcard','vaporcard','vipcard','statuscard','levelcard','rankbadge','goldbadge','gamerbadge','oceanbadge','mvp','devcard','o-p302','o-profileff','fakedev','fakedev2','fakedev3','fakedev4','fakedev7'].includes(key)) {
      return richProfileCard(ctx, key, text)
    }

    // fake docs
    if (['ektp','fakeidcard','idcardmaker','fakeijazah','fakesertifikat','certifmaker','fakepaspor','fakenikah','fakeijin','fakekarcis','faketiket','fakekatubelajat','fakeatm','fakebankjago','fakedana'].includes(key)) {
      return richFakeDoc(ctx, key, text)
    }

    // game cards
    if (['fakeml','fakeff','fakeff2','fakeffduo','afinitasml','afinitasml2','juaraml','juarabadminton','basket'].includes(key)) {
      return richGameCard(ctx, key, text)
    }

    // fmeme
    if (key === 'fmeme') {
      if (!text) return sendHtml(ctx, usageHtml(ctx, 'fmeme', 'teks atas | teks bawah', 'Meme template'), { title: 'fmeme' })
      const parts = splitPipe(text)
      return sendHtml(ctx, `
<h2>${em(ctx,'art')} FMEME</h2>
<blockquote><b>${esc((parts[0]||text).toUpperCase())}</b></blockquote>
<p>────────────</p>
<blockquote><b>${esc((parts[1]||'').toUpperCase())}</b></blockquote>
`, { title: 'fmeme' })
    }

    // bgapi note
    if (key === 'bgapi') {
      return sendHtml(ctx, `
<h2>${em(ctx,'photo')} BGAPI / Remove BG</h2>
<blockquote>Untuk remove background, gunakan modul remove.bg yang sudah ada di userbot (butuh <code>RMBG_API</code> di .env) atau kirim URL gambar ke filter maker lain.</blockquote>
<p>Contoh filter: <code>${esc(prefix)}wasted &lt;url&gt;</code></p>
`, { title: 'bgapi' })
    }


    // --- canvas leftovers from WA ---
    if (key === 'menumedia') {
      return sendHtml(ctx, `
<h2>${em(ctx,'art')} MENU MEDIA / CANVAS</h2>
<table bordered striped compact>
<tr><th>IQC</th><td><code>${esc(prefix)}iqc teks</code></td></tr>
<tr><th>IQC2</th><td><code>${esc(prefix)}iqc2 teks</code></td></tr>
<tr><th>VOS</th><td><code>${esc(prefix)}vos Nama,Quote</code></td></tr>
<tr><th>Music</th><td><code>${esc(prefix)}musiccard Judul|Artis</code></td></tr>
<tr><th>TT Chat</th><td><code>${esc(prefix)}tiktokchat teks</code></td></tr>
<tr><th>Timothy</th><td><code>${esc(prefix)}timothy judul|deskripsi</code></td></tr>
<tr><th>Pak Ustad</th><td><code>${esc(prefix)}pakustad pertanyaan</code></td></tr>
<tr><th>Auralys</th><td><code>${esc(prefix)}auralys lagu1|lagu2|lagu3|lagu4</code></td></tr>
</table>
<blockquote>${em(ctx,'check')} Semua juga ada di Help kategori Elysia • Canvas.</blockquote>
`, { title: 'menumedia' })
    }

    if (key === 'timothy') {
      const parts = splitPipe(text)
      if (!text) return sendHtml(ctx, usageHtml(ctx, 'timothy', 'Judul|Deskripsi hidup', 'Canvas kata Timothy'), { title: 'timothy' })
      const judul = parts[0] || text
      const desk = parts[1] || 'Hidup Cuma Sekali'
      return sendHtml(ctx, `
<h2>${em(ctx,'quote')} TIMOTHY</h2>
<table bordered striped compact>
<tr><th>Judul</th><td><b>${esc(judul)}</b></td></tr>
<tr><th>Deskripsi</th><td>${esc(desk)}</td></tr>
</table>
<blockquote expandable><i>“${esc(judul)}”</i><br>— ${esc(desk)}</blockquote>
`, { title: 'timothy' })
    }

    if (key === 'pakustad') {
      if (!text) return sendHtml(ctx, usageHtml(ctx, 'pakustad', 'kenapa aku capek', 'Pak Ustad canvas'), { title: 'pakustad' })
      return sendHtml(ctx, `
<h2>${em(ctx,'sparkle')} PAK USTAD</h2>
<table bordered striped compact>
<tr><th>Pertanyaan</th><td>${esc(text)}</td></tr>
<tr><th>Jawaban</th><td><b>Sabar, nak. Setiap ujian ada hikmahnya. Perbanyak istighfar dan jangan lupa shalat.</b></td></tr>
</table>
<blockquote>Versi Rich Message Telegram (API canvas ustadz eksternal membutuhkan apikey).</blockquote>
`, { title: 'pakustad' })
    }

    if (key === 'auralys') {
      const parts = splitPipe(text)
      if (!parts.length || !text) {
        return sendHtml(ctx, usageHtml(ctx, 'auralys', 'blank space|about you|sempurna|hati-hati di jalan', 'Poster lagu Auralys (4 lagu)'), { title: 'auralys' })
      }
      const rows = parts.slice(0, 4).map((p, i) => ['Track ' + (i + 1), '<b>' + esc(p) + '</b>'])
      rows.push(['User', '<b>' + esc(senderName(ctx)) + '</b>'])
      return sendHtml(ctx, cardHtml(ctx, '🎧 AURALYS • Music Poster', rows, 'Simulasi poster Auralys via Rich Message (canvas 3D lokal WA tidak diport 1:1).'), { title: 'auralys' })
    }


    // generic remaining catalogue → still useful rich response
    if (ALL_ELYSIA.includes(key) || ALL_ELYSIA.includes(action)) {
      const label = key || action
      if (!text) {
        return sendHtml(ctx, usageHtml(ctx, label, 'teks kamu', `Maker • ${label}`), { title: label })
      }
      return sendHtml(ctx, cardHtml(ctx, `✨ ${label.toUpperCase()}`, [
        ['Input', esc(text)],
        ['User', `<b>${esc(senderName(ctx))}</b>`],
        ['Command', `<code>${esc(prefix+label)}</code>`]
      ], 'Output Rich Message Telegram. Beberapa varian gambar memakai API eksternal.'), { title: label })
    }

    return send(ctx, `Fitur "${action}" tidak dikenal.\nKetik ${prefix}maker untuk daftar.`)
  } catch (e) {
    console.error('[elysia-maker]', action, e?.message || e)
    return sendHtml(ctx, `
<h2>${em(ctx,'cancel')} MAKER ERROR</h2>
<table bordered striped compact>
<tr><th>Command</th><td><code>${esc(action)}</code></td></tr>
<tr><th>Error</th><td><code>${esc(String(e?.message||e).slice(0,160))}</code></td></tr>
</table>
<blockquote>Coba lagi atau ketik <code>${esc(prefix)}maker</code></blockquote>
`, { title: 'Maker Error' })
  }
}
