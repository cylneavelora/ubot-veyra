import { fortune } from './_furina_fortune.js'
export const meta = {title:"Arahrejeki",description:"Adaptasi arahrejeki dari FURINA ke Telegram",usage:"{prefix}arahrejeki [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("arahrejeki"))return
 registry.register(["arahrejeki"],async(ctx)=>{
  try{return await fortune({...ctx,command:"arahrejeki"},"arahrejeki")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"arahrejeki",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
