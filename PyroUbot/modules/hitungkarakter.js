// Modul Telegram asli untuk hitungkarakter. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"hitungkarakter",description:"hitungkarakter: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}hitungkarakter [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("hitungkarakter"))return
  registry.register("hitungkarakter",async ctx=>{
    try{return await utilityPlus({...ctx,command:"hitungkarakter"},"hitungkarakter")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"hitungkarakter",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
