import { richNotice } from './_richkit.js'

export const meta = {
  title: 'Ongner',
  description: 'Kumpulan respon owner, status dan premium reaction card.',
  usage: '{prefix}cping • {prefix}calive • {prefix}p • {prefix}love • dll',
  category: 'Owner',
  emoji: 'crown'
}

const thumbArt = `‡‡‡‡‡‡‡‡‡‡‡‡▄▄▄▄
‡‡‡‡‡‡‡‡‡‡‡█‡‡‡‡█
‡‡‡‡‡‡‡‡‡‡‡█‡‡‡‡█
‡‡‡‡‡‡‡‡‡‡█‡‡‡‡‡█
‡‡‡‡‡‡‡‡‡█‡‡‡‡‡‡█
██████▄▄█‡‡‡‡‡‡████████▄
▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█
▓▓▓▓▓▓█████‡‡‡‡‡‡‡‡‡‡‡‡██
█████‡‡‡‡‡‡‡██████████`

function reactionCard(rich, title, icon) {
  return rich.reply(`
<h2>${rich.emoji(icon)} ${title}</h2>
<table bordered striped>
<tr><th>${rich.emoji('premium')} Mode</th><td><b>PREMIUM RICH REACTION</b></td></tr>
<tr><th>${rich.emoji('check')} Status</th><td><b>TERKIRIM</b></td></tr>
</table>
<blockquote>${rich.emoji(icon)} Reaction source lama dikonversi menjadi Rich premium card agar tidak memakai emoji biasa.</blockquote>`, {
    title,
    description: 'Premium Rich reaction'
  })
}

export default function register({ registry }) {
  registry.register('padaonga', async ({ rich }) => {
    return rich.reply(`
<h2>${rich.emoji('status')} PADA ON GA</h2>
<blockquote><code>${thumbArt}</code></blockquote>
<table bordered striped>
<tr><th>${rich.emoji('check')} Status</th><td><b>ON</b></td></tr>
</table>`, {
      title: 'Pada On Ga',
      description: 'Status Rich'
    })
  }, {
    description: 'Respon status versi source lama.',
    usage: '{prefix}padaonga',
    emoji: 'status'
  })

  registry.register('boysz', async ({ rich }) => {
    return richNotice(rich, {
      title: 'BOYSZ PROFILE',
      icon: 'premium',
      rows: [
        ['check', 'Baik', '<b>YA</b>'],
        ['star', 'Manis', '<b>YA</b>'],
        ['sparkle', 'Lucu', '<b>YA</b>'],
        ['crown', 'Idaman', '<b>YA</b>']
      ],
      quote: 'Versi Rich dari respon boysz gantenk ga.'
    })
  }, {
    description: 'Respon boysz gantenk ga.',
    usage: '{prefix}boysz',
    emoji: 'premium'
  })

  registry.register('teson', async ({ rich }) => richNotice(rich, {
    title: 'USERBOT STATUS',
    icon: 'status',
    rows: [
      ['check', 'Runtime', '<b>ONLINE</b>'],
      ['premium', 'Mode', '<b>RICH ACTIVE</b>']
    ]
  }), {
    description: 'Status userbot.',
    usage: '{prefix}teson',
    emoji: 'status'
  })

  registry.register('cping', async ({ rich }) => {
    const started = performance.now()
    await Promise.resolve()
    const latency = Math.max(0, performance.now() - started)

    return richNotice(rich, {
      title: 'CONTROL PING',
      icon: 'status',
      rows: [
        ['rocket', 'Latency Local', `<code>${latency.toFixed(2)} ms</code>`],
        ['time', 'Process Uptime', `<code>${Math.floor(process.uptime())} detik</code>`],
        ['check', 'Status', '<b>ONLINE</b>']
      ]
    })
  }, {
    description: 'Ping runtime userbot.',
    usage: '{prefix}cping',
    emoji: 'status'
  })

  registry.register('calive', async ({ rich, self }) => richNotice(rich, {
    title: 'USERBOT ALIVE',
    icon: 'success',
    rows: [
      ['user', 'Account', self.username ? `<b>@${self.username}</b>` : `<code>${self.id}</code>`],
      ['check', 'Status', '<b>ALIVE</b>'],
      ['premium', 'Rich Mode', '<b>ACTIVE</b>']
    ]
  }), {
    description: 'Cek userbot masih aktif.',
    usage: '{prefix}calive',
    emoji: 'success'
  })

  for (const [name, title, icon] of [
    ['p', 'PING RESPONSE', 'status'],
    ['ok', 'OK RESPONSE', 'check'],
    ['sip', 'SIP RESPONSE', 'success'],
    ['love', 'LOVE RESPONSE', 'heart'],
    ['haha', 'LAUGH RESPONSE', 'sparkle'],
    ['kuda', 'KUDA RESPONSE', 'premium'],
    ['wow', 'WOW RESPONSE', 'star']
  ]) {
    registry.register(name, ({ rich }) => reactionCard(rich, title, icon), {
      description: `${title} versi premium Rich.`,
      usage: `{prefix}${name}`,
      emoji: icon
    })
  }

  for (const name of ['caddbl', 'climit']) {
    registry.register(name, ({ rich }) => richNotice(rich, {
      title: 'SOURCE HANDLER TIDAK ADA',
      icon: 'info',
      rows: [
        ['code', 'Command', `<code>${name}</code>`],
        ['info', 'Source Python', '<b>Hanya tercantum di HELP, tidak ada function handler.</b>']
      ],
      quote: 'Command dibuat aman agar tidak error, tetapi source asli tidak mendefinisikan perilakunya.'
    }), {
      description: 'Command tercantum di HELP source lama tanpa handler.',
      usage: `{prefix}${name}`,
      emoji: 'info'
    })
  }
}
