// Modul Telegram asli untuk hashsha1. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"hashsha1",description:"hashsha1: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}hashsha1 [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("hashsha1"))return
  registry.register("hashsha1",async ctx=>{
    try{return await utilityPlus({...ctx,command:"hashsha1"},"hashsha1")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"hashsha1",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
