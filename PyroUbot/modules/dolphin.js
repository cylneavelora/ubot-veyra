import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text }) => {
  await m.react('✨')

  if (!text) return

  let url = `${global.APIs.faa}/faa/dolphin-ai?text=${encodeURIComponent(text)}`
  let res = await fetch(url)
  let json = await res.json()

  if (!json.status) return

  conn.reply(m.chat, json.result.trim(), m)
}

handler.help = ['dolphin <pertanyaan>']
handler.tags = ['ai']
handler.command = /^dolphin$/i
handler.limit = true

export const meta = {
  "title": "Dolphin",
  "description": "Fitur dolphin",
  "category": "Fitur - ai",
  "usage": "{prefix}dolphin [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["dolphin"].some(name => registry.get(name))) return;
 registry.register(["dolphin"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "dolphin", source: "ai/ai-dolphin.js", groupOnly: false, originalCommands: ["dolphin"] });
 }, { primary:"dolphin", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
