// Modul Telegram asli untuk perangcentaur. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"perangcentaur",description:"perangcentaur: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}perangcentaur [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("perangcentaur"))return
  registry.register("perangcentaur",async ctx=>{
    try{return await rpgPlus({...ctx,command:"perangcentaur"},"perangcentaur")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"perangcentaur",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
