// Modul Telegram asli untuk timestampunix. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"timestampunix",description:"timestampunix: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}timestampunix [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("timestampunix"))return
  registry.register("timestampunix",async ctx=>{
    try{return await utilityPlus({...ctx,command:"timestampunix"},"timestampunix")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"timestampunix",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
