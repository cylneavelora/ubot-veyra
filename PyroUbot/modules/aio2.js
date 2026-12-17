import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text, usedPrefix, command }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(
      m.chat,
      `Example : ${usedPrefix + command} https://vt.tiktok.com/xxxx`,
      m
    )
  }

  try {
    let api = `${global.APIs.faa}/faa/aio?url=${encodeURIComponent(text)}`
    let res = await fetch(api)
    let json = await res.json()

    if (!json.status) throw 'Gagal mengambil data.'

    let data = json.result
    let videoUrl = data.download_url

    await conn.sendMessage(m.chat, {
      video: { url: videoUrl },
      caption: data.title || 'Video berhasil diunduh'
    }, { quoted: m })

  } catch (e) {
    console.error(e)
    conn.reply(m.chat, '⚠️ Gagal mengambil video.', m)
  }
}

handler.help = ['aio2 <url>']
handler.tags = ['downloader']
handler.command = /^aio2$/i
handler.limit = true

export const meta = {
  "title": "Aio2",
  "description": "Fitur aio2",
  "category": "Fitur - downloader",
  "usage": "{prefix}aio2 [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["aio2"].some(name => registry.get(name))) return;
 registry.register(["aio2"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "aio2", source: "downloader/downloader-aio2.js", groupOnly: false, originalCommands: ["aio2"] });
 }, { primary:"aio2", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
