/**
 * .trackip — Lookup IP (multi provider fallback)
 * Port dari Elysia tools (ipwho / ip-api / ipapi)
 */
export const meta = {
  title: 'Track IP',
  description: 'Lacak informasi publik dari alamat IP.',
  usage: '{prefix}trackip <ip>',
  category: 'Tools',
  emoji: 'search',
  aliases: ['ip', 'iplookup', 'trackipv2']
}

function esc(v = '') {
  return String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}

async function lookup(ip) {
  const errors = []
  // 1 ipwho.is
  try {
    const d = await fetchJson(`https://ipwho.is/${ip}`)
    if (d?.success !== false && (d.ip || d.latitude)) {
      return {
        ip: d.ip || ip,
        country: d.country,
        region: d.region || d.region_name,
        city: d.city,
        isp: d.connection?.isp || d.isp,
        org: d.connection?.org || d.org,
        lat: d.latitude,
        lon: d.longitude,
        timezone: d.timezone?.id || d.timezone,
        source: 'ipwho.is'
      }
    }
  } catch (e) { errors.push('ipwho:' + e.message) }

  // 2 ip-api
  try {
    const d = await fetchJson(`http://ip-api.com/json/${ip}?fields=status,message,country,regionName,city,isp,org,lat,lon,timezone,query`)
    if (d?.status === 'success') {
      return {
        ip: d.query || ip,
        country: d.country,
        region: d.regionName,
        city: d.city,
        isp: d.isp,
        org: d.org,
        lat: d.lat,
        lon: d.lon,
        timezone: d.timezone,
        source: 'ip-api.com'
      }
    }
  } catch (e) { errors.push('ip-api:' + e.message) }

  // 3 ipapi.co
  try {
    const d = await fetchJson(`https://ipapi.co/${ip}/json`)
    if (!d?.error) {
      return {
        ip: d.ip || ip,
        country: d.country_name || d.country,
        region: d.region,
        city: d.city,
        isp: d.org,
        org: d.org,
        lat: d.latitude,
        lon: d.longitude,
        timezone: d.timezone,
        source: 'ipapi.co'
      }
    }
  } catch (e) { errors.push('ipapi:' + e.message) }

  throw new Error(errors.join(' | ') || 'Semua provider gagal')
}

export async function execute(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  const ip = String(ctx.rawArgs || '').trim().split(/\s+/)[0]
  if (!ip || !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
    return client.sendText(msg.chat.id, `Contoh: ${prefix}trackip 103.217.224.106`, { replyTo: msg.id })
  }

  const wait = await client.sendText(msg.chat.id, '⏳ Melacak IP…', { replyTo: msg.id })
  try {
    const d = await lookup(ip)
    const maps = (d.lat != null && d.lon != null)
      ? `https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lon}&zoom=12`
      : ''
    const html = `<h2>🌐 Track IP</h2>
<table bordered striped>
<tr><th>Field</th><th>Detail</th></tr>
<tr><th>IP</th><td><code>${esc(d.ip)}</code></td></tr>
<tr><th>Negara</th><td>${esc(d.country || '-')}</td></tr>
<tr><th>Region</th><td>${esc(d.region || '-')}</td></tr>
<tr><th>Kota</th><td>${esc(d.city || '-')}</td></tr>
<tr><th>ISP</th><td>${esc(d.isp || '-')}</td></tr>
<tr><th>Org</th><td>${esc(d.org || '-')}</td></tr>
<tr><th>Timezone</th><td>${esc(d.timezone || '-')}</td></tr>
<tr><th>Koordinat</th><td><code>${esc(d.lat ?? '-')}, ${esc(d.lon ?? '-')}</code></td></tr>
<tr><th>Sumber</th><td>${esc(d.source)}</td></tr>
</table>
${maps ? `<p>🗺️ <a href="${esc(maps)}">OpenStreetMap</a></p>` : ''}
<footer>${esc(process.env.WATERMARK_TEXT || 'Userbot by @celineveyra')}</footer>`
    try { if (wait?.id) await client.deleteMessages(msg.chat.id, [wait.id]).catch(() => {}) } catch {}
    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      return client.sendText(msg.chat.id, `IP ${d.ip}\n${d.city}, ${d.region}, ${d.country}\nISP: ${d.isp}\n${d.lat},${d.lon}`, { replyTo: msg.id })
    }
  } catch (e) {
    const err = String(e?.message || e).slice(0, 200)
    try { if (wait?.id) await client.editMessage(msg.chat.id, wait.id, '❌ ' + err) }
    catch { await client.sendText(msg.chat.id, '❌ ' + err, { replyTo: msg.id }) }
  }
}

export default function register({ registry }) {
  if (registry.get('trackip')) return
  registry.register(['trackip', 'ip', 'iplookup', 'trackipv2'], execute, {
    primary: 'trackip', description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji, aliases: meta.aliases, title: meta.title
  })
}
