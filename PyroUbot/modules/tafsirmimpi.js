// Modul Telegram asli untuk tafsirmimpi. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"tafsirmimpi",description:"tafsirmimpi: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}tafsirmimpi [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("tafsirmimpi"))return
  registry.register("tafsirmimpi",async ctx=>{
    try{return await funPlus({...ctx,command:"tafsirmimpi"},"tafsirmimpi")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"tafsirmimpi",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
