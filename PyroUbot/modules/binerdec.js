// Modul Telegram asli untuk binerdec. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"binerdec",description:"binerdec: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}binerdec [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("binerdec"))return
  registry.register("binerdec",async ctx=>{
    try{return await utilityPlus({...ctx,command:"binerdec"},"binerdec")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"binerdec",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
