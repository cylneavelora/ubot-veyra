import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text, usedPrefix, command }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(
      m.chat,
      `*Example :* ${usedPrefix + command} Saya sedang belajar membuat bot whatsapp`,
      m
    )
  }

  let url = `${global.APIs.faa}/faa/quillbot?text=${encodeURIComponent(text)}`
  let res = await fetch(url)
  let json = await res.json()

  if (!json.status) return

  conn.reply(m.chat, json.result.trim(), m)
}

handler.help = ['quillbot']
handler.tags = ['ai']
handler.command = /^quillbot$/i
handler.limit = true

export const meta = {
  "title": "Quillbot",
  "description": "Fitur quillbot",
  "category": "Fitur - ai",
  "usage": "{prefix}quillbot [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["quillbot"].some(name => registry.get(name))) return;
 registry.register(["quillbot"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "quillbot", source: "ai/ai-quilbot.js", groupOnly: false, originalCommands: ["quillbot"] });
 }, { primary:"quillbot", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
