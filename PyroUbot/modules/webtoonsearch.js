import { runConvertedHandler } from './_meymell_bridge.js';

import axios from 'axios'

let handler = async (m, { conn, text, usedPrefix, command }) => {
    await m.react('✨')

    if (!text) {
        return m.reply(`Contoh penggunaan:
${usedPrefix + command} lookism`)
    }

    try {
        const url = `${global.APIs.deline}/search/webtoon?q=${encodeURIComponent(text)}`
        const { data } = await axios.get(url)

        if (!data.status || !data.result.original.length) {
            throw 'Webtoon tidak ditemukan'
        }

        const w = data.result.original[0]

        const img = await axios.get(w.image, {
            responseType: 'arraybuffer',
            headers: {
                Referer: 'https://www.webtoons.com/'
            }
        })

        const caption = `📚 *${w.title}*
👤 Author: ${w.author}
👁️ ${w.viewCount}
🔗 ${w.link}`

        await conn.sendFile(m.chat, img.data, 'webtoon.jpg', caption, m)

    } catch (e) {
        console.error(e)
        m.reply('Gagal mencari Webtoon.')
    }
}

handler.help = ['webtoonsearch <judul>']
handler.tags = ['search']
handler.command = /^webtoonsearch$/i
handler.limit = true

export const meta = {
  "title": "Webtoonsearch",
  "description": "Fitur webtoonsearch",
  "category": "Fitur - search",
  "usage": "{prefix}webtoonsearch [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["webtoonsearch"].some(name => registry.get(name))) return;
 registry.register(["webtoonsearch"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "webtoonsearch", source: "search/search-webton.js", groupOnly: false, originalCommands: ["webtoonsearch"] });
 }, { primary:"webtoonsearch", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
