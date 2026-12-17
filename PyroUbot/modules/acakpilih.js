// Modul Telegram asli untuk acakpilih. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"acakpilih",description:"acakpilih: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}acakpilih [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("acakpilih"))return
  registry.register("acakpilih",async ctx=>{
    try{return await utilityPlus({...ctx,command:"acakpilih"},"acakpilih")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"acakpilih",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
