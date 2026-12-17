import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(m.chat, '*Example :* .kbbi Anu', m)
  }

  let url = `${global.APIs.faa}/faa/kbbi?q=${encodeURIComponent(text)}`
  let res = await fetch(url)
  let json = await res.json()

  if (!json.status || !json.result) return

  let hasil = `
${json.result.kata}

${json.result.keterangan}
`.trim()

  conn.reply(m.chat, hasil, m)
}

handler.help = ['kbbi']
handler.tags = ['internet']
handler.command = /^kbbi$/i
handler.limit = true

export const meta = {
  "title": "Kbbi",
  "description": "Fitur kbbi",
  "category": "Fitur - internet",
  "usage": "{prefix}kbbi [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["kbbi"].some(name => registry.get(name))) return;
 registry.register(["kbbi"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "kbbi", source: "internet/internet-kbbi.js", groupOnly: false, originalCommands: ["kbbi"] });
 }, { primary:"kbbi", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
