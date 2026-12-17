import { runConvertedHandler } from './_meymell_bridge.js';

import axios from "axios"

let handler = async (m, { conn, text }) => {
    if (!text) {
        return m.reply(
            "Contoh:\n.fakepilih Messi,Ronaldo"
        )
    }

    let [teks1, teks2] = text.split(",")

    if (!teks1 || !teks2) {
        return m.reply(
            "Format salah!\nContoh:\n.fakepilih Messi,Ronaldo"
        )
    }

    try {
        await m.reply("⏳ Membuat gambar...")

        const url = `https://api.synoxcloud.biz.id/canvas/drakehotline?teks1=${encodeURIComponent(teks1.trim())}&teks2=${encodeURIComponent(teks2.trim())}`

        await conn.sendMessage(m.chat, {
            image: { url },
            caption: "✅ Fake Pilih Berhasil"
        }, { quoted: m })

    } catch (e) {
        console.error(e)
        m.reply(`❌ Error: ${e.message}`)
    }
}

handler.help = ["fakepilih <teks1,teks2>"]
handler.tags = ["fun"]
handler.command = /^fakepilih$/i

export const meta = {
  "title": "Fakepilih",
  "description": "Fitur fakepilih",
  "category": "Fitur - fun",
  "usage": "{prefix}fakepilih [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["fakepilih"].some(name => registry.get(name))) return;
 registry.register(["fakepilih"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "fakepilih", source: "fun/fun-pilih.js", groupOnly: false, originalCommands: ["fakepilih"] });
 }, { primary:"fakepilih", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
