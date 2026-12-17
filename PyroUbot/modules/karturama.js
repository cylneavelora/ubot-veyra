import { fortune } from './_furina_fortune.js'
export const meta = {title:"Karturama",description:"Adaptasi karturama dari FURINA ke Telegram",usage:"{prefix}karturama",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("karturama"))return
 registry.register(["karturama"],async(ctx)=>{
  try{return await fortune({...ctx,command:"karturama"},"karturama")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"karturama",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
