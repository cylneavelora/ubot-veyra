import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(m.chat, '*Example :* .gita Halo', m)
  }

  let url = `${global.APIs.faa}/faa/gita-ai?text=${encodeURIComponent(text)}`
  let res = await fetch(url)
  let json = await res.json()

  if (!json.status) return

  conn.reply(m.chat, json.result.trim(), m)
}

handler.help = ['gita']
handler.tags = ['ai']
handler.command = /^gita$/i
handler.limit = true

export const meta = {
  "title": "Gita",
  "description": "Fitur gita",
  "category": "Fitur - ai",
  "usage": "{prefix}gita [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["gita"].some(name => registry.get(name))) return;
 registry.register(["gita"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "gita", source: "ai/ai-gita.js", groupOnly: false, originalCommands: ["gita"] });
 }, { primary:"gita", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
