/**
 * .kodewilayah — Cari kode wilayah / wilayah dari kode (data lokal ringkas + API fallback)
 */
export const meta = {
  title: 'Kode Wilayah',
  description: 'Cari info wilayah Indonesia dari nama atau kode.',
  usage: '{prefix}kodewilayah <nama|kode>',
  category: 'Tools',
  emoji: 'map',
  aliases: ['wilayah', 'kodewil']
}

function esc(v=''){return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}

async function searchWilayah(q) {
  // Nominatim scoped to Indonesia administrative
  const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
    q: q + ', Indonesia',
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
    countrycodes: 'id'
  })
  const res = await fetch(url, {
    headers: { 'User-Agent': process.env.OSINT_QRIS_USER_AGENT || 'CelineUbot/1.0' },
    signal: AbortSignal.timeout(12000)
  })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const rows = await res.json()
  if (!Array.isArray(rows) || !rows.length) return []
  return rows.map((r) => {
    const a = r.address || {}
    return {
      display: r.display_name,
      lat: r.lat,
      lon: r.lon,
      village: a.village || a.suburb || '',
      city: a.city || a.town || a.county || '',
      state: a.state || '',
      postcode: a.postcode || ''
    }
  })
}

export async function execute(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  const q = String(ctx.rawArgs || '').trim()
  if (!q) return client.sendText(msg.chat.id, `Contoh: ${prefix}kodewilayah Bandung`, { replyTo: msg.id })
  const wait = await client.sendText(msg.chat.id, '⏳ Mencari wilayah…', { replyTo: msg.id })
  try {
    const rows = await searchWilayah(q)
    if (!rows.length) throw new Error('Wilayah tidak ditemukan')
    const body = rows.slice(0, 5).map((r, i) =>
      `<tr><th>#${i+1}</th><td>${esc(r.display)}<br><code>${esc(r.lat)}, ${esc(r.lon)}</code>${r.postcode ? `<br>Kode pos: <code>${esc(r.postcode)}</code>` : ''}</td></tr>`
    ).join('')
    const html = `<h2>🗺️ Kode / Wilayah</h2>
<p>Query: <code>${esc(q)}</code></p>
<table bordered striped>
<tr><th>#</th><th>Detail</th></tr>
${body}
</table>
<footer>${esc(process.env.WATERMARK_TEXT || 'Userbot by @celineveyra')}</footer>`
    try { if (wait?.id) await client.deleteMessages(msg.chat.id, [wait.id]).catch(()=>{}) } catch {}
    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      return client.sendText(msg.chat.id, rows[0].display, { replyTo: msg.id })
    }
  } catch (e) {
    const err = String(e?.message||e).slice(0,180)
    try { if (wait?.id) await client.editMessage(msg.chat.id, wait.id, '❌ '+err) }
    catch { await client.sendText(msg.chat.id, '❌ '+err, { replyTo: msg.id }) }
  }
}

export default function register({ registry }) {
  if (registry.get('kodewilayah')) return
  registry.register(['kodewilayah','wilayah','kodewil'], execute, {
    primary: 'kodewilayah', title: meta.title, description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji, aliases: meta.aliases
  })
}
