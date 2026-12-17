// Modul Telegram asli untuk selisihhari. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"selisihhari",description:"selisihhari: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}selisihhari [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("selisihhari"))return
  registry.register("selisihhari",async ctx=>{
    try{return await utilityPlus({...ctx,command:"selisihhari"},"selisihhari")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"selisihhari",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
