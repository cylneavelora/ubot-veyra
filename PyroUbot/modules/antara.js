import { runConvertedHandler } from './_meymell_bridge.js';

import axios from 'axios'

let handler = async (m, { conn }) => {
  await m.react('✨')

  try {
    const { data } = await axios.get(
      `${global.APIs.deline}/berita/antara`
    )

    if (!data.status || !data.data.length) {
      throw 'Berita tidak ditemukan'
    }

    const list = data.data.slice(0, 10)

    let caption = `✨ *Berita Terbaru ANTARA*\n\n`

    for (let i = 0; i < list.length; i++) {
      let berita = list[i]
      caption += `${i + 1}. *${berita.title}*\n`
      caption += `📂 ${berita.category}\n`
      caption += `🔗 ${berita.link}\n\n`
    }

    m.reply(caption.trim())

  } catch {
    m.reply('Gagal mengambil berita.')
  }
}

handler.help = ['antara']
handler.tags = ['internet']
handler.command = /^antara$/i
handler.limit = true

export const meta = {
  "title": "Antara",
  "description": "Fitur antara",
  "category": "Fitur - internet",
  "usage": "{prefix}antara [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["antara"].some(name => registry.get(name))) return;
 registry.register(["antara"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "antara", source: "internet/internet-antara.js", groupOnly: false, originalCommands: ["antara"] });
 }, { primary:"antara", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
