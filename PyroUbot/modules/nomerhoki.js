import { fortune } from './_furina_fortune.js'
export const meta = {title:"Nomerhoki",description:"Adaptasi nomerhoki dari FURINA ke Telegram",usage:"{prefix}nomerhoki <angka>",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("nomerhoki"))return
 registry.register(["nomerhoki"],async(ctx)=>{
  try{return await fortune({...ctx,command:"nomerhoki"},"nomerhoki")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"nomerhoki",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
