// Modul Telegram asli untuk binerenc. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"binerenc",description:"binerenc: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}binerenc [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("binerenc"))return
  registry.register("binerenc",async ctx=>{
    try{return await utilityPlus({...ctx,command:"binerenc"},"binerenc")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"binerenc",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
