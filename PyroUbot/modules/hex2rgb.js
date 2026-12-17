// Modul Telegram asli untuk hex2rgb. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"hex2rgb",description:"hex2rgb: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}hex2rgb [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("hex2rgb"))return
  registry.register("hex2rgb",async ctx=>{
    try{return await utilityPlus({...ctx,command:"hex2rgb"},"hex2rgb")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"hex2rgb",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
