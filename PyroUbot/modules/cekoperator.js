/**
 * .cekoperator — Deteksi operator & produk kartu dari prefix nomor
 */
export const meta = {
  title: 'Cek Operator',
  description: 'Cek operator seluler dari nomor HP Indonesia.',
  usage: '{prefix}cekoperator <nomor>',
  category: 'Tools',
  emoji: 'phone',
  aliases: ['operator', 'cekop']
}

const PREFIX = {
  Telkomsel: { '0811': 'Halo', '0812': 'simPATI', '0813': 'simPATI', '0821': 'simPATI', '0822': 'simPATI', '0823': 'Kartu AS', '0851': 'by.U', '0852': 'Kartu AS', '0853': 'Kartu AS' },
  'Indosat Ooredoo': { '0814': 'Matrix / Mentari', '0815': 'Mentari', '0816': 'Mentari', '0855': 'IM3', '0856': 'IM3', '0857': 'IM3', '0858': 'Mentari' },
  XL: { '0817': 'XL', '0818': 'XL', '0819': 'XL', '0859': 'XL', '0877': 'XL', '0878': 'XL' },
  Axis: { '0831': 'Axis', '0832': 'Axis', '0833': 'Axis', '0838': 'Axis' },
  Tri: { '0895': '3 (Tri)', '0896': '3 (Tri)', '0897': '3 (Tri)', '0898': '3 (Tri)', '0899': '3 (Tri)' },
  Smartfren: { '0881': 'Smartfren', '0882': 'Smartfren', '0883': 'Smartfren', '0884': 'Smartfren', '0885': 'Smartfren', '0886': 'Smartfren', '0887': 'Smartfren', '0888': 'Smartfren', '0889': 'Smartfren' }
}

function normalize(num) {
  let s = String(num || '').replace(/\D/g, '')
  if (s.startsWith('62')) s = '0' + s.slice(2)
  return s
}

export async function execute(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  const raw = String(ctx.rawArgs || '').trim()
  if (!raw) return client.sendText(msg.chat.id, `Contoh: ${prefix}cekoperator 081234567890`, { replyTo: msg.id })
  const num = normalize(raw)
  if (num.length < 10) return client.sendText(msg.chat.id, 'Nomor terlalu pendek.', { replyTo: msg.id })
  const head = num.slice(0, 4)
  let found = null
  for (const [op, map] of Object.entries(PREFIX)) {
    if (map[head]) { found = { op, product: map[head], head }; break }
  }
  if (!found) {
    return client.sendText(msg.chat.id, `Prefix ${head} tidak dikenali.\nNomor: ${num}`, { replyTo: msg.id })
  }
  const html = `<h2>📱 Cek Operator</h2>
<table bordered striped>
<tr><th>Field</th><th>Detail</th></tr>
<tr><th>Nomor</th><td><code>${num}</code></td></tr>
<tr><th>Prefix</th><td><code>${found.head}</code></td></tr>
<tr><th>Operator</th><td><b>${found.op}</b></td></tr>
<tr><th>Produk</th><td>${found.product}</td></tr>
</table>
<footer>${process.env.WATERMARK_TEXT || 'Userbot by @celineveyra'}</footer>`
  try {
    if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
    return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
  } catch {
    return client.sendText(msg.chat.id, `${num}\n${found.op} — ${found.product}`, { replyTo: msg.id })
  }
}

export default function register({ registry }) {
  if (registry.get('cekoperator')) return
  registry.register(['cekoperator', 'operator', 'cekop'], execute, {
    primary: 'cekoperator', title: meta.title, description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji, aliases: meta.aliases
  })
}
