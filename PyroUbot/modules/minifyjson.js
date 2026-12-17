// Modul Telegram asli untuk minifyjson. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"minifyjson",description:"minifyjson: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}minifyjson [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("minifyjson"))return
  registry.register("minifyjson",async ctx=>{
    try{return await utilityPlus({...ctx,command:"minifyjson"},"minifyjson")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"minifyjson",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
