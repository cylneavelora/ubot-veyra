// Modul Telegram asli untuk topkekayaan. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"topkekayaan",description:"topkekayaan: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}topkekayaan [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("topkekayaan"))return
  registry.register("topkekayaan",async ctx=>{
    try{return await rpgPlus({...ctx,command:"topkekayaan"},"topkekayaan")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"topkekayaan",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
