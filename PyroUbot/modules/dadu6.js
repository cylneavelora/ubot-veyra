// Modul Telegram asli untuk dadu6. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"dadu6",description:"dadu6: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}dadu6 [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("dadu6"))return
  registry.register("dadu6",async ctx=>{
    try{return await utilityPlus({...ctx,command:"dadu6"},"dadu6")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"dadu6",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
