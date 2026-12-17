// Modul Telegram asli untuk pilihclass. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"pilihclass",description:"pilihclass: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}pilihclass [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("pilihclass"))return
  registry.register("pilihclass",async ctx=>{
    try{return await rpgPlus({...ctx,command:"pilihclass"},"pilihclass")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"pilihclass",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
