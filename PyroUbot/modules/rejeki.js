import { fortune } from './_furina_fortune.js'
export const meta = {title:"Rejeki",description:"Adaptasi rejeki dari FURINA ke Telegram",usage:"{prefix}rejeki [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("rejeki"))return
 registry.register(["rejeki"],async(ctx)=>{
  try{return await fortune({...ctx,command:"rejeki"},"rejeki")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"rejeki",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
