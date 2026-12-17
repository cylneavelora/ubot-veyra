// Modul Telegram asli untuk ojek. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"ojek",description:"ojek: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}ojek [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("ojek"))return
  registry.register("ojek",async ctx=>{
    try{return await rpgPlus({...ctx,command:"ojek"},"ojek")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"ojek",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
