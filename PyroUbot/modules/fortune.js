import { fortune } from './_furina_fortune.js'
export const meta = {title:"Fortune",description:"Adaptasi fortune dari FURINA ke Telegram",usage:"{prefix}fortune [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("fortune"))return
 registry.register(["fortune"],async(ctx)=>{
  try{return await fortune({...ctx,command:"fortune"},"fortune")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"fortune",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
