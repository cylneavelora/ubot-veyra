// Modul Telegram asli untuk lawan. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"lawan",description:"lawan: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}lawan [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("lawan"))return
  registry.register("lawan",async ctx=>{
    try{return await rpgPlus({...ctx,command:"lawan"},"lawan")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"lawan",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
