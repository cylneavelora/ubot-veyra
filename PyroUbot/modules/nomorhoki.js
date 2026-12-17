// Modul Telegram asli untuk nomorhoki. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"nomorhoki",description:"nomorhoki: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}nomorhoki [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("nomorhoki"))return
  registry.register("nomorhoki",async ctx=>{
    try{return await funPlus({...ctx,command:"nomorhoki"},"nomorhoki")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"nomorhoki",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
