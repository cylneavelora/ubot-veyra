import { runConvertedHandler } from './_meymell_bridge.js';

import axios from 'axios'

let handler = async (m, { conn }) => {
  await m.react('✨')

  try {
    const { data } = await axios.get(
      `${global.APIs.deline}/berita/cnbc`
    )

    if (!data.status || !data.data.length) {
      throw 'Berita tidak ditemukan'
    }

    const list = data.data.slice(0, 10)

    let caption = `✨ *Berita Terbaru CNBC Indonesia*\n\n`

    for (let i = 0; i < list.length; i++) {
      let berita = list[i]
      caption += `${i + 1}. *${berita.title}*\n`
      caption += `🗂️ ${berita.category || '-'}\n`
      caption += `🔗 ${berita.link}\n\n`
    }

    m.reply(caption.trim())

  } catch {
    m.reply('Gagal mengambil berita CNBC.')
  }
}

handler.help = ['cnbc']
handler.tags = ['internet']
handler.command = /^cnbc$/i
handler.limit = true

export const meta = {
  "title": "Cnbc",
  "description": "Fitur cnbc",
  "category": "Fitur - internet",
  "usage": "{prefix}cnbc [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["cnbc"].some(name => registry.get(name))) return;
 registry.register(["cnbc"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "cnbc", source: "internet/internet-cnbc.js", groupOnly: false, originalCommands: ["cnbc"] });
 }, { primary:"cnbc", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
