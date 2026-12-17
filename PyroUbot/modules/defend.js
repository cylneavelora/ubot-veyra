// Modul Telegram asli untuk defend. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"defend",description:"defend: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}defend [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("defend"))return
  registry.register("defend",async ctx=>{
    try{return await rpgPlus({...ctx,command:"defend"},"defend")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"defend",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
