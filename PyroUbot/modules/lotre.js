// Modul Telegram asli untuk lotre. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"lotre",description:"lotre: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}lotre [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("lotre"))return
  registry.register("lotre",async ctx=>{
    try{return await rpgPlus({...ctx,command:"lotre"},"lotre")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"lotre",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
