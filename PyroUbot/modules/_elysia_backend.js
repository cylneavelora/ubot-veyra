/**
 * Elysia Backend → UBOT Veyra (Telegram)
 * Backend asli yang sama dengan bot WA Elysia:
 *  - ephoto360 (scrape token → create-image) untuk semua text-effect
 *  - API canvas (izuka / nexray / zelapi / theresav / obscura) dengan input gambar dari Telegram
 * Tanpa dependency baru: hanya fetch/FormData bawaan Node 20+.
 */
export const meta = { hidden: true, title: 'Elysia Backend', description: 'Internal backend maker' }

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/105.0.0.0 Safari/537.36'
const KEY_ZEL = process.env.ZELAPI_KEY || 'zelapi-u43ihyj'
const KEY_THERESAV = process.env.THERESAV_KEY || '4ZtwE'
const KEY_OBSCURA = process.env.OBSCURA_KEY || ''
const MAX_IMG = 15 * 1024 * 1024

export const EPHOTO = {
  "1917style": "https://en.ephoto360.com/1917-style-text-effect-523.html",
  "advancedglow": "https://en.ephoto360.com/advanced-glow-effects-74.html",
  "amongustext": "https://en.ephoto360.com/create-a-cover-image-for-the-game-among-us-online-762.html",
  "blackpinklogo": "https://en.ephoto360.com/create-blackpink-logo-online-free-607.html",
  "blackpinkstyle": "https://en.ephoto360.com/online-blackpink-style-logo-maker-effect-711.html",
  "cartoonstyle": "https://en.ephoto360.com/create-a-cartoon-style-graffiti-text-effect-online-668.html",
  "deletingtext": "https://en.ephoto360.com/create-eraser-deleting-text-effect-online-717.html",
  "effectclouds": "https://en.ephoto360.com/write-text-effect-clouds-in-the-sky-online-619.html",
  "flag3dtext": "https://en.ephoto360.com/free-online-american-flag-3d-text-effect-generator-725.html",
  "flagtext": "https://en.ephoto360.com/nigeria-3d-flag-text-effect-online-free-753.html",
  "freecreate": "https://en.ephoto360.com/free-create-a-3d-hologram-text-effect-441.html",
  "galaxystyle": "https://en.ephoto360.com/create-galaxy-style-free-name-logo-438.html",
  "galaxywallpaper": "https://en.ephoto360.com/create-galaxy-wallpaper-mobile-online-528.html",
  "glitchtext": "https://en.ephoto360.com/create-digital-glitch-text-effects-online-767.html",
  "glowingtext": "https://en.ephoto360.com/create-glowing-text-effects-online-706.html",
  "gradienttext": "https://en.ephoto360.com/create-3d-gradient-text-effect-online-600.html",
  "lighteffects": "https://en.ephoto360.com/light-effects-74.html",
  "logomaker": "https://en.ephoto360.com/free-bear-logo-maker-online-673.html",
  "luxurygold": "https://en.ephoto360.com/create-a-luxury-gold-text-effect-online-594.html",
  "makingneon": "https://en.ephoto360.com/making-neon-light-text-effect-with-galaxy-style-521.html",
  "multicoloredneon": "https://en.ephoto360.com/create-multicolored-neon-light-signatures-591.html",
  "neonglitch": "https://en.ephoto360.com/create-impressive-neon-glitch-text-effects-online-768.html",
  "papercutstyle": "https://en.ephoto360.com/multicolor-3d-paper-cut-style-text-effect-658.html",
  "pixelglitch": "https://en.ephoto360.com/create-pixel-glitch-text-effect-online-769.html",
  "rainytext": "https://en.ephoto360.com/foggy-rainy-text-effect-75.html",
  "royaltext": "https://en.ephoto360.com/royal-text-effect-online-free-471.html",
  "sandsummer": "https://en.ephoto360.com/write-in-sand-summer-beach-online-576.html",
  "summerbeach": "https://en.ephoto360.com/write-in-sand-summer-beach-online-free-595.html",
  "typographytext": "https://en.ephoto360.com/create-typography-text-effect-on-pavement-online-774.html",
  "underwatertext": "https://en.ephoto360.com/3d-underwater-text-effect-online-682.html",
  "watercolortext": "https://en.ephoto360.com/create-a-watercolor-text-effect-online-655.html",
  "writetext": "https://en.ephoto360.com/write-text-on-wet-glass-online-589.html"
}

