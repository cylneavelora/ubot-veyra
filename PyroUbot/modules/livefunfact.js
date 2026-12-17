// Modul Telegram asli untuk livefunfact. Logika lengkap ada di _furina_v3_fun.js.
import {funPlus} from './_furina_v3_fun.js'
export const meta={title:"livefunfact",description:"livefunfact: fitur Furina Fun native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina Fun",usage:'{prefix}livefunfact [argumen]',emoji:"sparkle",aliases:[]}
export default function register({registry}){
  if(registry.get("livefunfact"))return
  registry.register("livefunfact",async ctx=>{
    try{return await funPlus({...ctx,command:"livefunfact"},"livefunfact")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"livefunfact",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
