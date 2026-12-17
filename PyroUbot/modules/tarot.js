import { fortune } from './_furina_fortune.js'
export const meta = {title:"Tarot",description:"Adaptasi tarot dari FURINA ke Telegram",usage:"{prefix}tarot",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("tarot"))return
 registry.register(["tarot"],async(ctx)=>{
  try{return await fortune({...ctx,command:"tarot"},"tarot")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"tarot",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
