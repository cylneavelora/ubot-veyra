import { fortune } from './_furina_fortune.js'
export const meta = {title:"Peruntungan",description:"Adaptasi peruntungan dari FURINA ke Telegram",usage:"{prefix}peruntungan [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("peruntungan"))return
 registry.register(["peruntungan"],async(ctx)=>{
  try{return await fortune({...ctx,command:"peruntungan"},"peruntungan")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"peruntungan",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
