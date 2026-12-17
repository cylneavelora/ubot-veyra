import { fortune } from './_furina_fortune.js'
export const meta = {title:"Jodohku",description:"Adaptasi jodohku dari FURINA ke Telegram",usage:"{prefix}jodohku [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("jodohku"))return
 registry.register(["jodohku"],async(ctx)=>{
  try{return await fortune({...ctx,command:"jodohku"},"jodohku")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"jodohku",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
