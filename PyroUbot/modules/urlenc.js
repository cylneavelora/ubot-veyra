// Modul Telegram asli untuk urlenc. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"urlenc",description:"urlenc: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}urlenc [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("urlenc"))return
  registry.register("urlenc",async ctx=>{
    try{return await utilityPlus({...ctx,command:"urlenc"},"urlenc")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"urlenc",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
