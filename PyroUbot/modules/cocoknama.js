// Modul Telegram asli untuk cocoknama. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"cocoknama",description:"cocoknama: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}cocoknama [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("cocoknama"))return
  registry.register("cocoknama",async ctx=>{
    try{return await funPlus({...ctx,command:"cocoknama"},"cocoknama")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"cocoknama",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
