import { fortune } from './_furina_fortune.js'
export const meta = {title:"Harinaas",description:"Adaptasi harinaas dari FURINA ke Telegram",usage:"{prefix}harinaas [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("harinaas"))return
 registry.register(["harinaas"],async(ctx)=>{
  try{return await fortune({...ctx,command:"harinaas"},"harinaas")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"harinaas",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
