import { fortune } from './_furina_fortune.js'
export const meta = {title:"Ramalanjodohbali",description:"Adaptasi ramalanjodohbali dari FURINA ke Telegram",usage:"{prefix}ramalanjodohbali [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("ramalanjodohbali"))return
 registry.register(["ramalanjodohbali"],async(ctx)=>{
  try{return await fortune({...ctx,command:"ramalanjodohbali"},"ramalanjodohbali")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"ramalanjodohbali",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
