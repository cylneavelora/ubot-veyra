// Modul Telegram asli untuk ramaljodohbali. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"ramaljodohbali",description:"ramaljodohbali: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}ramaljodohbali [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("ramaljodohbali"))return
  registry.register("ramaljodohbali",async ctx=>{
    try{return await funPlus({...ctx,command:"ramaljodohbali"},"ramaljodohbali")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"ramaljodohbali",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
