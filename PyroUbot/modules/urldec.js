// Modul Telegram asli untuk urldec. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"urldec",description:"urldec: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}urldec [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("urldec"))return
  registry.register("urldec",async ctx=>{
    try{return await utilityPlus({...ctx,command:"urldec"},"urldec")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"urldec",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
