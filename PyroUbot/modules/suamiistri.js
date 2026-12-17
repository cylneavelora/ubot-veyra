// Modul Telegram asli untuk suamiistri. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"suamiistri",description:"suamiistri: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}suamiistri [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("suamiistri"))return
  registry.register("suamiistri",async ctx=>{
    try{return await funPlus({...ctx,command:"suamiistri"},"suamiistri")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"suamiistri",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
