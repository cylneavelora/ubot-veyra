# Module Rich API — V41

Semua module JS menerima helper `rich`, `premiumEmoji`, dan `premiumButton`.

Contoh:

```js
export const meta = {
  title: 'Info',
  description: 'Contoh Rich module',
  usage: '{prefix}info',
  emoji: 'star'
}

export async function run({ self, rich }) {
  await rich.reply(`
<h2>${rich.emoji('star')} INFO USERBOT</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} User</th><td><b>@${self.username || self.id}</b></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>ONLINE</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Pesan ini dikirim melalui inline BOT_TOKEN.</blockquote>
  `)
}
```

`rich.reply()` memakai Inline Mode control bot lalu mengirim hasil melalui akun
userbot ke chat yang sama. Karena Rich Message berasal dari bot, custom/premium
emoji dan styled button dapat dirender di chat private maupun group yang
mengizinkan inline bots.

Emoji module bisa berupa:
- key bawaan: `emoji: 'star'`
- raw custom emoji ID: `emoji: '6030643930561778170'`
- object: `emoji: { id: '6030643930561778170', fallback: '⭐' }`

Button:

```js
const keyboard = {
  inline_keyboard: [[
    rich.button('DETAIL', {
      url: 'https://t.me/example',
      style: 'primary',
      emoji: 'rocket'
    })
  ]]
}

await rich.reply(html, { replyMarkup: keyboard })
```

Catatan: jika Inline Mode Telegram dimatikan atau tidak tersedia di suatu chat,
core otomatis fallback ke pesan text biasa. Command asli user tidak dihapus.
