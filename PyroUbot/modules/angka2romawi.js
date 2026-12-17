// Modul Telegram asli untuk angka2romawi. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"angka2romawi",description:"angka2romawi: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}angka2romawi [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("angka2romawi"))return
  registry.register("angka2romawi",async ctx=>{
    try{return await utilityPlus({...ctx,command:"angka2romawi"},"angka2romawi")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"angka2romawi",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
