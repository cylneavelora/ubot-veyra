// Modul Telegram asli untuk upgradeduel. Logika lengkap ada di _furina_v3_rpg.js.
import {rpgPlus} from './_furina_v3_rpg.js'
export const meta={title:"upgradeduel",description:"upgradeduel: fitur Furina RPG native Telegram, tidak menggunakan fungsi WhatsApp.",category:"Furina RPG",usage:'{prefix}upgradeduel [argumen]',emoji:"star",aliases:[]}
export default function register({registry}){
  if(registry.get("upgradeduel"))return
  registry.register("upgradeduel",async ctx=>{
    try{return await rpgPlus({...ctx,command:"upgradeduel"},"upgradeduel")}
    catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,180),{replyTo:ctx.msg.id})}
  },{primary:"upgradeduel",description:meta.description,category:meta.category,emoji:meta.emoji,usage:meta.usage})
}
