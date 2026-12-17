import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(m.chat, '*Example :* .jeeves Halo', m)
  }

  let url = `${global.APIs.faa}/faa/jeeves-ai?prompt=${encodeURIComponent(text)}`
  let res = await fetch(url)
  let json = await res.json()

  if (!json.status) return

  conn.reply(m.chat, json.result.trim(), m)
}

handler.help = ['jeeves']
handler.tags = ['ai']
handler.command = /^jeeves$/i
handler.limit = true

export const meta = {
  "title": "Jeeves",
  "description": "Fitur jeeves",
  "category": "Fitur - ai",
  "usage": "{prefix}jeeves [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["jeeves"].some(name => registry.get(name))) return;
 registry.register(["jeeves"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "jeeves", source: "ai/ai-jeeves.js", groupOnly: false, originalCommands: ["jeeves"] });
 }, { primary:"jeeves", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
