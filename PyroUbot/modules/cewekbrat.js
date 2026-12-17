import { runConvertedHandler } from './_meymell_bridge.js';

import axios from 'axios'

let handler = async (m, { conn, text, usedPrefix, command }) => {
    if (!text) {
        return m.reply(`Contoh penggunaan:
${usedPrefix + command} Halo hilman`)
    }

    const url = `${global.APIs.deline}/maker/cewekbrat?text=${encodeURIComponent(text)}`

    try {
        const { data } = await axios.get(url, { responseType: 'arraybuffer' })
        await conn.sendFile(m.chat, data, 'cewekbrat.jpg', '', m)
    } catch (e) {
        console.error(e)
        m.reply('Gagal membuat gambar cewek brat.')
    }
}

handler.help = ['cewekbrat <teks>']
handler.tags = ['maker']
handler.command = /^cewekbrat$/i
handler.limit = true

export const meta = {
  "title": "Cewekbrat",
  "description": "Fitur cewekbrat",
  "category": "Fitur - maker",
  "usage": "{prefix}cewekbrat [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["cewekbrat"].some(name => registry.get(name))) return;
 registry.register(["cewekbrat"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "cewekbrat", source: "maker/maker-cewekbrat.js", groupOnly: false, originalCommands: ["cewekbrat"] });
 }, { primary:"cewekbrat", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
