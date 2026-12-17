// Modul Telegram asli untuk randomangka. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"randomangka",description:"randomangka: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}randomangka [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("randomangka"))return
  registry.register("randomangka",async ctx=>{
    try{return await utilityPlus({...ctx,command:"randomangka"},"randomangka")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"randomangka",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
