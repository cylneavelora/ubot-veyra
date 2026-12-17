import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text, usedPrefix, command }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(
      m.chat,
      `Example : ${usedPrefix + command} Siapa bahlil`,
      m
    )
  }

  try {
    let url = `${global.APIs.faa}/faa/ai-realtime?text=${encodeURIComponent(text)}`
    let res = await fetch(url)
    let json = await res.json()

    if (!json.status) throw 'Gagal mengambil jawaban.'

    conn.reply(m.chat, json.result.trim(), m)
  } catch (e) {
    conn.reply(m.chat, 'Terjadi kesalahan saat mengambil data.', m)
  }
}

handler.help = ['airealtime <pertanyaan>']
handler.tags = ['ai']
handler.command = /^airealtime$/i
handler.limit = true

export const meta = {
  "title": "Airealtime",
  "description": "Fitur airealtime",
  "category": "Fitur - ai",
  "usage": "{prefix}airealtime [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["airealtime"].some(name => registry.get(name))) return;
 registry.register(["airealtime"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "airealtime", source: "ai/ai-realtime.js", groupOnly: false, originalCommands: ["airealtime"] });
 }, { primary:"airealtime", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
