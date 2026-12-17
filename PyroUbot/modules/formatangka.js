// Modul Telegram asli untuk formatangka. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"formatangka",description:"formatangka: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}formatangka [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("formatangka"))return
  registry.register("formatangka",async ctx=>{
    try{return await utilityPlus({...ctx,command:"formatangka"},"formatangka")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"formatangka",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
