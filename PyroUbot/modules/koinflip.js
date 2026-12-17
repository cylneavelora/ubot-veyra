// Modul Telegram asli untuk koinflip. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"koinflip",description:"koinflip: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}koinflip [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("koinflip"))return
  registry.register("koinflip",async ctx=>{
    try{return await utilityPlus({...ctx,command:"koinflip"},"koinflip")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"koinflip",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
