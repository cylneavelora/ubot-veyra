/**
 * .harilibur — Hari libur nasional Indonesia
 */
export const meta = {
  title: 'Hari Libur',
  description: 'Daftar hari libur nasional Indonesia per tahun.',
  usage: '{prefix}harilibur [tahun]',
  category: 'Tools',
  emoji: 'calendar',
  aliases: ['libur', 'cutibersama']
}

function esc(v=''){return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}

async function loadHolidays(year) {
  const urls = [
    `https://api-harilibur.vercel.app/api?year=${year}`,
    `https://dayoffapi.vercel.app/api?year=${year}`,
    `https://date.nager.at/api/v3/PublicHolidays/${year}/ID`
  ]
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) })
      if (!res.ok) continue
      const data = await res.json()
      const list = Array.isArray(data) ? data : (data?.data || data?.holidays || [])
      if (!list.length) continue
      return list.map((x) => ({
        date: x.holiday_date || x.tanggal || x.date || x.tgl || '-',
        name: x.holiday_name || x.keterangan || x.name || x.localName || x.summary || '-',
        national: x.is_national ?? x.isNationalHoliday ?? true
      }))
    } catch {}
  }
  return null
}

export async function execute(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  const y = parseInt(String(ctx.rawArgs || '').trim(), 10) || new Date().getFullYear()
  const wait = await client.sendText(msg.chat.id, `⏳ Memuat hari libur ${y}…`, { replyTo: msg.id })
  try {
    const list = await loadHolidays(y)
    if (!list?.length) throw new Error('Data tidak tersedia')
    const rows = list.slice(0, 40).map((x) =>
      `<tr><td><code>${esc(x.date)}</code></td><td>${esc(x.name)}</td></tr>`
    ).join('')
    const html = `<h2>📅 Hari Libur ${y}</h2>
<table bordered striped>
<tr><th>Tanggal</th><th>Keterangan</th></tr>
${rows}
</table>
<footer>${esc(process.env.WATERMARK_TEXT || 'Userbot by @celineveyra')}</footer>`
    try { if (wait?.id) await client.deleteMessages(msg.chat.id, [wait.id]).catch(()=>{}) } catch {}
    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      const plain = list.slice(0, 25).map(x => `${x.date} — ${x.name}`).join('\n')
      return client.sendText(msg.chat.id, `Hari Libur ${y}\n${plain}`, { replyTo: msg.id })
    }
  } catch (e) {
    const err = String(e?.message||e).slice(0,180)
    try { if (wait?.id) await client.editMessage(msg.chat.id, wait.id, '❌ '+err) }
    catch { await client.sendText(msg.chat.id, '❌ '+err, { replyTo: msg.id }) }
  }
}

export default function register({ registry }) {
  if (registry.get('harilibur')) return
  registry.register(['harilibur','libur','cutibersama'], execute, {
    primary: 'harilibur', title: meta.title, description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji, aliases: meta.aliases
  })
}
