// Modul Telegram asli untuk tanggalhariini. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"tanggalhariini",description:"tanggalhariini: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}tanggalhariini [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("tanggalhariini"))return
  registry.register("tanggalhariini",async ctx=>{
    try{return await utilityPlus({...ctx,command:"tanggalhariini"},"tanggalhariini")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"tanggalhariini",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
