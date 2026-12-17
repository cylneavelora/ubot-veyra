import { fortune } from './_furina_fortune.js'
export const meta = {title:"Harisangar",description:"Adaptasi harisangar dari FURINA ke Telegram",usage:"{prefix}harisangar [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("harisangar"))return
 registry.register(["harisangar"],async(ctx)=>{
  try{return await fortune({...ctx,command:"harisangar"},"harisangar")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"harisangar",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
