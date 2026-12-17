import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, args }) => {
  if (!args[0]) {
    return m.reply('Masukkan link Douyin!\n\nContoh:\n.douyin https://v.douyin.com/xxxxx')
  }

  try {
    let url = encodeURIComponent(args[0])
    let api = `https://api-faa.my.id/faa/douyin-down?url=${url}`

    let res = await fetch(api)
    let json = await res.json()

    if (!json.status || !json.result) {
      throw 'Gagal mengambil data Douyin'
    }

    let data = json.result
    let title = data.title || '-'
    let thumbnail = data.thumbnail
    let medias = data.medias || []

    let video = medias.find(v => v.type === 'video')

    if (!video?.url) {
      return m.reply('Video tidak ditemukan')
    }

    let caption = `
✨ *DOUYIN DOWNLOADER*

📌 *Judul:* ${title}
`.trim()

    let thumbBuffer = null
    if (thumbnail) {
      let t = await fetch(thumbnail)
      thumbBuffer = await t.buffer()
    }

    await conn.sendMessage(m.chat, {
      video: { url: video.url },
      caption,
      jpegThumbnail: thumbBuffer
    }, { quoted: m })

  } catch (e) {
    console.error(e)
    m.reply('Terjadi kesalahan saat mengambil video')
  }
}

handler.help = ['douyin <url>']
handler.tags = ['downloader']
handler.command = /^douyin$/i
handler.limit = true

export const meta = {
  "title": "Douyin",
  "description": "Fitur douyin",
  "category": "Fitur - downloader",
  "usage": "{prefix}douyin [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["douyin"].some(name => registry.get(name))) return;
 registry.register(["douyin"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "douyin", source: "downloader/downloader-douyin.js", groupOnly: false, originalCommands: ["douyin"] });
 }, { primary:"douyin", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
