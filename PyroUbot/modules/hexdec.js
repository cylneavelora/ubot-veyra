// Modul Telegram asli untuk hexdec. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"hexdec",description:"hexdec: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}hexdec [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("hexdec"))return
  registry.register("hexdec",async ctx=>{
    try{return await utilityPlus({...ctx,command:"hexdec"},"hexdec")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"hexdec",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
