import { fortune } from './_furina_fortune.js'
export const meta = {title:"Shio",description:"Adaptasi shio dari FURINA ke Telegram",usage:"{prefix}shio <tahun>",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("shio"))return
 registry.register(["shio"],async(ctx)=>{
  try{return await fortune({...ctx,command:"shio"},"shio")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"shio",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
