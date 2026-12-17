import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


let handler = async (m, { conn, text, usedPrefix, command }) => {
  await m.react('✨')

  if (!text) {
    return conn.reply(
      m.chat,
      `Example : ${usedPrefix + command} Senang`,
      m
    )
  }

  try {
    let api = `${global.APIs.faa}/faa/tafsir-mimpi?mimpi=${encodeURIComponent(text)}`
    let res = await fetch(api)
    let json = await res.json()

    if (!json.status) throw 'API error'

    let hasil = `Tafsir mimpi: *${json.mimpi}*\n\n${json.result}`

    conn.reply(m.chat, hasil, m)
  } catch (e) {
    console.error(e)
    conn.reply(m.chat, '⚠️ Gagal mengambil tafsir mimpi.', m)
  }
}

handler.help = ['mimpi2 <kata>']
handler.tags = ['fun']
handler.command = /^mimpi2$/i
handler.limit = true

export const meta = {
  "title": "Mimpi2",
  "description": "Fitur mimpi2",
  "category": "Fitur - fun",
  "usage": "{prefix}mimpi2 [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["mimpi2"].some(name => registry.get(name))) return;
 registry.register(["mimpi2"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "mimpi2", source: "fun/tafsirmimpi.js", groupOnly: false, originalCommands: ["mimpi2"] });
 }, { primary:"mimpi2", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
