// Modul Telegram asli untuk sifat. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"sifat",description:"sifat: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}sifat [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("sifat"))return
  registry.register("sifat",async ctx=>{
    try{return await funPlus({...ctx,command:"sifat"},"sifat")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"sifat",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
