import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text, usedPrefix, command }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(
      m.chat,
      `Example : ${usedPrefix + command} Apa itu bot wa`,
      m
    )
  }

  try {
    let url = `${global.APIs.faa}/faa/bard-google?query=${encodeURIComponent(text)}`
    let res = await fetch(url)
    let json = await res.json()

    if (!json.status) throw 'Gagal mengambil jawaban.'

    conn.reply(m.chat, json.result.trim(), m)
  } catch (e) {
    conn.reply(m.chat, 'Terjadi kesalahan saat mengambil data.', m)
  }
}

handler.help = ['bard <pertanyaan>']
handler.tags = ['ai']
handler.command = /^bard$/i
handler.limit = true

export const meta = {
  "title": "Bard",
  "description": "Fitur bard",
  "category": "Fitur - ai",
  "usage": "{prefix}bard [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["bard"].some(name => registry.get(name))) return;
 registry.register(["bard"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "bard", source: "ai/ai-bard.js", groupOnly: false, originalCommands: ["bard"] });
 }, { primary:"bard", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
