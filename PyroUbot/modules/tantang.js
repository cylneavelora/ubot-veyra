// Modul Telegram asli untuk tantang. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"tantang",description:"tantang: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}tantang [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("tantang"))return
  registry.register("tantang",async ctx=>{
    try{return await rpgPlus({...ctx,command:"tantang"},"tantang")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"tantang",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
