import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(m.chat, '*Example :* .epsilon Apa itu chatbot', m)
  }

  let url = `${global.APIs.faa}/faa/epsilon-ai?text=${encodeURIComponent(text)}`
  let res = await fetch(url)
  let json = await res.json()

  if (!json.status || !json.result?.length) return

  let hasil = json.result.slice(0, 5).map((v, i) => `
${i + 1}. ${v.title}
Penulis: ${v.authors}
Tahun: ${v.year}
Link: ${v.url}

${v.abstract.slice(0, 300)}...
`.trim()).join('\n\n')

  conn.reply(m.chat, hasil, m)
}

handler.help = ['epsilon']
handler.tags = ['ai']
handler.command = /^epsilon$/i
handler.limit = true

export const meta = {
  "title": "Epsilon",
  "description": "Fitur epsilon",
  "category": "Fitur - ai",
  "usage": "{prefix}epsilon [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["epsilon"].some(name => registry.get(name))) return;
 registry.register(["epsilon"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "epsilon", source: "ai/ai-epsilon.js", groupOnly: false, originalCommands: ["epsilon"] });
 }, { primary:"epsilon", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
