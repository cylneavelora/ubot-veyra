// Modul Telegram asli untuk cocokpasangan. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"cocokpasangan",description:"cocokpasangan: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}cocokpasangan [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("cocokpasangan"))return
  registry.register("cocokpasangan",async ctx=>{
    try{return await funPlus({...ctx,command:"cocokpasangan"},"cocokpasangan")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"cocokpasangan",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
