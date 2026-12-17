import { runConvertedHandler } from './_meymell_bridge.js';

import axios from 'axios'

let handler = async (m, { conn }) => {
    try {
        const url = `${global.APIs.deline}/random/ppcouple`

        const { data } = await axios.get(url)

        if (!data.status) throw 'API error'

        const { cowo, cewe } = data.result

        await conn.sendFile(m.chat, cowo, 'cowo.jpg', '👦 PP Couple Cowo', m)
        await conn.sendFile(m.chat, cewe, 'cewe.jpg', '👧 PP Couple Cewe', m)

    } catch (e) {
        console.error(e)
        m.reply('Gagal mengambil PP couple.')
    }
}

handler.help = ['ppcp', 'ppcouple']
handler.tags = ['random']
handler.command = /^(ppcp|ppcouple)$/i
handler.limit = true

export const meta = {
  "title": "Ppcp",
  "description": "Fitur ppcp/ppcouple",
  "category": "Fitur - fun",
  "usage": "{prefix}ppcp [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["ppcp"].some(name => registry.get(name))) return;
 registry.register(["ppcp"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "ppcp", source: "fun/random-ppcp.js", groupOnly: false, originalCommands: ["ppcp","ppcouple"] });
 }, { primary:"ppcp", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