// ───────── util ─────────
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
const decodeEntities = (s) => String(s || '')
  .replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

function inputValue(html, name) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const tag = html.match(new RegExp('<input[^>]*name=["\']' + esc + '["\'][^>]*>', 'i'))?.[0]
  if (!tag) return undefined
  const v = tag.match(/value=(?:"([^"]*)"|'([^']*)')/i)
  return v ? decodeEntities(v[1] ?? v[2]) : undefined
}

function cookieJar(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
  return list.map(c => c.split(';')[0]).join('; ')
}

async function timed(url, opts = {}, ms = 30000) {
  return fetch(url, { redirect: 'follow', ...opts, signal: AbortSignal.timeout(ms), headers: { 'user-agent': UA, ...(opts.headers || {}) } })
}

// ───────── ephoto360 ─────────
export async function ephotoEffect(url, text) {
  const r1 = await timed(url)
  if (!r1.ok) throw new Error('ephoto360 HTTP ' + r1.status)
  const html1 = await r1.text()
  const cookie = cookieJar(r1)
  const token = inputValue(html1, 'token')
  const buildServer = inputValue(html1, 'build_server')
  const buildServerId = inputValue(html1, 'build_server_id')
  if (!token || !buildServer) throw new Error('ephoto360: token halaman tidak ditemukan (efek dihapus / diblokir)')

  const fd = new FormData()
  fd.append('text[]', text)
  fd.append('token', token)
  fd.append('build_server', buildServer)
  fd.append('build_server_id', buildServerId ?? '')
  const r2 = await timed(url, { method: 'POST', body: fd, headers: { cookie, accept: '*/*', 'accept-language': 'en-US,en;q=0.9' } })
  if (!r2.ok) throw new Error('ephoto360 POST HTTP ' + r2.status)
  const html2 = await r2.text()
  const raw = inputValue(html2, 'form_value_input')
  if (!raw) throw new Error('ephoto360: form_value_input kosong')
  const form = JSON.parse(raw)
  form['text[]'] = form.text
  delete form.text

  const r3 = await timed('https://en.ephoto360.com/effect/create-image', {
    method: 'POST', body: new URLSearchParams(form), headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }
  })
  const data = await r3.json().catch(() => null)
  if (!data?.image) throw new Error('ephoto360: ' + String(data?.error || data?.message || 'gambar tidak dibuat').slice(0, 100))
  return buildServer + data.image
}

async function ephotoWithRetry(url, text, tries = 2) {
  let last
  for (let i = 0; i < tries; i++) {
    try { return await ephotoEffect(url, text) } catch (e) { last = e; await sleep(800) }
  }
  throw last
}

// ───────── download / upload ─────────
export async function fetchBuffer(url, { ms = 30000, headers, method, body } = {}) {
  const r = await timed(url, { headers: { accept: 'image/*,*/*', ...(headers || {}) }, method, body }, ms)
  const ct = r.headers.get('content-type') || ''
  const host = new URL(url).host
  if (!r.ok) throw new Error('HTTP ' + r.status + ' dari ' + host)
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length < 80) throw new Error('respon kosong dari ' + host)
  if (buf.length > 25 * 1024 * 1024) throw new Error('file terlalu besar')
  if (/json|text\/html/i.test(ct)) {
    let msg = buf.toString('utf8').slice(0, 120)
    try { const j = JSON.parse(buf.toString('utf8')); msg = j.message || j.error || j.msg || msg } catch {}
    throw new Error('API ' + host + ': ' + String(msg).replace(/\s+/g, ' ').slice(0, 100))
  }
  return buf
}

