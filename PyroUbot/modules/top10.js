// Modul Telegram asli untuk top10. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"top10",description:"top10: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}top10 [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("top10"))return
  registry.register("top10",async ctx=>{
    try{return await rpgPlus({...ctx,command:"top10"},"top10")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"top10",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
