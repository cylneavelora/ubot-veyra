// Modul Telegram asli untuk karakter. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"karakter",description:"karakter: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}karakter [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("karakter"))return
  registry.register("karakter",async ctx=>{
    try{return await funPlus({...ctx,command:"karakter"},"karakter")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"karakter",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
