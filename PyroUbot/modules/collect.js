// Modul Telegram asli untuk collect. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"collect",description:"collect: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}collect [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("collect"))return
  registry.register("collect",async ctx=>{
    try{return await rpgPlus({...ctx,command:"collect"},"collect")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"collect",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
