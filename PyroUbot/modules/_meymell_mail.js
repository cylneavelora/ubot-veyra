// Pembantu khusus tempmail / cekmail / pesanmail, tidak mendaftar command.
export const meta = { hidden: true }
const BASE = 'https://tempail.top/api'
const mailboxes = new Map()
const ownerKey = self => String(self?.id || 'default')

async function request(path, method = 'GET') {
  const res = await fetch(BASE + path, {
    method, signal: AbortSignal.timeout(25000),
    headers: { 'Accept': 'application/json', 'User-Agent': 'Celine/1.0' }
  })
  if (!res.ok) throw new Error(`TempMail HTTP ${res.status}`)
  const body = await res.json()
  if (body?.status !== 'success') throw new Error('Server tempmail belum dapat melayani')
  return body.data
}

async function respond(ctx,text) {
  return ctx.client.sendText(ctx.msg.chat.id, text, { replyTo:ctx.msg.id })
}

export async function createMail(ctx) {
  try {
    const data = await request('/email/create/ApiTempail','POST')
    const email = String(data?.email || '').trim()
    const token = String(data?.email_token || '')
    if (!email || !token) throw new Error('Respons tidak berisi alamat/token email')
    const key = ownerKey(ctx.self)
    let rows = mailboxes.get(key)
    if (!rows) {rows=new Map();mailboxes.set(key,rows)}
    rows.set(email.toLowerCase(), { token, ids: new Set(), expires: Date.parse(data.deleted_in || '') || Date.now()+3600_000 })
    return respond(ctx,`📬 Email sementara: ${email}\n⏰ Kedaluwarsa: ${data.deleted_in || '-'}\n\nCek: ${ctx.prefix}cekmail ${email}`)
  } catch(e) {
    return respond(ctx,`❌ Gagal membuat tempmail: ${String(e?.message || e).slice(0,130)}`)
  }
}

export async function checkMail(ctx) {
  const email = String(ctx.rawArgs || '').trim().toLowerCase()
  if (!email) return respond(ctx, `Contoh: ${ctx.prefix}cekmail nama@email.com`)
  const row = mailboxes.get(ownerKey(ctx.self))?.get(email)
  if (!row) return respond(ctx, '❌ Email ini tidak dibuat oleh akunmu selama sesi bot berjalan.')
  if (row.expires < Date.now()) return respond(ctx, '❌ Email sementara sudah kedaluwarsa.')
  try {
    const data = await request('/messages/' + encodeURIComponent(row.token) + '/ApiTempail')
    const messages = Array.isArray(data?.messages) ? data.messages : []
    if (!messages.length) return respond(ctx,`📭 Belum ada pesan untuk ${email}`)
    for (const item of messages) { if (item.id != null) row.ids.add(String(item.id)) }
    const lines = messages.slice(0,25).map((v,i) => `${i+1}. ${v.subject || '(tanpa subjek)'}\nID: ${v.id}`)
    return respond(ctx, `📨 Pesan masuk ${email}\n\n${lines.join('\n\n')}\n\nBaca: ${ctx.prefix}pesanmail <ID>`)
  } catch (e) {
    return respond(ctx,`❌ Gagal cek inbox: ${String(e?.message || e).slice(0,130)}`)
  }
}

export async function readMail(ctx) {
  const id = String(ctx.rawArgs || '').trim()
  if (!id || id.length > 160 || !/^[\w.-]+$/.test(id)) return respond(ctx,`Contoh: ${ctx.prefix}pesanmail <ID>`)
  const rows = mailboxes.get(ownerKey(ctx.self))
  if (!rows?.size) return respond(ctx, '❌ Buat email sementara dengan .tempmail dahulu.')
  const found = [...rows.values()].some(row => row.expires > Date.now() && row.ids.has(id))
  if (!found) return respond(ctx, '❌ ID pesan tidak ada dalam inbox email yang kamu periksa. Gunakan .cekmail terlebih dahulu.')
  try {
    const data = await request('/message/'+encodeURIComponent(id)+'/ApiTempail')
    const item = Array.isArray(data) ? data[0] : data
    if (!item) throw new Error('Isi pesan tidak ditemukan')
    const body = String(item.content || '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').slice(0,2800)
    return respond(ctx,`📨 Pesan\nSubjek: ${item.subject || '-'}\nDari: ${item.from || item.from_email || '-'}\n\n${body || '(kosong)'}`)
  } catch (e) {
    return respond(ctx,`❌ Gagal membaca pesan: ${String(e?.message || e).slice(0,130)}`)
  }
}
