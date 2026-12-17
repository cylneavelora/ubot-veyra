// Modul Telegram asli untuk slugify. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"slugify",description:"slugify: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}slugify [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("slugify"))return
  registry.register("slugify",async ctx=>{
    try{return await utilityPlus({...ctx,command:"slugify"},"slugify")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"slugify",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
