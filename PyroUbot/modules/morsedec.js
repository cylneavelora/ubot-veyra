// Modul Telegram asli untuk morsedec. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"morsedec",description:"morsedec: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}morsedec [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("morsedec"))return
  registry.register("morsedec",async ctx=>{
    try{return await utilityPlus({...ctx,command:"morsedec"},"morsedec")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"morsedec",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
