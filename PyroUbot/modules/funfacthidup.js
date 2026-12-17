// Modul Telegram asli untuk funfacthidup. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"funfacthidup",description:"funfacthidup: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}funfacthidup [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("funfacthidup"))return
  registry.register("funfacthidup",async ctx=>{
    try{return await funPlus({...ctx,command:"funfacthidup"},"funfacthidup")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"funfacthidup",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
