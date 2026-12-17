export const meta = {
  title: 'All Menu',
  description: 'Menampilkan seluruh command/fitur aktif secara lengkap, bukan daftar module.',
  usage: '{prefix}allmenu',
  category: 'System',
  emoji: 'menu',
  aliases: ['allcmd', 'commands']
}

const PAGE_SIZE = 10

const CORE_FEATURES = [
  { primary: 'help', aliases: [], category: 'Core', description: 'Buka Help module interaktif.', usage: '{prefix}help' },
  { primary: 'prefix', aliases: [], category: 'Core', description: 'Lihat prefix akun userbot.', usage: '{prefix}prefix' },
  { primary: 'setprefix', aliases: [], category: 'Core', description: 'Ubah prefix akun userbot.', usage: '{prefix}setprefix !' },
  { primary: 'addprem', aliases: [], category: 'Role Owner', description: 'Tambah role PREMIUM.', usage: '{prefix}addprem @user 30d' },
  { primary: 'unprem', aliases: ['delprem'], category: 'Role Owner', description: 'Hapus role PREMIUM.', usage: '{prefix}unprem @user' },
  { primary: 'addseles', aliases: [], category: 'Role Owner', description: 'Tambah role RESELLER.', usage: '{prefix}addseles @user 30d' },
  { primary: 'delseles', aliases: [], category: 'Role Owner', description: 'Hapus role RESELLER.', usage: '{prefix}delseles @user' },
  { primary: 'addadmin', aliases: [], category: 'Role Owner', description: 'Tambah role ADMIN.', usage: '{prefix}addadmin @user 30d' },
  { primary: 'deladmin', aliases: [], category: 'Role Owner', description: 'Hapus role ADMIN.', usage: '{prefix}deladmin @user' },
  { primary: 'addowner', aliases: [], category: 'Role Owner', description: 'Tambah role OWNER.', usage: '{prefix}addowner @user 30d' },
  { primary: 'delowner', aliases: ['delowenr'], category: 'Role Owner', description: 'Hapus role OWNER.', usage: '{prefix}delowner @user' },
  { primary: 'adddev', aliases: [], category: 'Role Owner', description: 'Tambah role DEVELOPER.', usage: '{prefix}adddev @user 30d' },
  { primary: 'deldev', aliases: [], category: 'Role Owner', description: 'Hapus role DEVELOPER.', usage: '{prefix}deldev @user' },
  { primary: 'accesslist', aliases: ['listaccess'], category: 'Role Owner', description: 'Lihat daftar akses userbot aktif.', usage: '{prefix}accesslist' }
]

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function prefixLabel(prefix = '.') {
  return String(prefix ?? '') === '' ? 'TANPA PREFIX' : String(prefix)
}

function commandRows(registry) {
  const grouped = new Map()

  for (const command of registry.list()) {
    const primary = String(command.primary || command.name || '').toLowerCase()
    if (!primary) continue

    const current = grouped.get(primary) || {
      ...command,
      primary,
      aliasesSet: new Set()
    }

    for (const alias of command.aliases || []) {
      const clean = String(alias || '').trim().toLowerCase()
      if (clean && clean !== primary) current.aliasesSet.add(clean)
    }

    const commandName = String(command.name || '').trim().toLowerCase()
    if (commandName && commandName !== primary) current.aliasesSet.add(commandName)

    if (commandName === primary) {
      current.description = command.description || current.description
      current.usage = command.usage || current.usage
      current.category = command.category || current.category
      current.module = command.module || current.module
      current.emoji = command.emoji || current.emoji
    }

    grouped.set(primary, current)
  }

  const moduleRows = [...grouped.values()]
    .map((row) => ({
      ...row,
      aliases: [...row.aliasesSet].sort()
    }))

  const seen = new Set(moduleRows.map((row) => row.primary))
  for (const row of CORE_FEATURES) {
    if (!seen.has(row.primary)) moduleRows.push({ ...row })
  }

  return moduleRows.sort((a, b) => a.primary.localeCompare(b.primary))
}

