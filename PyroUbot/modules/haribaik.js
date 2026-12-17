import { fortune } from './_furina_fortune.js'
export const meta = {title:"Haribaik",description:"Adaptasi haribaik dari FURINA ke Telegram",usage:"{prefix}haribaik [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("haribaik"))return
 registry.register(["haribaik"],async(ctx)=>{
  try{return await fortune({...ctx,command:"haribaik"},"haribaik")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"haribaik",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
