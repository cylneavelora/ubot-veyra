import { runConvertedHandler } from './_meymell_bridge.js';

let handler = async (m, { conn }) => {
  let teks = [
    'Badut paling setia yang masih berharap dia balik lagi padahal udah punya yang baru 🤡'
  ]

  let hasil = teks[Math.floor(Math.random() * teks.length)]

  conn.sendMessage(m.chat, {
    text: hasil
  }, { quoted: m })
}

handler.help = ['carabalikan']
handler.tags = ['fun']
handler.command = /^carabalikan$/i

export const meta = {
  "title": "Carabalikan",
  "description": "Fitur carabalikan",
  "category": "Fitur - fun",
  "usage": "{prefix}carabalikan [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["carabalikan"].some(name => registry.get(name))) return;
 registry.register(["carabalikan"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "carabalikan", source: "fun/fun-carabalikan.js", groupOnly: false, originalCommands: ["carabalikan"] });
 }, { primary:"carabalikan", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
