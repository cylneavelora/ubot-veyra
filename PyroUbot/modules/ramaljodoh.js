// Modul Telegram asli untuk ramaljodoh. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"ramaljodoh",description:"ramaljodoh: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}ramaljodoh [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("ramaljodoh"))return
  registry.register("ramaljodoh",async ctx=>{
    try{return await funPlus({...ctx,command:"ramaljodoh"},"ramaljodoh")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"ramaljodoh",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
