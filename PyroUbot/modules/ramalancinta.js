import { fortune } from './_furina_fortune.js'
export const meta = {title:"Ramalancinta",description:"Adaptasi ramalancinta dari FURINA ke Telegram",usage:"{prefix}ramalancinta [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("ramalancinta"))return
 registry.register(["ramalancinta"],async(ctx)=>{
  try{return await fortune({...ctx,command:"ramalancinta"},"ramalancinta")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"ramalancinta",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
