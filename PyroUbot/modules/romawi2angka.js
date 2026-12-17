// Modul Telegram asli untuk romawi2angka. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"romawi2angka",description:"romawi2angka: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}romawi2angka [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("romawi2angka"))return
  registry.register("romawi2angka",async ctx=>{
    try{return await utilityPlus({...ctx,command:"romawi2angka"},"romawi2angka")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"romawi2angka",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
