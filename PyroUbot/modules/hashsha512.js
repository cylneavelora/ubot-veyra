// Modul Telegram asli untuk hashsha512. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"hashsha512",description:"hashsha512: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}hashsha512 [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("hashsha512"))return
  registry.register("hashsha512",async ctx=>{
    try{return await utilityPlus({...ctx,command:"hashsha512"},"hashsha512")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"hashsha512",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
