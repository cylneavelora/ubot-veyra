// Modul Telegram asli untuk hurufbesar. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"hurufbesar",description:"hurufbesar: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}hurufbesar [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("hurufbesar"))return
  registry.register("hurufbesar",async ctx=>{
    try{return await utilityPlus({...ctx,command:"hurufbesar"},"hurufbesar")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"hurufbesar",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
