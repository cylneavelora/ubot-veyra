// Modul Telegram asli untuk perangnaga. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"perangnaga",description:"perangnaga: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}perangnaga [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("perangnaga"))return
  registry.register("perangnaga",async ctx=>{
    try{return await rpgPlus({...ctx,command:"perangnaga"},"perangnaga")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"perangnaga",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
