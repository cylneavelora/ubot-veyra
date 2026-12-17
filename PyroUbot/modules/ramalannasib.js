import { fortune } from './_furina_fortune.js'
export const meta = {title:"Ramalannasib",description:"Adaptasi ramalannasib dari FURINA ke Telegram",usage:"{prefix}ramalannasib [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("ramalannasib"))return
 registry.register(["ramalannasib"],async(ctx)=>{
  try{return await fortune({...ctx,command:"ramalannasib"},"ramalannasib")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"ramalannasib",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
