/**
 * BUILD RICH — markup manual → kartu Rich (tanpa AI, instan, lokal)
 *
 * Satu baris = satu elemen. Keyword HURUF BESAR. Detail lengkap: ketik .buildrich
 *
 *   H(judul)  P(teks)  D  T(a|b)  R(a|b)  L(a)  N(a)  C(a)  CC(a)
 *   EX(judul)+baris isi  Q(teks)  QE(teks)  CP(teks)  F(teks)  M
 *   B/BP/BS/BD(teks|link)  BC(label|teks yang disalin)
 *
 * Reply pesan berisi markup → dipakai sebagai isi.
 * Reply (atau markup ditulis sambil reply) ke foto/video → media ikut menyatu di kartu.
 * Emoji biasa otomatis jadi emoji premium; {e:ID} untuk ID emoji premium sendiri.
 */
import { config } from '../config.js'
import {
  parseMarkup, plainToBlocks, hasMarkup, blocksToRichHtml,
  collectButtonRows, toReplyMarkup, richToPlain
} from '../core/helpers/rich-build-kit.js'
import { prepareReplyMedia } from '../core/helpers/rich-media.js'

export const meta = {
  title: 'BUILD RICH • MARKUP',
  description: 'Tulis markup singkat → kartu Rich rapi (tabel, checklist biru, tombol, blok salin, media).',
  usage: '{prefix}buildrich <markup> | reply pesan markup/foto/video + {prefix}buildrich',
  category: 'Rich Tools',
  emoji: 'bluecheck',
  aliases: []
}

const MAX_SRC = 8000

function templateFull(p) {
  return [
    `${p}buildrich`,
    'H(✨ Judul Kamu)',
    'P(Deskripsi singkat, boleh **tebal** dan `kode`)',
    'T(Paket|Harga)',
    'R(Premium|Rp4.000)',
    'R(Admin|Rp10.000)',
    'CC(Server stabil)',
    'CC(Fitur lengkap)',
    'C(Segera hadir)',
    'EX(Tampilkan semua)',
    '- poin di dalam lipatan jadi checklist biru',
    'Isi yang disembunyikan',
    'Q(kutipan Telegram)',
    'QE(kutipan lipat, ketuk untuk buka)',
    'CP(teks yang bisa disalin)',
    'F(Powered by Celine)',
    'BS(Hubungi|@username)',
    'BP(Channel|t.me/channel)',
    'BD(YouTube|https://youtu.be/xxxx)',
    'BS(WhatsApp|08123456789)'
  ].join('\n')
}

function templateQuick(p) {
  return [`${p}buildrich`, 'H(Halo Dunia)', 'CC(Siap dipakai)', 'BS(Buka|t.me/telegram)'].join('\n')
}

function guideBlocks(prefix) {
  const p = prefix || '.'
  return [
    { type: 'heading', text: '🎨 Panduan BUILD RICH' },
    { type: 'paragraph', text: 'Tulis markup, **satu elemen per baris**. Hasilnya kartu Rich rapi, tanpa AI & tanpa antre.' },
    { type: 'pre', text: `${p}buildrich <markup>` },
    { type: 'divider' },
    { type: 'heading', text: '🧩 Elemen' },
    {
      type: 'table',
      rows: [
        ['Kode', 'Fungsi'],
        ['`H(judul)`', 'Judul'],
        ['`P(teks)`', 'Paragraf (teks biasa juga jadi paragraf)'],
        ['`T(a|b)` + `R(a|b)`', 'Tabel: T = header, R = baris'],
        ['`CC(a)` / `C(a)`', 'Checklist biru ✔ / kosong'],
        ['`L(a)` / `N(a)`', 'Bullet / bernomor'],
        ['`EX(judul)` + isi', 'Lipat (Tampilkan semua); isi `- poin` jadi checklist biru'],
        ['`Q(teks)` / `QE(teks)`', 'Kutipan resmi Telegram / kutipan lipat'],
        ['`CP(teks)`', 'Blok salin native (tap untuk copy)'],
        ['`D` · `F(teks)` · `M`', 'Garis · footer · posisi media'],
        ['`B/BP/BS/BD(teks|link)`', 'Tombol: biasa · biru · hijau · merah. Link bisa https, t.me, @user, YouTube, website, atau nomor HP (08xx / +62)'],
        ['`BC(label|teks)`', 'Tombol salin native']
      ]
    },
    { type: 'divider' },
    { type: 'heading', text: '📋 Template (tap untuk salin)' },
    { type: 'pre', text: templateFull(p) },
    { type: 'heading', text: '⚡ Contoh cepat' },
    { type: 'pre', text: templateQuick(p) },
    { type: 'divider' },
    { type: 'heading', text: '📌 Tips' },
    {
      type: 'list', style: 'check',
      items: [
        { text: 'Reply pesan berisi markup → langsung dipakai sebagai isi', checked: true },
        { text: 'Reply **foto/video** → media otomatis menyatu di kartu (foto maks 10 MB, video 50 MB)', checked: true },
        { text: 'Emoji biasa otomatis jadi emoji premium · `{e:ID}` untuk ID sendiri', checked: true },
        { text: 'Format inline: **tebal** · __miring__ · `kode` · [teks](https://link)', checked: true },
        { text: 'Beberapa tombol dalam satu baris = sejajar: `BS(A|link)BD(B|link)`', checked: true },
        { text: 'Tanpa markup: baris 1 jadi judul, `- item` bullet, `[x] item` checklist, ≥2 baris `nama Rp 7.000` jadi tabel harga', checked: false }
      ]
    },
    { type: 'footer', text: `⭐ ${config.botName} Userbot` }
  ]
}

