/**
 * Alight Motion Premium — pola sama dengan bot WhatsApp (Elysia).
 *
 *   .amprem <email>   → API kirim magic link ke email tersebut
 *   (tempel link "Sign in to Alight Creative" dari email ke chat mana pun)
 *                     → bot MENDETEKSI link itu otomatis dan langsung mengklaim premium.
 *   .amverify <link>  → verifikasi manual (atau reply pesan berisi link, email opsional)
 *   .batalkan         → batalkan sesi menunggu link
 *
 * API  : {AM_PREMIUM_API_BASE}/api/amprem/link  dan  /api/amprem/claim
 * Env  : AM_PREMIUM_API_BASE (default https://am.zervida.my.id)
 */
import { premiumEmoji } from '../core/helpers/rich-ui.js'

export const meta = {
  title: 'AM Premium',
  description: 'Alight Motion Premium: kirim magic link ke email, tempel link → otomatis aktif.',
  usage: '{prefix}amprem <email>',
  category: 'Create App Premium',
  emoji: 'premium',
  aliases: ['ampremium', 'alightmotionprem', 'amverify', 'amverif']
}

const SESSION_TTL_MS = Math.max(60_000, Number(process.env.AM_PREMIUM_SESSION_MS || 10 * 60_000))
const EMAIL_RE = /[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+/
const LINK_RE = /https?:\/\/alight-creative\.firebaseapp\.com\/[^\s<>"']+/i

/** Terima base lama (…/api) maupun baru; host lama yang sudah mati (neonode) diabaikan. */
export function apiBase() {
  let base = String(process.env.AM_PREMIUM_API_BASE || '').trim().replace(/\/+$/, '')
  if (!base || /neonode/i.test(base)) base = 'https://am.zervida.my.id'
  return base.replace(/\/api$/i, '')
}

// sesi menunggu link: selfId → [{ email, chatId, msgId, at }]
const sessions = globalThis[Symbol.for('veyra.amprem.sessions.v2')] || new Map()
globalThis[Symbol.for('veyra.amprem.sessions.v2')] = sessions

const esc = (v = '') => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim())

function pruneSessions(selfId) {
  const now = Date.now()
  const list = (sessions.get(String(selfId)) || []).filter((s) => now - s.at < SESSION_TTL_MS)
  if (list.length) sessions.set(String(selfId), list)
  else sessions.delete(String(selfId))
  return list
}

function addSession(selfId, row) {
  const list = pruneSessions(selfId).filter((s) => s.email.toLowerCase() !== row.email.toLowerCase())
  list.push({ ...row, at: Date.now() })
  sessions.set(String(selfId), list.slice(-20))
}

function takeSession(selfId, pred) {
  const list = pruneSessions(selfId)
  const idx = pred ? list.findIndex(pred) : list.length - 1
  if (idx < 0) return null
  const [row] = list.splice(idx, 1)
  if (list.length) sessions.set(String(selfId), list)
  else sessions.delete(String(selfId))
  return row
}

function friendlyError(error, status) {
  const raw = String(error?.message || error || '').trim()
  if (status === 530 || status === 502 || status === 503 || status === 504 || /ECONNREFUSED|ENOTFOUND|fetch failed|timeout|aborted/i.test(raw)) {
    return `Server API Alight Motion sedang tidak bisa dihubungi${status ? ` (HTTP ${status})` : ''}. Coba lagi beberapa menit lagi.`
  }
  return raw || 'Terjadi kesalahan'
}

async function postJson(path, body, timeoutMs = 45_000) {
  let res
  try {
    res = await fetch(`${apiBase()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    })
  } catch (error) {
    return { ok: false, status: 0, data: {}, error: friendlyError(error, 0) }
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const why = data?.error || data?.message || ''
    return { ok: false, status: res.status, data, error: why ? String(why) : friendlyError('', res.status) }
  }
  return { ok: true, status: res.status, data, error: '' }
}

const isPremiumResponse = (d = {}) => d.status === 'premium' || d.success === true || d.premium === true

const E = (name) => premiumEmoji(name)

/** Kartu rapi: judul + tabel + catatan. Semua ikon memakai emoji premium (bukan unicode biasa). */
function card({ icon = 'premium', title, rows = [], note = '' }) {
  const body = rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')
  return `<h2>${E(icon)} ${esc(title)}</h2>
${rows.length ? `<table bordered striped>${body}</table>` : ''}
${note ? `<blockquote>${note}</blockquote>` : ''}`
}

/** Kirim rich; kalau gagal kirim teks POLOS (tanpa tag HTML) — tidak pernah menampilkan HTML mentah. */
async function reply(ctx, html, plain) {
  try {
    if (typeof ctx.rich?.reply === 'function') {
      const r = await ctx.rich.reply(html, { title: 'AM Premium', description: String(plain).split('\n')[0].slice(0, 80) })
      if (r && r.ok !== false) return r
    }
  } catch {}
  return ctx.msg.replyText(String(plain).replace(/<[^>]+>/g, ''))
}

const mins = () => Math.round(SESSION_TTL_MS / 60000)

/** Panduan lengkap .amprem + .amverify. */
function guide(prefix) {
  const p = esc(prefix)
  return `<h2>${E('premium')} ALIGHT MOTION PREMIUM</h2>
<p>Aktifkan Alight Motion Premium dalam 3 langkah mudah.</p>
<table bordered striped>
<tr><th>${E('rocket')} Langkah</th><th>${E('module')} Perintah</th></tr>
<tr><td><b>1.</b> Minta magic link ke email</td><td><code>${p}amprem emailkamu@gmail.com</code></td></tr>
<tr><td><b>2.</b> Buka inbox / spam, salin link <b>Sign in to Alight Creative</b></td><td>—</td></tr>
<tr><td><b>3.</b> Verifikasi link tadi</td><td><code>${p}amverify https://alight-creative.firebaseapp.com/...</code></td></tr>
</table>
<blockquote>${E('sparkle')} <b>Lebih mudah:</b> setelah langkah 1, cukup <b>tempel link</b> langsung ke chat — bot mendeteksi &amp; mengaktifkan otomatis tanpa perintah. Atau <b>reply</b> pesan berisi link lalu ketik <code>${p}amverify</code>.</blockquote>
<table bordered striped>
<tr><th>${E('tag')} Perintah</th><th>${E('info')} Fungsi</th></tr>
<tr><td><code>${p}amprem &lt;email&gt;</code></td><td>Kirim magic link ke email</td></tr>
<tr><td><code>${p}amverify &lt;link&gt;</code></td><td>Verifikasi link &amp; aktifkan premium</td></tr>
<tr><td><code>${p}amverify &lt;email&gt; &lt;link&gt;</code></td><td>Verifikasi dengan email tertentu</td></tr>
<tr><td><code>${p}batalkan</code></td><td>Batalkan sesi menunggu link</td></tr>
</table>
<blockquote>${E('time')} Sesi berlaku <b>${mins()} menit</b> setelah <code>${p}amprem</code>. Link hanya bisa dipakai sekali &amp; harus yang terbaru.</blockquote>`
}

const guidePlain = (p) =>
  `ALIGHT MOTION PREMIUM\n\n1. ${p}amprem emailkamu@gmail.com\n2. Buka inbox/spam, salin link "Sign in to Alight Creative"\n3. ${p}amverify <link>\n\nAtau tempel link langsung ke chat (otomatis). Reply pesan link + ${p}amverify juga bisa.\n${p}batalkan = batalkan sesi (${mins()} menit).`

async function claim(ctx, email, link) {
  const { msg } = ctx
  const working = await msg.replyText(`⏳ Memverifikasi link & mengaktifkan Alight Motion Premium untuk ${email}…`).catch(() => null)
  const r = await postJson('/api/amprem/claim', { email, link }, 60_000)

  const done = async (html, plain) => {
    try { await working?.delete?.() } catch {}
    return reply(ctx, html, plain)
  }

  if (r.ok && isPremiumResponse(r.data)) {
    return done(
      card({
        icon: 'check',
        title: 'ALIGHT MOTION PREMIUM AKTIF',
        rows: [[`${E('user')} Email`, `<code>${esc(email)}</code>`], [`${E('premium')} Status`, '<b>PREMIUM AKTIF</b>']],
        note: `${E('sparkle')} Buka kembali aplikasi Alight Motion kamu untuk menikmati fitur premium.`
      }),
      `✅ Alight Motion Premium AKTIF\nEmail: ${email}\nBuka kembali aplikasi Alight Motion.`
    )
  }
  const why = r.error || r.data?.error || r.data?.message || 'Klaim belum berhasil. Coba lagi beberapa saat.'
  // sesi dikembalikan supaya bisa kirim link lain tanpa mengulang .amprem
  if (r.status !== 530 && r.status < 500) addSession(ctx.self.id, { email, chatId: msg.chat.id, msgId: msg.id })
  const p = esc(ctx.prefix || process.env.DEFAULT_PREFIX || '.')
  return done(
    card({
      icon: 'cancel',
      title: 'VERIFIKASI GAGAL',
      rows: [[`${E('user')} Email`, `<code>${esc(email)}</code>`], [`${E('info')} Alasan`, esc(why)]],
      note: `${E('time')} Pastikan link <b>terbaru</b> & belum dipakai. Kirim ulang link yang benar (<code>${p}amverify &lt;link&gt;</code>) atau minta link baru dengan <code>${p}amprem ${esc(email)}</code>.`
    }),
    `❌ Verifikasi gagal\nEmail: ${email}\n${why}\nKirim ulang link terbaru atau jalankan ${ctx.prefix || '.'}amprem lagi.`
  )
}

/** Hook: teks biasa dari akun sendiri berisi link Alight Creative → klaim otomatis. */
export async function ownTextHook(ctx) {
  const text = String(ctx.msg?.text || '')
  const link = text.match(LINK_RE)?.[0]
  if (!link) return
  const selfId = ctx.self.id
  const list = pruneSessions(selfId)
  if (!list.length) return // tidak ada sesi menunggu → abaikan diam-diam

  // prioritas: email disebut di pesan → balasan ke pesan status → sesi terbaru di chat itu → sesi terbaru
  const mentioned = (text.match(new RegExp(EMAIL_RE, 'g')) || []).map((e) => e.toLowerCase())
  const replyTo = Number(ctx.msg?.replyToMessage?.id || ctx.msg?.replyToMessageId || 0)
  const sess =
    takeSession(selfId, (s) => mentioned.includes(s.email.toLowerCase())) ||
    (replyTo ? takeSession(selfId, (s) => s.msgId === replyTo) : null) ||
    takeSession(selfId, (s) => s.chatId === ctx.msg.chat.id) ||
    takeSession(selfId)
  if (!sess) return
  return claim(ctx, sess.email, link)
}

export async function execute(ctx) {
  const prefix = ctx.prefix || process.env.DEFAULT_PREFIX || '.'
  const p = esc(prefix)
  const cmd = String(ctx.command || 'amprem').toLowerCase()
  const text = String(ctx.rawArgs || '').trim()
  const selfId = ctx.self.id

  if (cmd === 'batalkan') {
    const n = pruneSessions(selfId).length
    sessions.delete(String(selfId))
    return reply(
      ctx,
      card({ icon: 'cancel', title: 'SESI DIBATALKAN', note: n ? `${E('check')} ${n} sesi menunggu link dibatalkan.` : `${E('info')} Tidak ada sesi yang sedang berjalan.` }),
      n ? `🛑 ${n} sesi AM Premium dibatalkan.` : 'ℹ️ Tidak ada sesi AM Premium yang berjalan.'
    )
  }

  // ── .amverify [email] <link>  (atau reply pesan berisi link) ──
  if (cmd === 'amverify' || cmd === 'amverif') {
    let src = text
    if (!LINK_RE.test(src)) {
      try {
        const q = await ctx.client.getReplyTo(ctx.msg)
        src = `${src} ${q?.text || q?.raw?.message || ''}`
      } catch {}
    }
    const vLink = src.match(LINK_RE)?.[0] || ''
    if (!vLink) return reply(ctx, guide(prefix), guidePlain(prefix))
    const vEmail = (src.replace(vLink, ' ').match(EMAIL_RE) || [])[0] || ''
    const useEmail = vEmail || takeSession(selfId, (s) => s.chatId === ctx.msg.chat.id)?.email || takeSession(selfId)?.email || ''
    if (!validEmail(useEmail)) {
      return reply(
        ctx,
        card({
          icon: 'cancel',
          title: 'EMAIL BELUM ADA',
          rows: [[`${E('module')} Solusi 1`, `<code>${p}amprem emailkamu@gmail.com</code> lalu <code>${p}amverify &lt;link&gt;</code>`], [`${E('module')} Solusi 2`, `<code>${p}amverify emailkamu@gmail.com &lt;link&gt;</code>`]],
          note: `${E('info')} Sesi habis (${mins()} menit) atau belum pernah menjalankan <code>${p}amprem</code>.`
        }),
        `Email belum ada.\n${prefix}amprem emailkamu@gmail.com lalu ${prefix}amverify <link>\natau ${prefix}amverify emailkamu@gmail.com <link>`
      )
    }
    return claim(ctx, useEmail, vLink)
  }

  // ── .amprem ──
  if (!text || /^(help|\?)$/i.test(text)) return reply(ctx, guide(prefix), guidePlain(prefix))

  const link = text.match(LINK_RE)?.[0] || ''
  const email = (text.replace(link, ' ').match(EMAIL_RE) || [])[0] || ''

  // Kompatibilitas: ".amprem email <link>" langsung klaim
  if (link) {
    const useEmail = email || pruneSessions(selfId).at(-1)?.email || ''
    if (!validEmail(useEmail)) return reply(ctx, guide(prefix), guidePlain(prefix))
    return claim(ctx, useEmail, link)
  }

  if (!validEmail(email)) {
    return reply(
      ctx,
      card({
        icon: 'cancel',
        title: 'EMAIL TIDAK VALID',
        rows: [[`${E('module')} Format`, `<code>${p}amprem emailkamu@gmail.com</code>`]],
        note: `${E('info')} Ketik <code>${p}amprem</code> untuk melihat panduan lengkap.`
      }),
      `Email tidak valid.\nContoh: ${prefix}amprem emailkamu@gmail.com\nKetik ${prefix}amprem untuk panduan.`
    )
  }

  const progress = await ctx.msg.replyText(`⏳ Mengirim magic link ke ${email}…`).catch(() => null)
  const r = await postJson('/api/amprem/link', { email }, 45_000)
  try { await progress?.delete?.() } catch {}

  if (!r.ok) {
    return reply(
      ctx,
      card({ icon: 'cancel', title: 'GAGAL MENGIRIM LINK', rows: [[`${E('user')} Email`, `<code>${esc(email)}</code>`], [`${E('info')} Alasan`, esc(r.error)]], note: `${E('time')} Coba lagi beberapa saat.` }),
      `❌ Gagal mengirim magic link\n${r.error}`
    )
  }
  if (r.data?.status === 'premium') {
    return reply(
      ctx,
      card({ icon: 'check', title: 'SUDAH PREMIUM', rows: [[`${E('user')} Email`, `<code>${esc(email)}</code>`], [`${E('premium')} Status`, '<b>PREMIUM</b>']] }),
      `✅ Akun ${email} sudah berstatus PREMIUM.`
    )
  }

  const sent = await reply(
    ctx,
    card({
      icon: 'rocket',
      title: 'MAGIC LINK TERKIRIM',
      rows: [
        [`${E('user')} Email`, `<code>${esc(email)}</code>`],
        [`${E('time')} Batas waktu`, `<b>${mins()} menit</b>`],
        [`${E('module')} Langkah 2`, 'Buka inbox / spam, salin link <b>Sign in to Alight Creative</b>'],
        [`${E('check')} Langkah 3`, `<code>${p}amverify &lt;link&gt;</code> — atau <b>tempel link langsung</b> di chat`]
      ],
      note: `${E('info')} Batalkan: <code>${p}batalkan</code>`
    }),
    `📩 Magic link terkirim ke ${email}\n\nLangkah berikutnya:\n1. Buka inbox/spam, salin link "Sign in to Alight Creative"\n2. ${prefix}amverify <link>  (atau tempel link langsung di chat)\n\nBatas ${mins()} menit • ${prefix}batalkan untuk membatalkan`
  )
  const msgId = Number(sent?.messageId || sent?.id || 0)
  addSession(selfId, { email, chatId: ctx.msg.chat.id, msgId })
  return sent
}

export default function register({ registry }) {
  for (const c of ['amprem', 'ampremium', 'alightmotionprem', 'amverify', 'amverif', 'batalkan']) {
    if (registry.get(c)) continue
    registry.register(c, execute, {
      primary: 'amprem',
      title: meta.title,
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji,
      aliases: meta.aliases
    })
  }
  registry.registerOwnText?.(ownTextHook, { name: 'amprem-autolink', module: 'amprem' })
}
