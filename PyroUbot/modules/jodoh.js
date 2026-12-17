import { fortune } from './_furina_fortune.js'
export const meta = {title:"Jodoh",description:"Adaptasi jodoh dari FURINA ke Telegram",usage:"{prefix}jodoh [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("jodoh"))return
 registry.register(["jodoh"],async(ctx)=>{
  try{return await fortune({...ctx,command:"jodoh"},"jodoh")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"jodoh",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
