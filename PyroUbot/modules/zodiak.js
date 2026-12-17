import { fortune } from './_furina_fortune.js'
export const meta = {title:"Zodiak",description:"Adaptasi zodiak dari FURINA ke Telegram",usage:"{prefix}zodiak <tanggal>",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("zodiak"))return
 registry.register(["zodiak"],async(ctx)=>{
  try{return await fortune({...ctx,command:"zodiak"},"zodiak")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"zodiak",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
