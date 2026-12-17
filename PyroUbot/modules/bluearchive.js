import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn }) => {
  await conn.reply(m.chat, global.wait, m)

  try {
    let res = await fetch('https://raw.githubusercontent.com/rynxzyy/blue-archive-r-img/refs/heads/main/links.json')
    if (!res.ok) throw await res.text()

    let data = await res.json()
    if (!Array.isArray(data) || data.length === 0) throw 'Gambar tidak ditemukan'

    let img = data[Math.floor(Math.random() * data.length)]

    await conn.sendFile(m.chat, img, 'blue-archive.jpg', '✨ _Random Blue Archive_', m)
  } catch (e) {
    console.error(e)
    m.reply('❌ Terjadi kesalahan: ' + e)
  }
}

handler.help = ['bluearchive']
handler.tags = ['anime']
handler.command = /^bluearchive|baimg|blue-archive$/i
handler.limit = false

export const meta = {
  "title": "Bluearchive",
  "description": "Fitur bluearchive/baimg/blue-archive",
  "category": "Fitur - anime",
  "usage": "{prefix}bluearchive [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["bluearchive", "baimg", "blue-archive"].some(name => registry.get(name))) return;
 registry.register(["bluearchive", "baimg", "blue-archive"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "bluearchive", source: "anime/anime-bluearchive.js", groupOnly: false, originalCommands: ["bluearchive","baimg","blue-archive"] });
 }, { primary:"bluearchive", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
