// Modul Telegram asli untuk base64enc. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"base64enc",description:"base64enc: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}base64enc [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("base64enc"))return
  registry.register("base64enc",async ctx=>{
    try{return await utilityPlus({...ctx,command:"base64enc"},"base64enc")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"base64enc",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