/** Upload buffer → URL publik (catbox → tmpfiles → 0x0), untuk API yang minta image_url. */
export async function uploadPublic(buf, filename = 'image.jpg') {
  const errs = []
  const mime = /png$/i.test(filename) ? 'image/png' : 'image/jpeg'
  try {
    const fd = new FormData(); fd.append('reqtype', 'fileupload'); fd.append('fileToUpload', new Blob([buf], { type: mime }), filename)
    const r = await timed('https://catbox.moe/user/api.php', { method: 'POST', body: fd }, 40000)
    const t = (await r.text()).trim(); if (/^https?:\/\//.test(t)) return t; errs.push('catbox')
  } catch { errs.push('catbox') }
  try {
    const fd = new FormData(); fd.append('file', new Blob([buf], { type: mime }), filename)
    const r = await timed('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: fd }, 40000)
    const j = await r.json(); const u = j?.data?.url
    if (u) return u.replace('tmpfiles.org/', 'tmpfiles.org/dl/').replace('http://', 'https://')
    errs.push('tmpfiles')
  } catch { errs.push('tmpfiles') }
  try {
    const fd = new FormData(); fd.append('file', new Blob([buf], { type: mime }), filename)
    const r = await timed('https://0x0.st', { method: 'POST', body: fd }, 40000)
    const t = (await r.text()).trim(); if (/^https?:\/\//.test(t)) return t; errs.push('0x0')
  } catch { errs.push('0x0') }
  throw new Error('upload gambar gagal (' + errs.join(', ') + ')')
}

const toBuf = (b) => Buffer.isBuffer(b) ? b : Buffer.from(b || [])
const isImageMedia = (m) => {
  if (!m) return false
  const t = String(m.type || '').toLowerCase(), mime = String(m.mimeType || m.mime || '').toLowerCase()
  return t === 'photo' || t === 'image' || mime.startsWith('image/')
}

/** Ambil gambar: foto di pesan sendiri → foto di reply → null. */
export async function getImageInput(ctx) {
  const { client, msg } = ctx
  try {
    if (isImageMedia(msg?.media)) {
      const b = toBuf(await client.downloadAsBuffer(msg.media))
      if (b.length > 80 && b.length <= MAX_IMG) return b
    }
  } catch {}
  try {
    const q = await client.getReplyTo(msg).catch(() => null)
    if (q && isImageMedia(q.media)) {
      const b = toBuf(await client.downloadAsBuffer(q.media))
      if (b.length > 80 && b.length <= MAX_IMG) return b
    }
  } catch {}
  return null
}

/** Foto profil pengirim. */
export async function getAvatar(ctx) {
  const { client, msg } = ctx
  const u = msg?.sender
  if (!u) return null
  try {
    if (u.photo && typeof client.downloadAsBuffer === 'function') {
      const b = toBuf(await client.downloadAsBuffer(u.photo.big ?? u.photo)); if (b.length > 80) return b
    }
  } catch {}
  try {
    if (typeof client.getProfilePhotos === 'function') {
      const ph = await client.getProfilePhotos(u, { limit: 1 })
      const first = Array.isArray(ph) ? ph[0] : ph?.photos?.[0]
      if (first) { const b = toBuf(await client.downloadAsBuffer(first)); if (b.length > 80) return b }
    }
  } catch {}
  return null
}

async function repliedText(ctx) {
  try { const q = await ctx.client.getReplyTo(ctx.msg).catch(() => null); return String(q?.text || '').trim() } catch { return '' }
}

// PNG 1x1 abu-abu sebagai avatar terakhir bila tidak ada foto sama sekali
const BLANK_AVATAR = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

// ───────── handler utama ─────────
/** @returns {Promise<boolean>} true bila command ditangani backend ini */
export async function backendMaker(ctx, key, text, h) {
  const { sendPhoto, sendHtml, usageHtml, esc, senderName } = h
  const prefix = ctx.prefix || '.'
  const usage = async (c, contoh, desc) => { await sendHtml(ctx, usageHtml(ctx, c, contoh, desc), { title: c }); return true }
  const photo = async (buf, caption, name) => { await sendPhoto(ctx, buf, caption, name); return true }

  // 1) ephoto360 text effect
  if (EPHOTO[key]) {
    if (!text) return usage(key, 'Veyra Userbot', 'Text effect (ephoto360): ' + key)
    const imageUrl = await ephotoWithRetry(EPHOTO[key], text.slice(0, 60))
    return photo(await fetchBuffer(imageUrl, { ms: 40000 }), '✅ ' + key + '\n> Text: ' + text.slice(0, 60), key + '.png')
  }

  switch (key) {
    case 'iqc': case 'iqc2': {
      const t = text || await repliedText(ctx)
      if (!t) return usage(key, 'Halo dunia', 'Fake quote iOS. Bisa juga reply pesan teks.')
      let url
      if (key === 'iqc2') {
        const providers = ['INDOSAT', 'TELKOMSEL', 'XL', 'TRI', 'SMARTFREN', 'WIFI']
        const provider = providers[Math.floor(Math.random() * providers.length)]
        const jam = new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }).replace('.', ':')
        url = 'https://api.nexray.eu.cc/maker/v1/iqc?text=' + encodeURIComponent(t) + '&provider=' + provider + '&jam=' + encodeURIComponent(jam) + '&baterai=' + (10 + Math.floor(Math.random() * 90))
      } else {
        url = 'https://my.izuka-api.xyz/api/canvas/iqc?text=' + encodeURIComponent(t)
      }
      return photo(await fetchBuffer(url), '📱 ' + key.toUpperCase(), key + '.png')
    }

    case 'musiccard': {
      const img = await getImageInput(ctx)
      if (!img || !text) return usage('musiccard', 'Perfect|Ed Sheeran', 'Kirim/reply FOTO dengan caption: ' + prefix + 'musiccard judul|artis')
      const [judul, artis] = text.split('|').map(s => s.trim())
      const nama = artis || senderName(ctx)
      const imageUrl = await uploadPublic(img)
      const url = 'https://api.nexray.eu.cc/canvas/musiccard?judul=' + encodeURIComponent(judul || text) + '&nama=' + encodeURIComponent(nama) + '&image_url=' + encodeURIComponent(imageUrl)
      return photo(await fetchBuffer(url, { ms: 45000 }), '🎧 ' + (judul || text) + ' — ' + nama, 'musiccard.png')
    }

    case 'balogo': {
      const parts = text.split(/[&,]/).map(s => s.trim()).filter(Boolean)
      if (parts.length < 2) return usage('balogo', 'Blue & Archive', 'Logo Blue Archive (2 teks dipisah & atau ,)')
      const url = 'https://api.nexray.web.id/maker/balogo?text=' + encodeURIComponent(parts[0]) + ' ' + encodeURIComponent(parts[1])
      return photo(await fetchBuffer(url, { ms: 45000 }), '🎮 BA Logo: ' + parts[0] + ' ' + parts[1], 'balogo.png')
    }

    case 'gura': {
      const img = await getImageInput(ctx)
      if (!img) return usage('gura', '(kirim / reply foto)', 'Efek Gura untuk foto')
      const url = 'https://api.nexray.eu.cc/canvas/gura?url=' + encodeURIComponent(await uploadPublic(img))
      return photo(await fetchBuffer(url, { ms: 45000 }), '🦈 RAWWRR! Gura is here!', 'gura.png')
    }

    case 'boardingpass': {
      if (!text) return usage('boardingpass', 'Alex', 'NASA Boarding Pass')
      const url = 'https://zelapi.eu.cc/canvas/boardingpass?name=' + encodeURIComponent(text) + '&apikey=' + encodeURIComponent(KEY_ZEL)
      return photo(await fetchBuffer(url), '🚀 NASA Boarding Pass for ' + text, 'boardingpass.png')
    }

    case 'juarabadminton': {
      if (!text) return usage('juarabadminton', 'Alex', 'Sertifikat juara badminton')
      const url = 'https://api.theresav.biz.id/canvas/cbadminton?text=' + encodeURIComponent(text) + '&apikey=' + encodeURIComponent(KEY_THERESAV)
      return photo(await fetchBuffer(url), '🏸 Certificate of Badminton for ' + text, 'badminton.png')
    }

    case 'fakecall': case 'fakecall-2': case 'fakecallandro': case 'fakecallios': {
      const ios = key === 'fakecallios' || /^ios\s+/i.test(text)
      const body = text.replace(/^ios\s+/i, '').trim()
      if (!body.includes('|')) {
        await sendHtml(ctx, '<h2>📞 FAKE CALL</h2><table bordered striped compact><tr><th>Android</th><td><code>' + esc(prefix) + 'fakecall Nama | 03:33</code></td></tr><tr><th>iOS</th><td><code>' + esc(prefix) + 'fakecall ios Nama | 03:33</code></td></tr></table><blockquote>Reply/kirim foto untuk avatar; tanpa foto dipakai foto profilmu.</blockquote>', { title: 'fakecall' })
        return true
      }
      const [nama, durasi] = body.split('|').map(s => s.trim())
      if (!nama || !durasi) return usage('fakecall', 'Zann | 03:33:33', 'Nama dan durasi wajib diisi')
      const avatar = (await getImageInput(ctx)) || (await getAvatar(ctx)) || BLANK_AVATAR
      const fd = new FormData()
      fd.append('avatarUrl', new Blob([avatar], { type: 'image/jpeg' }), 'avatar.jpg')
      fd.append('name', nama); fd.append('duration', durasi)
      const buf = await fetchBuffer('https://my.izuka-api.xyz/api/canvas/' + (ios ? 'fakecall-ios' : 'fakecall-android'), { method: 'POST', body: fd, ms: 45000 })
      return photo(buf, '📞 ' + nama + ' • ' + durasi, 'fakecall.png')
    }

    case 'tiktokchat': {
      if (!text.includes('|')) return usage('tiktokchat', 'Zann | Halo, hari ini cerah ya!', 'Fake chat TikTok. Reply/kirim foto avatar (opsional)')
      const img = (await getImageInput(ctx)) || (await getAvatar(ctx)) || BLANK_AVATAR
      const [username, ...rest] = text.split('|')
      const fd = new FormData()
      fd.append('username', username.trim()); fd.append('text', rest.join('|').trim())
      fd.append('avatar', new Blob([img], { type: 'image/jpeg' }), 'avatar.jpg')
      return photo(await fetchBuffer('https://my.izuka-api.xyz/api/canvas/tiktok-chat', { method: 'POST', body: fd, ms: 60000 }), '🎵 TikTok Chat', 'tiktokchat.png')
    }

    case 'fakeml': {
      if (!text) return usage('fakeml', 'Zann', 'Profil Mobile Legends palsu. Reply/kirim foto avatar (opsional)')
      const img = (await getImageInput(ctx)) || (await getAvatar(ctx)) || BLANK_AVATAR
      const url = 'https://api.nexray.web.id/maker/fakelobyml?avatar=' + encodeURIComponent(await uploadPublic(img)) + '&nickname=' + encodeURIComponent(text)
      return photo(await fetchBuffer(url, { ms: 45000 }), '🎮 Fake ML • ' + text, 'fakeml.png')
    }

    case 'faketweet': case 'fake-tweet': case 'tweet': {
      const parts = text.split('|').map(s => s.trim()).filter((s, i) => !(i === 0 && s === ''))
      if (parts.length < 3) return usage('fake-tweet', 'Nama | username | Teks tweet', 'Tweet palsu. Reply/kirim foto untuk avatar')
      const avatarBuf = (await getImageInput(ctx)) || (await getAvatar(ctx))
      const avatar = avatarBuf ? await uploadPublic(avatarBuf).catch(() => '') : ''
      const comment = parts.slice(2).join(' | ')
      if (!KEY_OBSCURA) {
        // tanpa OBSCURA_KEY → backend publik some-random-api (tetap gambar asli)
        const url = 'https://some-random-api.com/canvas/misc/tweet?displayname=' + encodeURIComponent(parts[0]) + '&username=' + encodeURIComponent(parts[1]) + '&comment=' + encodeURIComponent(comment.slice(0, 200)) + '&avatar=' + encodeURIComponent(avatar || 'https://cdn-icons-png.flaticon.com/512/1144/1144760.png')
        return photo(await fetchBuffer(url), '🐦 Tweet', 'tweet.png')
      }
      const body = { text: comment, avatar: avatar || 'https://img1.pixhost.to/images/10801/670256545_upload.jpg', name: parts[0], username: parts[1], theme: 'dim', verified: 'true', retweets: '0', likes: '0', client: 'Twitter for iPhone' }
      const buf = await fetchBuffer('https://api.obscuraworks.org/api/maker/tweet', { method: 'POST', body: JSON.stringify(body), headers: { Accept: 'application/json, image/*', Authorization: 'Bearer ' + KEY_OBSCURA, 'Content-Type': 'application/json' }, ms: 45000 })
      return photo(buf, '🐦 Tweet', 'tweet.png')
    }

    case 'img2ios': case 'fakeimgios': {
      const img = await getImageInput(ctx)
      if (!img) return usage(key, '(kirim / reply foto)', 'Ubah foto jadi tampilan chat iOS')
      const url = 'https://kazztzyy.my.id/api/maker/img2ios?image=' + encodeURIComponent(await uploadPublic(img))
      return photo(await fetchBuffer(url, { ms: 45000 }), '📱 iOS Style', 'img2ios.png')
    }
  }
  return false
}
