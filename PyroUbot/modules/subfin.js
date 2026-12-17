import { esc, errText, fetchJson, richNotice } from './_richkit.js'

export const meta = {
  title: 'Subfinder',
  description: 'Mencari subdomain dari domain utama.',
  usage: '{prefix}subfin <domain>',
  category: 'Network',
  emoji: 'database'
}

function validDomain(value = '') {
  return /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(String(value))
}

export async function run({ rawArgs, prefix, rich }) {
  const domain = String(rawArgs || '').trim().toLowerCase()

  if (!domain || !validDomain(domain)) {
    return richNotice(rich, {
      title: 'FORMAT SUBFINDER',
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(prefix)}subfin &lt;domain&gt;</code>`],
        ['info', 'Contoh', `<code>${esc(prefix)}subfin example.com</code>`]
      ],
      quote: 'Domain harus menggunakan format nama-domain.tld.'
    })
  }

  try {
    const data = await fetchJson(
      `https://api.botcahx.eu.org/api/tools/subdomain-finder?query=${encodeURIComponent(domain)}&apikey=_@moire_mor`
    )

    const result = Array.isArray(data?.result) ? data.result : []
    if (!data?.status || !result.length) throw new Error('SUBDOMAIN_NOT_FOUND')

    const visible = result.slice(0, 80)
    const list = visible
      .map((sub, i) =>
        `<tr><th>${rich.emoji(i % 2 ? 'dot' : 'link')} ${i + 1}</th><td><code>${esc(sub)}</code></td></tr>`
      )
      .join('')

    const html = `
<h2>${rich.emoji('database')} SUBDOMAIN FINDER</h2>
<table bordered striped>
<tr><th>${rich.emoji('link')} Domain</th><td><code>${esc(domain)}</code></td></tr>
<tr><th>${rich.emoji('chart')} Ditemukan</th><td><b>${result.length}</b></td></tr>
<tr><th>${rich.emoji('info')} Ditampilkan</th><td><b>${visible.length}</b></td></tr>
</table>
<h3>${rich.emoji('folder')} DAFTAR SUBDOMAIN</h3>
<table bordered striped>${list}</table>
<blockquote>${rich.emoji('sparkle')} ${result.length > visible.length ? `Masih ada ${result.length - visible.length} hasil lain yang tidak ditampilkan agar pesan tetap ringan.` : 'Semua hasil sudah ditampilkan.'}</blockquote>`

    return rich.reply(html, {
      title: 'Subdomain Finder',
      description: `${result.length} subdomain ditemukan`
    })
  } catch (error) {
    return richNotice(rich, {
      title: 'SUBFINDER GAGAL',
      icon: 'cancel',
      rows: [
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ]
    })
  }
}
