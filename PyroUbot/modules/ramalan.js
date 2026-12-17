import { fortune } from './_furina_fortune.js'
export const meta = {title:"Ramalan",description:"Adaptasi ramalan dari FURINA ke Telegram",usage:"{prefix}ramalan [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("ramalan"))return
 registry.register(["ramalan"],async(ctx)=>{
  try{return await fortune({...ctx,command:"ramalan"},"ramalan")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"ramalan",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