async function replyGuide(rich, prefix) {
  const { html } = blocksToRichHtml(guideBlocks(prefix))
  return rich.reply(html, { title: 'Panduan .buildrich', description: 'Markup → kartu Rich.' })
}

export async function run(ctx) {
  const { client, msg, self, manager, rawArgs, prefix, rich } = ctx
  const p = prefix || '.'

  let src = String(rawArgs || '').trim()
  let replied = null
  try { replied = await client.getReplyTo(msg).catch(() => null) } catch { replied = null }
  const repliedText = String(replied?.text || replied?.caption || '').trim()
  if (!src) src = repliedText
  const hasReplyMedia = Boolean(replied?.media)

  if (!src) {
    if (hasReplyMedia) {
      return msg.replyText(`ℹ️ Tulis markup/teksnya juga, contoh:\n${p}buildrich H(Judul)\nP(Deskripsi)`)
    }
    return replyGuide(rich, p)
  }
  if (src.length > MAX_SRC) return msg.replyText(`❌ Maksimal ${MAX_SRC} karakter.`)

  const parsed = hasMarkup(src) ? parseMarkup(src) : plainToBlocks(src)
  if (parsed.error) return msg.replyText(`❌ ${parsed.error}\n\nKetik ${p}buildrich untuk panduan.`)

  // Media dari pesan yang di-reply (foto/video) — gagal media tidak membatalkan kartu
  let media = null
  let mediaError = null
  if (hasReplyMedia) {
    try {
      media = await prepareReplyMedia({ client, manager, self, replied })
    } catch (error) {
      mediaError = error
      console.warn('[BUILDRICH] media gagal:', error?.message || error)
    }
  }

  let html = ''
  let sent = false
  for (const flatDetails of [false, true]) {
    const built = blocksToRichHtml(parsed.blocks, { mediaHtml: media?.html || '', flatDetails })
    html = built.html
    if (!html) return msg.replyText('❌ Isi kosong setelah diproses.')
    if (flatDetails && !/<details>/.test(html)) break
    const replyMarkup = toReplyMarkup(built.buttonRows)
    try {
      sent = await rich.reply(html, {
        title: 'Build Rich',
        description: 'Markup • instan',
        ...(replyMarkup ? { replyMarkup } : {}),
        ...(media ? { media: media.media } : {})
      })
    } catch (error) {
      console.warn(`[BUILDRICH] rich.reply gagal${flatDetails ? ' (bentuk sederhana)' : ''}:`, error?.message || error)
      sent = false
    }
    if (sent !== false) break
  }
  if (sent === false) return msg.replyText(richToPlain(html).slice(0, 3900))
  if (mediaError) {
    return msg.replyText(`ℹ️ Kartu terkirim, tetapi media tidak bisa ikut: ${String(mediaError.message || mediaError).slice(0, 140)}`)
  }
  return true
}

export default function register({ registry }) {
  registry.register(['buildrich'], run, meta)
}
