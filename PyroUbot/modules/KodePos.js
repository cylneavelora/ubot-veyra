import {
  esc,
  errText,
  fetchJson,
  objectRows,
  richNotice
} from './_richkit.js'

export const meta = {
  title: 'Kode Pos',
  description: 'Mencari kode pos berdasarkan nama desa atau wilayah.',
  usage: '{prefix}kdps <nama desa>',
  category: 'Tools',
  emoji: 'database'
}

export default function register({ registry }) {
  registry.register(['kdps', 'kodepos'], async ({ rawArgs, prefix, rich }) => {
    const query = String(rawArgs || '').trim()

    if (!query) {
      return richNotice(rich, {
        title: 'FORMAT KODE POS',
        icon: 'warning',
        rows: [
          ['code', 'Command', `<code>${esc(prefix)}kdps &lt;nama desa&gt;</code>`],
          ['info', 'Contoh', `<code>${esc(prefix)}kdps Cibubur</code>`]
        ],
        quote: 'Masukkan nama desa atau wilayah yang ingin dicari.'
      })
    }

    try {
      const data = await fetchJson(
        `https://api.botcahx.eu.org/api/search/kodepos?query=${encodeURIComponent(query)}&apikey=_@moire_mor`
      )

      if (!Object.prototype.hasOwnProperty.call(data, 'result')) {
        throw new Error('RESULT_NOT_FOUND')
      }

      const rows = [
        ['code', 'Query', `<code>${esc(query)}</code>`],
        ...objectRows(data.result, rich, 30)
      ]

      return richNotice(rich, {
        title: 'HASIL KODE POS',
        icon: 'database',
        rows,
        quote: 'Data kode pos berhasil ditemukan.'
      })
    } catch (error) {
      return richNotice(rich, {
        title: 'KODE POS GAGAL',
        icon: 'cancel',
        rows: [
          ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
        ]
      })
    }
  }, {
    description: 'Cari kode pos desa atau wilayah.',
    usage: '{prefix}kdps <nama desa>',
    emoji: 'database'
  })
}
