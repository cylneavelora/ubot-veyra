import { runConvertedHandler } from './_meymell_bridge.js';

import axios from 'axios'

let handler = async (m, { conn, text, usedPrefix, command }) => {
    await m.react('✨')

    if (!text) {
        return m.reply(`Contoh penggunaan:
${usedPrefix + command} beautiful dance`)
    }

    try {
        const url = `${global.APIs.deline}/search/douyin?q=${encodeURIComponent(text)}`
        const { data } = await axios.get(url)

        if (!data.status) throw 'API error'

        await conn.sendFile(
            m.chat,
            data.video,
            'douyin.mp4',
            data.caption,
            m
        )

    } catch (e) {
        console.error(e)
        m.reply('Gagal mencari video Douyin.')
    }
}

handler.help = ['douyinsearch <query>']
handler.tags = ['search']
handler.command = /^douyinsearch$/i
handler.limit = true

export const meta = {
  "title": "Douyinsearch",
  "description": "Fitur douyinsearch",
  "category": "Fitur - search",
  "usage": "{prefix}douyinsearch [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["douyinsearch"].some(name => registry.get(name))) return;
 registry.register(["douyinsearch"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "douyinsearch", source: "search/search-douyinsearch.js", groupOnly: false, originalCommands: ["douyinsearch"] });
 }, { primary:"douyinsearch", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
