import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text, usedPrefix, command }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(
      m.chat,
      `*Example :* ${usedPrefix + command} Siapa Ryo Yamada`,
      m
    )
  }

  let url = `${global.APIs.faa}/faa/powerbrain-ai?text=${encodeURIComponent(text)}`
  let res = await fetch(url)
  let json = await res.json()

  if (!json.status) return

  conn.reply(m.chat, json.result.trim(), m)
}

handler.help = ['powerbrain']
handler.tags = ['ai']
handler.command = /^powerbrain$/i
handler.limit = true

export const meta = {
  "title": "Powerbrain",
  "description": "Fitur powerbrain",
  "category": "Fitur - ai",
  "usage": "{prefix}powerbrain [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["powerbrain"].some(name => registry.get(name))) return;
 registry.register(["powerbrain"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "powerbrain", source: "ai/ai-powerbrain.js", groupOnly: false, originalCommands: ["powerbrain"] });
 }, { primary:"powerbrain", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
