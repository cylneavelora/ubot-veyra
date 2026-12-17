// Modul Telegram asli untuk ult. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"ult",description:"ult: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}ult [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("ult"))return
  registry.register("ult",async ctx=>{
    try{return await rpgPlus({...ctx,command:"ult"},"ult")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"ult",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
