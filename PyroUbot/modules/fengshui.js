import { fortune } from './_furina_fortune.js'
export const meta = {title:"Fengshui",description:"Adaptasi fengshui dari FURINA ke Telegram",usage:"{prefix}fengshui [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("fengshui"))return
 registry.register(["fengshui"],async(ctx)=>{
  try{return await fortune({...ctx,command:"fengshui"},"fengshui")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"fengshui",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
