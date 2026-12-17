import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);

let handler = async (m, { conn }) => {

  let data = await (await fetch('https://raw.githubusercontent.com/KazukoGans/database/main/anime/ppcouple.json')).json()
  let cita = data[Math.floor(Math.random() * data.length)]
  
  let cowi = await(await fetch(cita.cowo)).buffer()
  await conn.sendFile(m.chat, cowi, '', '♂️', m)
  let ciwi = await(await fetch(cita.cewe)).buffer()
  await conn.sendFile(m.chat, ciwi, '', '♀️', m)
}
handler.help = ['ppcouple', 'ppcp']
handler.tags = ['internet']
handler.command = /^(pp(cp|couple))$/i
handler.limit = true

export const meta = {
  "title": "Ppcouple",
  "description": "Fitur ppcouple/ppcp",
  "category": "Fitur - internet",
  "usage": "{prefix}ppcouple [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["ppcouple"].some(name => registry.get(name))) return;
 registry.register(["ppcouple"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "ppcouple", source: "internet/internet-ppcp.js", groupOnly: false, originalCommands: ["ppcouple","ppcp"] });
 }, { primary:"ppcouple", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
