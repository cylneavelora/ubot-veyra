/**
 * Temp Mail — GuerrillaMail (port dari Celine Veyra V260)
 * .tempmail  → buat email
 * .cektmail  → cek inbox
 */
export const meta = {
  title: 'Temp Mail',
  description: 'Buat & cek email sementara (GuerrillaMail).',
  usage: '{prefix}tempmail • {prefix}cektmail',
  category: 'Tools',
  emoji: 'mail',
  aliases: ['tmail', 'guerrillamail']
}

const UA = 'Mozilla/5.0 CelineUbot/1.0'
const API = 'https://api.guerrillamail.com/ajax.php'

const storeKey = Symbol.for('veyra.tempmail.tokens.v1')
const tokens = globalThis[storeKey] || new Map()
globalThis[storeKey] = tokens

function ownerId(ctx) {
  return String(
    ctx?.self?.id ||
    ctx?.msg?.sender?.id ||
    ctx?.client?.accountKey ||
    ctx?.senderId ||
    'global'
  )
}

async function gm(params) {
  const u = new URL(API)
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v))
  const res = await fetch(u.toString(), {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(20000)
  })
  if (!res.ok) throw new Error('GuerrillaMail HTTP ' + res.status)
  return res.json()
}

async function createTempMail() {
  const d = await gm({ f: 'get_email_address', ip: '127.0.0.1', agent: 'Mozilla' })
  if (!d?.email_addr) throw new Error('Tempmail gagal membuat alamat')
  return { email: d.email_addr, token: d.sid_token, alias: d.alias || '' }
}

async function checkTempMail(token) {
  const d = await gm({ f: 'check_email', sid_token: token, seq: 0 })
  const list = Array.isArray(d?.list) ? d.list : []
  return list.map((m) => ({
    id: m.mail_id,
    from: m.mail_from,
    subject: m.mail_subject,
    excerpt: m.mail_excerpt,
    date: m.mail_date
  }))
}

async function fetchMail(token, mailId) {
  const d = await gm({ f: 'fetch_email', sid_token: token, email_id: mailId })
  return d
}

function esc(v = '') {
  return String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export async function executeTempmail(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  try {
    const data = await createTempMail()
    tokens.set(ownerId(ctx), { token: data.token, email: data.email, at: Date.now() })
    const html = `<h2>📧 Temp Mail</h2>
<table bordered striped>
<tr><th>Field</th><th>Detail</th></tr>
<tr><th>Email</th><td><code>${esc(data.email)}</code></td></tr>
<tr><th>Provider</th><td>GuerrillaMail</td></tr>
</table>
<blockquote>Cek inbox: <code>${esc(prefix)}cektmail</code>
Baca pesan: <code>${esc(prefix)}bacatmail &lt;id&gt;</code></blockquote>
<footer>${esc(process.env.WATERMARK_TEXT || 'Userbot by @celineveyra')}</footer>`
    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      return client.sendText(msg.chat.id, `📧 ${data.email}\nCek: ${prefix}cektmail`, { replyTo: msg.id })
    }
  } catch (e) {
    return client.sendText(msg.chat.id, `❌ Tempmail: ${String(e?.message || e).slice(0, 180)}`, { replyTo: msg.id })
  }
}

export async function executeCektmail(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  const row = tokens.get(ownerId(ctx))
  if (!row?.token) {
    return client.sendText(msg.chat.id, `❌ Belum ada tempmail. Ketik ${prefix}tempmail dulu.`, { replyTo: msg.id })
  }
  try {
    const list = await checkTempMail(row.token)
    if (!list.length) {
      return client.sendText(msg.chat.id, `📭 Inbox kosong untuk ${row.email}`, { replyTo: msg.id })
    }
    const rows = list.slice(0, 10).map((m, i) =>
      `<tr><th>#${i + 1}</th><td><b>${esc(m.subject || '(no subject)')}</b><br>From: ${esc(m.from || '-')}<br>ID: <code>${esc(m.id)}</code><br>${esc((m.excerpt || '').slice(0, 120))}</td></tr>`
    ).join('')
    const html = `<h2>📬 Inbox (${list.length})</h2>
<p><code>${esc(row.email)}</code></p>
<table bordered striped>
<tr><th>#</th><th>Pesan</th></tr>
${rows}
</table>
<blockquote>Baca: <code>${esc(prefix)}bacatmail &lt;id&gt;</code></blockquote>
<footer>${esc(process.env.WATERMARK_TEXT || 'Userbot by @celineveyra')}</footer>`
    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      const plain = list.slice(0, 8).map((m, i) => `${i + 1}. ${m.subject}\nFrom: ${m.from}\nID: ${m.id}`).join('\n\n')
      return client.sendText(msg.chat.id, plain, { replyTo: msg.id })
    }
  } catch (e) {
    return client.sendText(msg.chat.id, `❌ Cek inbox: ${String(e?.message || e).slice(0, 180)}`, { replyTo: msg.id })
  }
}

export async function executeBacatmail(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  const id = String(ctx.rawArgs || '').trim()
  const row = tokens.get(ownerId(ctx))
  if (!row?.token) return client.sendText(msg.chat.id, `❌ Ketik ${prefix}tempmail dulu.`, { replyTo: msg.id })
  if (!id) return client.sendText(msg.chat.id, `Contoh: ${prefix}bacatmail 123456`, { replyTo: msg.id })
  try {
    const d = await fetchMail(row.token, id)
    const subject = d?.mail_subject || d?.subject || '-'
    const from = d?.mail_from || d?.from || '-'
    const body = String(d?.mail_body || d?.mail_excerpt || d?.body || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3000)
    const html = `<h2>📨 Baca Temp Mail</h2>
<table bordered striped>
<tr><th>From</th><td>${esc(from)}</td></tr>
<tr><th>Subject</th><td>${esc(subject)}</td></tr>
</table>
<pre>${esc(body || '(kosong)')}</pre>
<footer>${esc(process.env.WATERMARK_TEXT || 'Userbot by @celineveyra')}</footer>`
    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      return client.sendText(msg.chat.id, `From: ${from}\nSubj: ${subject}\n\n${body}`, { replyTo: msg.id })
    }
  } catch (e) {
    return client.sendText(msg.chat.id, `❌ Baca gagal: ${String(e?.message || e).slice(0, 180)}`, { replyTo: msg.id })
  }
}

export default function register({ registry }) {
  if (!registry.get('tempmail')) {
    registry.register(['tempmail', 'tmail', 'guerrillamail'], executeTempmail, {
      primary: 'tempmail', title: meta.title, description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji
    })
  }
  if (!registry.get('cektmail')) {
    registry.register(['cektmail', 'cektempmail'], executeCektmail, {
      primary: 'cektmail', title: 'Cek Temp Mail', description: 'Cek inbox GuerrillaMail.', usage: '{prefix}cektmail', category: 'Tools', emoji: 'mail'
    })
  }
  if (!registry.get('bacatmail')) {
    registry.register(['bacatmail', 'readtmail'], executeBacatmail, {
      primary: 'bacatmail', title: 'Baca Temp Mail', description: 'Baca isi email sementara by ID.', usage: '{prefix}bacatmail <id>', category: 'Tools', emoji: 'mail'
    })
  }
}
