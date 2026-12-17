// Modul Telegram asli untuk hexenc. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"hexenc",description:"hexenc: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}hexenc [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("hexenc"))return
  registry.register("hexenc",async ctx=>{
    try{return await utilityPlus({...ctx,command:"hexenc"},"hexenc")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"hexenc",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
