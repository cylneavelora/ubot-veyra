// Modul Telegram asli untuk reversekata. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"reversekata",description:"reversekata: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}reversekata [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("reversekata"))return
  registry.register("reversekata",async ctx=>{
    try{return await utilityPlus({...ctx,command:"reversekata"},"reversekata")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"reversekata",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
