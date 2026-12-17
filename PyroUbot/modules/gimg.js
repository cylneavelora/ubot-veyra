import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(m.chat, '*Example :* .gimg Ryo Yamada', m)
  }

  let url = `${global.APIs.faa}/faa/google-image?query=${encodeURIComponent(text)}`
  let res = await fetch(url)
  let json = await res.json()

  if (!json.status || !json.result?.length) return

  for (let img of json.result.slice(0, 5)) {
    await conn.sendFile(m.chat, img, 'image.jpg', '', m)
  }
}

handler.help = ['gimg']
handler.tags = ['internet']
handler.command = /^gimg$/i
handler.limit = true

export const meta = {
  "title": "Gimg",
  "description": "Fitur gimg",
  "category": "Fitur - internet",
  "usage": "{prefix}gimg [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["gimg"].some(name => registry.get(name))) return;
 registry.register(["gimg"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "gimg", source: "internet/internet-gimg.js", groupOnly: false, originalCommands: ["gimg"] });
 }, { primary:"gimg", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
