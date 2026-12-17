import { runConvertedHandler } from './_meymell_bridge.js';

let handler = async (m, { conn, command, text }) => {
  conn.reply(m.chat, `
*Pertanyaan:* ${command} ${text}
*Jawaban:* ${pickRandom(['di neraka','di surga','di mars','di tengah laut','di dada :v','di hatimu >///<'])}
`.trim(), m, m.mentionedJid ? {
    contextInfo: {
      mentionedJid: m.mentionedJid
    }
  } : {})
}
handler.help = ['dimanakah <pertanyaan>']
handler.tags = ['fun']
handler.command = /^dimanakah$/i
handler.owner = false

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}


export const meta = {
  "title": "Dimanakah",
  "description": "Fitur dimanakah",
  "category": "Fitur - fun",
  "usage": "{prefix}dimanakah [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["dimanakah"].some(name => registry.get(name))) return;
 registry.register(["dimanakah"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "dimanakah", source: "fun/fun-diamakah.js", groupOnly: false, originalCommands: ["dimanakah"] });
 }, { primary:"dimanakah", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
