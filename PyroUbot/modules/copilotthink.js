import { runConvertedHandler } from './_meymell_bridge.js';

import axios from 'axios'

let handler = async (m, { conn, text, usedPrefix, command }) => {
  await m.react('✨')

  if (!text) {
    return m.reply(`Contoh penggunaan:
${usedPrefix + command} Siapa presiden indonesia sekarang?`)
  }

  try {
    const url = `${global.APIs.deline}/ai/copilot-think?text=${encodeURIComponent(text)}`
    const { data } = await axios.get(url)

    if (!data.status) throw 'AI error'

    m.reply(data.result.text.trim())

  } catch (e) {
    console.error(e)
    m.reply('Gagal mengambil jawaban dari AI.')
  }
}

handler.help = ['copilotthink <pertanyaan>']
handler.tags = ['ai']
handler.command = /^copilotthink$/i
handler.limit = true

export const meta = {
  "title": "Copilotthink",
  "description": "Fitur copilotthink",
  "category": "Fitur - ai",
  "usage": "{prefix}copilotthink [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["copilotthink"].some(name => registry.get(name))) return;
 registry.register(["copilotthink"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "copilotthink", source: "ai/ai-copilotthink.js", groupOnly: false, originalCommands: ["copilotthink"] });
 }, { primary:"copilotthink", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
