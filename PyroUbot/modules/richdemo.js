// Meymell Rich inline first-frame test — no Guest Mode or owner relay.
export const meta = {
  title: 'Rich Demo',
  description: 'Uji custom emoji dan tombol Rich asli melalui akun userbot.',
  usage: '{prefix}richdemo [teks]',
  category: 'Tools',
  emoji: 'sparkle',
  aliases: []
}

const safeHtml = (value = '') => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')

export default function register({ registry }) {
  if (registry.get('richdemo')) return
  registry.register('richdemo', async (ctx) => {
    const note = String(ctx.rawArgs || '').trim().slice(0, 180) || 'Emoji custom dari struktur Rich Message, bukan gambar tempelan.'
    const kind = String(ctx.msg?.chat?.type || '').toLowerCase()
    const ownerId = Number(ctx.self?.id || 0)
    const sparkle = '<tg-emoji emoji-id="6206323928512602557">✨</tg-emoji>'
    const arrow = '<tg-emoji emoji-id="5260450573768990626">➡️</tg-emoji>'

    const content = `
<h2>${sparkle} MEYMELL • RICH PREMIUM</h2>
<blockquote>${sparkle} ${safeHtml(note)}</blockquote>
<p>${arrow} Ini dikirim sebagai <b>hasil inline Rich pertama</b> dari userbot, tanpa edit dan tanpa tombol Sinkron.</p>
<table bordered striped compact>
<tr><th>Renderer</th><td><b>Telegram Rich Message</b></td></tr>
<tr><th>Emoji</th><td>${sparkle} ${arrow}</td></tr>
<tr><th>Pengirim</th><td><b>Inline dari akun userbot</b></td></tr>
</table>
<tg-button-row align="center">
${ownerId ? `<tg-button type="callback_data" data="ih:${ownerId}:h:0">${arrow} BUKA HELP</tg-button>` : ''}
<tg-button type="url" url="https://core.telegram.org/bots/api">${sparkle} INFO</tg-button>
</tg-button-row>
<footer>Navigasi satu klik memakai edit Rich. Telegram masih bisa membatasi emoji ketika pesan inline diedit di grup.</footer>`

    try {
      if (typeof ctx.rich?.reply !== 'function') {
        return ctx.msg.replyText('Rich inline tidak tersedia. Periksa versi core/userbot-manager.js.')
      }
      return await ctx.rich.reply(content, {
        title: 'Celine Rich Premium Test',
        description: 'Uji format Rich • emoji + tombol aktif'
      })
    } catch (error) {
      const reason = String(error?.message || error || 'Unknown').slice(0, 140)
      console.warn('[RICH DEMO ERROR]', reason)
      return ctx.msg.replyText(`Tes Rich gagal: ${reason}`)
    }
  }, {
    primary: 'richdemo',
    description: meta.description,
    category: meta.category,
    usage: meta.usage,
    emoji: meta.emoji
  })
}
