import { runConvertedHandler } from './_meymell_bridge.js';

import axios from 'axios'

let handler = async (m, { conn, text, usedPrefix, command }) => {
  await m.react('✨')

  if (!text) {
    return m.reply(`Contoh penggunaan:
${usedPrefix + command} kinemaster`)
  }

  try {
    const url = `${global.APIs.deline}/search/happymod?q=${encodeURIComponent(text)}`
    const { data } = await axios.get(url)

    if (!data.status || !data.result.length) {
      throw 'Aplikasi tidak ditemukan'
    }

    const list = data.result.slice(0, 5)

    let caption = `📱 *HappyMod Search*\n\n`

    for (let i = 0; i < list.length; i++) {
      let v = list[i]
      caption += `${i + 1}. *${v.title}*\n`
      caption += `📦 Package: ${v.package}\n`
      caption += `🔢 Version: ${v.version}\n`
      caption += `📏 Size: ${v.size}\n`
      caption += `✨ Mod: ${v.modInfo || '-'}\n`
      caption += `🔗 ${v.page_dl}\n\n`
    }

    m.reply(caption.trim())

  } catch (e) {
    console.error(e)
    m.reply('Gagal mencari di HappyMod.')
  }
}

handler.help = ['happymodsearch <query>']
handler.tags = ['search']
handler.command = /^happymodsearch$/i
handler.limit = true

export const meta = {
  "title": "Happymodsearch",
  "description": "Fitur happymodsearch",
  "category": "Fitur - search",
  "usage": "{prefix}happymodsearch [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["happymodsearch"].some(name => registry.get(name))) return;
 registry.register(["happymodsearch"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "happymodsearch", source: "search/search-happymod.js", groupOnly: false, originalCommands: ["happymodsearch"] });
 }, { primary:"happymodsearch", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
