// Modul Telegram asli untuk morseenc. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"morseenc",description:"morseenc: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}morseenc [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("morseenc"))return
  registry.register("morseenc",async ctx=>{
    try{return await utilityPlus({...ctx,command:"morseenc"},"morseenc")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"morseenc",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
