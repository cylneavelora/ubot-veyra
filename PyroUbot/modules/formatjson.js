// Modul Telegram asli untuk formatjson. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"formatjson",description:"formatjson: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}formatjson [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("formatjson"))return
  registry.register("formatjson",async ctx=>{
    try{return await utilityPlus({...ctx,command:"formatjson"},"formatjson")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"formatjson",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
