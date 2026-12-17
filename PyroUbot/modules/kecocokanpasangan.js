import { fortune } from './_furina_fortune.js'
export const meta = {title:"Kecocokanpasangan",description:"Adaptasi kecocokanpasangan dari FURINA ke Telegram",usage:"{prefix}kecocokanpasangan <2 nama>",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("kecocokanpasangan"))return
 registry.register(["kecocokanpasangan"],async(ctx)=>{
  try{return await fortune({...ctx,command:"kecocokanpasangan"},"kecocokanpasangan")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"kecocokanpasangan",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
