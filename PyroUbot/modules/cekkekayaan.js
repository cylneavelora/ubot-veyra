// Modul Telegram asli untuk cekkekayaan. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"cekkekayaan",description:"cekkekayaan: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}cekkekayaan [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("cekkekayaan"))return
  registry.register("cekkekayaan",async ctx=>{
    try{return await rpgPlus({...ctx,command:"cekkekayaan"},"cekkekayaan")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"cekkekayaan",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
