/**
 * .cekhosting — Info sederhana domain / hosting via DNS + HTTP
 */
import dns from 'node:dns/promises'

export const meta = {
  title: 'Cek Hosting',
  description: 'Cek DNS & server dasar dari domain.',
  usage: '{prefix}cekhosting <domain>',
  category: 'Tools',
  emoji: 'server',
  aliases: ['hosting', 'whohost']
}

function esc(v=''){return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}

export async function execute(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  let host = String(ctx.rawArgs || '').trim().replace(/^https?:\/\//i, '').split('/')[0].split(':')[0]
  if (!host) return client.sendText(msg.chat.id, `Contoh: ${prefix}cekhosting google.com`, { replyTo: msg.id })
  try {
    let a = [], aaaa = [], ns = [], mx = []
    try { a = await dns.resolve4(host) } catch {}
    try { aaaa = await dns.resolve6(host) } catch {}
    try { ns = await dns.resolveNs(host) } catch {}
    try { mx = (await dns.resolveMx(host)).map(x => `${x.exchange} (prio ${x.priority})`) } catch {}

    let httpInfo = '-'
    try {
      const res = await fetch('https://' + host, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(10000) })
      httpInfo = `HTTP ${res.status} | server: ${res.headers.get('server') || '-'}`
    } catch {
      try {
        const res = await fetch('http://' + host, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(8000) })
        httpInfo = `HTTP ${res.status} | server: ${res.headers.get('server') || '-'}`
      } catch (e) { httpInfo = 'unreachable: ' + String(e.message || e).slice(0, 80) }
    }

    const html = `<h2>🖥️ Cek Hosting</h2>
<table bordered striped>
<tr><th>Field</th><th>Detail</th></tr>
<tr><th>Domain</th><td><code>${esc(host)}</code></td></tr>
<tr><th>A</th><td><code>${esc(a.join(', ') || '-')}</code></td></tr>
<tr><th>AAAA</th><td><code>${esc(aaaa.join(', ') || '-')}</code></td></tr>
<tr><th>NS</th><td><code>${esc(ns.join(', ') || '-')}</code></td></tr>
<tr><th>MX</th><td><code>${esc(mx.join(' | ') || '-')}</code></td></tr>
<tr><th>HTTP</th><td>${esc(httpInfo)}</td></tr>
</table>
<footer>${esc(process.env.WATERMARK_TEXT || 'Userbot by @celineveyra')}</footer>`
    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      return client.sendText(msg.chat.id, `${host}\nA: ${a.join(', ')}\nNS: ${ns.join(', ')}\n${httpInfo}`, { replyTo: msg.id })
    }
  } catch (e) {
    return client.sendText(msg.chat.id, `❌ ${String(e?.message || e).slice(0, 160)}`, { replyTo: msg.id })
  }
}

export default function register({ registry }) {
  if (registry.get('cekhosting')) return
  registry.register(['cekhosting','hosting','whohost'], execute, {
    primary: 'cekhosting', title: meta.title, description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji, aliases: meta.aliases
  })
}
