import { esc, errText, fetchBuffer, normalizeUrl, richNotice } from './_richkit.js'

export const meta = {
  title: 'SS Web Tablet',
  description: 'Mengambil screenshot website melalui API tablet/desktop.',
  usage: '{prefix}sswebtablet <url>',
  category: 'Tools',
  emoji: 'folder'
}

export async function run({ client, msg, rawArgs, prefix, rich }) {
  const url = normalizeUrl(rawArgs)

  if (!url) {
    return richNotice(rich, {
      title: 'FORMAT SCREENSHOT WEB',
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(prefix)}sswebtablet &lt;url&gt;</code>`],
        ['link', 'Contoh', `<code>${esc(prefix)}sswebtablet example.com</code>`]
      ]
    })
  }

  try {
    const api = `https://api.botcahx.eu.org/api/tools/sstablet?url=${encodeURIComponent(url)}&device=desktop&apikey=_@moire_mor`
    const media = await fetchBuffer(api, { timeout: 45000 })

    if (!media.contentType.startsWith('image/')) {
      throw new Error(`INVALID_CONTENT_TYPE_${media.contentType || 'UNKNOWN'}`)
    }

    await client.sendMedia(
      msg.chat.id,
      {
        type: 'photo',
        file: media.buffer,
        fileName: 'sswebtablet.jpg',
        fileMime: media.contentType || 'image/jpeg'
      },
      { replyTo: msg.id }
    )

    return richNotice(rich, {
      title: 'SCREENSHOT BERHASIL',
      icon: 'success',
      rows: [
        ['link', 'Website', `<code>${esc(url)}</code>`],
        ['folder', 'Mode', '<b>TABLET / DESKTOP</b>'],
        ['check', 'Status', '<b>MEDIA TERKIRIM</b>']
      ],
      quote: 'Screenshot dikirim sebagai foto tanpa caption biasa; detail tetap memakai Rich Message.'
    })
  } catch (error) {
    return richNotice(rich, {
      title: 'SCREENSHOT GAGAL',
      icon: 'cancel',
      rows: [
        ['link', 'Website', `<code>${esc(url)}</code>`],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ]
    })
  }
}
