import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn }) => {
  try {
    let res = await fetch('https://lance-frank-asta.onrender.com/api/anime-random')
    let data = await res.json()

    if (!data.status) throw `❌ Gagal ambil data anime.`

    let info = data.random
    let caption = `🎌 *Anime Random*

🆔 ID: ${info.ID}
👤 Nama: ${info.name}
🎬 Movie: ${info.movie}`

    await conn.sendFile(m.chat, info.imgAnime, 'anime.jpg', caption, m)
  } catch (e) {
    console.error(e)
    throw `❌ Error mengambil data Anime!`
  }
}

handler.help = ['animerandom']
handler.tags = ['anime']
handler.command = /^animerandom$/i
handler.limit = true

export const meta = {
  "title": "Animerandom",
  "description": "Fitur animerandom",
  "category": "Fitur - anime",
  "usage": "{prefix}animerandom [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["animerandom"].some(name => registry.get(name))) return;
 registry.register(["animerandom"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "animerandom", source: "anime/anime-random.js", groupOnly: false, originalCommands: ["animerandom"] });
 }, { primary:"animerandom", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
