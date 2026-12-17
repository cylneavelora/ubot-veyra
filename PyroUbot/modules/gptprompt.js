import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(
      m.chat,
      '*Example :* .gptprompt Seolah kamu Ryo Yamada | Halo',
      m
    )
  }

  let [prompt, isi] = text.split('|').map(v => v.trim())
  if (!prompt || !isi) {
    return conn.reply(
      m.chat,
      '*Example :* .gptprompt Seolah kamu Ryo Yamada | Halo',
      m
    )
  }

  let url = `${global.APIs.faa}/faa/gpt-promt?prompt=${encodeURIComponent(prompt)}&text=${encodeURIComponent(isi)}`
  let res = await fetch(url)
  let json = await res.json()

  if (!json.status) return

  conn.reply(m.chat, json.result.trim(), m)
}

handler.help = ['gptprompt']
handler.tags = ['ai']
handler.command = /^gptprompt$/i
handler.limit = true

export const meta = {
  "title": "Gptprompt",
  "description": "Fitur gptprompt",
  "category": "Fitur - ai",
  "usage": "{prefix}gptprompt [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["gptprompt"].some(name => registry.get(name))) return;
 registry.register(["gptprompt"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "gptprompt", source: "ai/ai-gptprompt.js", groupOnly: false, originalCommands: ["gptprompt"] });
 }, { primary:"gptprompt", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
