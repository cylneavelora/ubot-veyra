import { runConvertedHandler } from './_meymell_bridge.js';

let handler = async (m, { conn, command, text }) => {
	
    if (!text) return conn.reply(m.chat, '• *Example :* .cektt elaina', m)
	
  conn.reply(m.chat, `
╭━━━━°「 *TT nya ${text}* 」°
┃
┊• Nama : ${text}
┃• TT : ${pickRandom(['Putih','Hitam','Putih mulus','Hytam banget','Karatan ☠️'])}
┊• Pentil : ${pickRandom(['Hytam','Pink','kecil','Perfect'])}
┃• Ukuran : ${pickRandom(['Tepos','Spek Nasi KFC','Tobrut','32','34','36'])}
╰═┅═━––––––๑
`.trim(), m)
}
handler.help = ['cektt *<name>*']
handler.tags = ['fun']
handler.command = /^cekpentil|cektt/i

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}

export const meta = {
  "title": "Cekpentil",
  "description": "Fitur cekpentil/cektt",
  "category": "Fitur - fun",
  "usage": "{prefix}cekpentil [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["cekpentil", "cektt"].some(name => registry.get(name))) return;
 registry.register(["cekpentil", "cektt"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "cekpentil", source: "fun/fun-cektt.js", groupOnly: false, originalCommands: ["cekpentil","cektt"] });
 }, { primary:"cekpentil", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
