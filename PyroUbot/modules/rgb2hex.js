// Modul Telegram asli untuk rgb2hex. Logika lengkap ada di _furina_v3_tools.js.
import {utilityPlus} from './_furina_v3_tools.js'
export const meta={title:"rgb2hex",description:"rgb2hex: fitur Furina Tools native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Tools",usage:'{prefix}rgb2hex [argumen]',emoji:"code",aliases:[]}
export default function register({registry}){
  if(registry.get("rgb2hex"))return
  registry.register("rgb2hex",async ctx=>{
    try{return await utilityPlus({...ctx,command:"rgb2hex"},"rgb2hex")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"rgb2hex",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