function renderPage({ registry, rich, self, prefix, page = 0 }) {
  const rows = commandRows(registry)
  const modules = registry.modules()
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1))
  const start = safePage * PAGE_SIZE
  const current = rows.slice(start, start + PAGE_SIZE)

  const body = current.length
    ? current.map((row, index) => {
        const n = start + index + 1
        const usage = String(row.usage || `${prefix}${row.primary}`)
          .replaceAll('{prefix}', String(prefix ?? ''))
        const aliases = row.aliases.length
          ? `<br>${rich.emoji('tag')} Alias: ${row.aliases.map((x) => `<code>${esc(prefix)}${esc(x)}</code>`).join(' • ')}`
          : ''
        const desc = row.description
          ? `<br>${rich.emoji('info')} ${esc(row.description)}`
          : ''
        const category = esc(row.category || 'Modules')

        return `<tr>
<th>${rich.emoji(index % 2 ? 'rocket' : 'star')} ${n}</th>
<td><b><code>${esc(prefix)}${esc(row.primary)}</code></b><br>${rich.emoji('module')} ${category}<br>${rich.emoji('code')} <code>${esc(usage)}</code>${aliases}${desc}</td>
</tr>`
      }).join('')
    : `<tr><th>${rich.emoji('info')} Data</th><td>Belum ada command aktif.</td></tr>`

  const html = `
<h2>${rich.emoji('menu')} ALL MENU USERBOT</h2>
<table bordered striped>
<tr><th>${rich.emoji('premium')} Userbot</th><td>${self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`}</td></tr>
<tr><th>${rich.emoji('module')} Total Module</th><td><b>${modules.length}</b> aktif</td></tr>
<tr><th>${rich.emoji('code')} Total Fitur</th><td><b>${rows.length}</b> command utama</td></tr>
<tr><th>${rich.emoji('tag')} Prefix</th><td><code>${esc(prefixLabel(prefix))}</code></td></tr>
<tr><th>${rich.emoji('menu')} Halaman</th><td><b>${safePage + 1}/${totalPages}</b></td></tr>
</table>

<h3>${rich.emoji('sparkle')} DAFTAR FITUR LENGKAP</h3>
<table bordered striped>${body}</table>
<blockquote>${rich.emoji('info')} Semua command utama dari seluruh module aktif ditampilkan di sini. Alias tetap ditulis di bawah command utama supaya daftar tidak double.</blockquote>`

  const prev = Math.max(0, safePage - 1)
  const next = Math.min(totalPages - 1, safePage + 1)

  const replyMarkup = {
    inline_keyboard: [
      [
        rich.button('‹ KIRI', {
          callbackData: `am:${self.id}:${prev}`,
          style: 'primary',
          emoji: 'previous'
        }),
        rich.button(`MENU ${safePage + 1}/${totalPages}`, {
          callbackData: `am:${self.id}:${safePage}`,
          style: 'success',
          emoji: 'menu'
        }),
        rich.button('KANAN ›', {
          callbackData: `am:${self.id}:${next}`,
          style: 'primary',
          emoji: 'next'
        })
      ],
      [
        rich.button('KEMBALI KE HELP', {
          callbackData: `ih:${self.id}:h:0`,
          style: 'danger',
          emoji: 'back'
        })
      ]
    ]
  }

  return { html, replyMarkup, safePage, totalPages, total: rows.length }
}

export default function register({ registry }) {
  registry.register(['allmenu', 'allcmd', 'commands'], async ({
    self,
    prefix,
    rich
  }) => {
    const page = renderPage({
      registry,
      rich,
      self,
      prefix,
      page: 0
    })

    return rich.reply(page.html, {
      title: 'All Menu Userbot',
      description: `${page.total} fitur • halaman 1/${page.totalPages}`,
      replyMarkup: page.replyMarkup
    })
  }, {
    primary: 'allmenu',
    description: 'Daftar seluruh command/fitur aktif lengkap dengan pagination.',
    usage: '{prefix}allmenu',
    category: 'System',
    emoji: 'menu'
  })
}
