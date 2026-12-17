import { esc, errText, fetchJson, richNotice } from './_richkit.js'

export const meta = {
  title: 'Asvir AI',
  description: 'Asisten virtual untuk pertanyaan, terjemahan dan pembuatan teks.',
  usage: '{prefix}asvir <pertanyaan>',
  category: 'AI',
  emoji: 'premium'
}

export async function run({ rawArgs, prefix, rich }) {
  const query = String(rawArgs || '').trim()

  if (!query) {
    return richNotice(rich, {
      title: 'FORMAT ASVIR AI',
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(prefix)}asvir &lt;pertanyaan&gt;</code>`],
        ['info', 'Contoh', `<code>${esc(prefix)}asvir terjemahkan siapa kamu ke bahasa Inggris</code>`]
      ],
      quote: 'Masukkan pertanyaan setelah command.'
    })
  }

  try {
    const data = await fetchJson(
      `https://vapis.my.id/api/llamav1?q=${encodeURIComponent(query)}`
    )

    if (!Object.prototype.hasOwnProperty.call(data, 'result')) {
      throw new Error('RESULT_NOT_FOUND')
    }

    return richNotice(rich, {
      title: 'ASVIR AI RESPONSE',
      icon: 'premium',
      rows: [
        ['code', 'Pertanyaan', `<blockquote>${esc(query)}</blockquote>`],
        ['sparkle', 'Jawaban', `<blockquote>${esc(String(data.result))}</blockquote>`]
      ],
      quote: 'Jawaban berhasil diterima dari API.'
    })
  } catch (error) {
    return richNotice(rich, {
      title: 'ASVIR AI GAGAL',
      icon: 'cancel',
      rows: [
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ],
      quote: 'API tidak memberikan hasil yang bisa dipakai.'
    })
  }
}
