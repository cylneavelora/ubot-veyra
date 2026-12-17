// Modul Telegram asli untuk hurufkecil. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"hurufkecil",description:"hurufkecil: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}hurufkecil [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("hurufkecil"))return
  registry.register("hurufkecil",async ctx=>{
    try{return await utilityPlus({...ctx,command:"hurufkecil"},"hurufkecil")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"hurufkecil",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
