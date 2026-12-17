import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text, usedPrefix, command }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(
      m.chat,
      `Example : ${usedPrefix + command} Halo`,
      m
    )
  }

  try {
    let url = `${global.APIs.faa}/faa/ai-hyper?text=${encodeURIComponent(text)}`
    let res = await fetch(url)
    let json = await res.json()

    if (!json.status) throw 'Gagal mengambil jawaban.'

    conn.reply(m.chat, json.result.trim(), m)
  } catch {
    conn.reply(m.chat, 'Terjadi kesalahan saat mengambil data.', m)
  }
}

handler.help = ['aihyper <text>']
handler.tags = ['ai']
handler.command = /^aihyper$/i
handler.premium = true
handler.limit = false

export const meta = {
  "title": "Aihyper",
  "description": "Fitur aihyper",
  "category": "Fitur - ai",
  "usage": "{prefix}aihyper [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["aihyper"].some(name => registry.get(name))) return;
 registry.register(["aihyper"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "aihyper", source: "ai/ai-hyper.js", groupOnly: false, originalCommands: ["aihyper"] });
 }, { primary:"aihyper", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
