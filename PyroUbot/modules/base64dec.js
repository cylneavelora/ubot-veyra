// Modul Telegram asli untuk base64dec. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"base64dec",description:"base64dec: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}base64dec [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("base64dec"))return
  registry.register("base64dec",async ctx=>{
    try{return await utilityPlus({...ctx,command:"base64dec"},"base64dec")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"base64dec",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
