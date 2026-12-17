/**
 * sendRichPhoto — kirim HASIL GAMBAR + TEKS sebagai SATU pesan (pola Foto Live).
 *
 * Alur:
 *   1) Upload buffer ke Bot API → file_id
 *   2) rich.reply( <figure foto> + teks rich + emoji premium + tombol )   ← SATU pesan
 *   3) Jika rich gagal total → SATU foto + caption (emoji premium bila akun Premium)
 *
 * Tidak pernah mengirim foto terpisah + pesan rich terpisah (tidak ada hasil dobel).
 */
import { InputMedia, html as mtHtml } from '@mtcute/node'
import { prepareBufferPhoto } from './rich-media.js'
import { premiumEmoji } from './rich-ui.js'

export function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/** <tg-emoji emoji-id="X">F</tg-emoji>  →  <emoji id="X">F</emoji> (format parser HTML mtcute). */
export function toMtcuteHtml(html = '') {
  return String(html || '')
    .replace(/<tg-emoji\b[^>]*emoji-id="(\d+)"[^>]*>([\s\S]*?)<\/tg-emoji>/gi, '<emoji id="$1">$2</emoji>')
}

/** Hapus tag rich-only supaya aman dikirim sebagai caption biasa. */
export function richToCaptionHtml(html = '') {
  return toMtcuteHtml(String(html || ''))
    .replace(/<figure\b[\s\S]*?<\/figure>/gi, '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/<tg-button-row\b[\s\S]*?<\/tg-button-row>/gi, '')
    .replace(/<tg-thinking\b[\s\S]*?<\/tg-thinking>/gi, '')
    .replace(/<hr\s*\/?>/gi, '\n──────────\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/th>/gi, ' ')
    .replace(/<\/td>/gi, '')
    .replace(/<(?:table|tr|th|td|details|summary|figcaption|footer|p|h[1-6])\b[^>]*>/gi, '')
    .replace(/<\/(?:table|details|summary|figcaption|footer|p)>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function plainFrom(html = '') {
  return String(html || '')
    .replace(/<emoji\b[^>]*>([\s\S]*?)<\/emoji>/gi, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .trim()
}

/**
 * Susun isi rich standar: judul + deskripsi + tabel info + catatan + footer.
 * rows: [[emojiKey, label, value], ...]  (value boleh HTML aman → pakai rawValue=true)
 */
export function buildResultHtml({
  emoji = 'rocket',
  title = '',
  subtitle = '',
  rows = [],
  note = '',
  footer = ''
} = {}) {
  const tr = rows
    .filter((r) => r && r[1])
    .map(([ek, label, value, raw]) =>
      `<tr><th>${premiumEmoji(ek)} ${esc(label)}</th><td><b>${raw ? value : esc(value || '-')}</b></td></tr>`
    )
    .join('\n')
  return `
<h2>${premiumEmoji(emoji)} ${esc(title)}</h2>
${subtitle ? `<p>${subtitle}</p>` : ''}
<table bordered striped>
${tr}
</table>
${note ? `<blockquote>${note}</blockquote>` : ''}
${footer ? `<footer>${footer}</footer>` : ''}`.trim()
}

async function sendCaptionPhoto(ctx, buffer, { fileName, captionHtml }) {
  const { client, msg } = ctx
  const cap = toMtcuteHtml(captionHtml).slice(0, 1000)
  // Percobaan 1: caption berformat + emoji premium
  try {
    await client.sendMedia(
      msg.chat.id,
      InputMedia.photo(buffer, { fileName, caption: mtHtml(cap) }),
      { replyTo: msg.id }
    )
    return 'caption-html'
  } catch (e) {
    console.warn('[RICH PHOTO] caption html gagal:', e?.message || e)
  }
  // Percobaan 2: caption teks polos
  await client.sendMedia(
    msg.chat.id,
    InputMedia.photo(buffer, { fileName, caption: plainFrom(cap).slice(0, 1000) }),
    { replyTo: msg.id }
  )
  return 'caption-plain'
}

/**
 * @param {object} ctx   context command ({client,msg,self,manager,rich})
 * @param {object} o
 *   buffer, mime, fileName      — gambar hasil
 *   html                        — isi rich (di bawah foto)
 *   caption                     — caption fallback (HTML mtcute / tg-emoji), default dari html
 *   title, description          — meta inline
 *   replyMarkup                 — tombol (mis. AMBIL FOTO)
 * @returns {Promise<{ok:boolean, route:string}>}
 */
export async function sendRichPhoto(ctx, {
  buffer,
  mime = 'image/jpeg',
  fileName = `result_${Date.now()}.jpg`,
  html = '',
  caption = '',
  title = 'Hasil',
  description = 'Hasil gambar',
  replyMarkup
} = {}) {
  const { rich, manager, self } = ctx
  if (!buffer?.length) throw new Error('RESULT_BUFFER_EMPTY')

  // 1) Rich Message: foto + teks menyatu
  try {
    const photo = await prepareBufferPhoto({ manager, self, buffer, mime, fileName })
    const res = await rich.reply(`${photo.html}\n${html}`, {
      title,
      description,
      replyMarkup,
      media: photo.media,
      noTextFallback: true
    })
    if (res?.ok) return { ok: true, route: `rich-${res.route || 'ok'}` }
    console.warn('[RICH PHOTO] rich tidak terkirim → fallback foto+caption')
  } catch (e) {
    console.warn('[RICH PHOTO] rich gagal:', e?.message || e)
  }

  // 2) Fallback: SATU foto + caption
  const route = await sendCaptionPhoto(ctx, buffer, {
    fileName,
    captionHtml: caption || richToCaptionHtml(html)
  })
  return { ok: true, route }
}

export default { sendRichPhoto, buildResultHtml, esc, toMtcuteHtml, richToCaptionHtml }
