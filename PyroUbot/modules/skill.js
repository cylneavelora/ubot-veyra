// Modul Telegram asli untuk skill. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"skill",description:"skill: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}skill [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("skill"))return
  registry.register("skill",async ctx=>{
    try{return await rpgPlus({...ctx,command:"skill"},"skill")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"skill",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
