import { fortune } from './_furina_fortune.js'
export const meta = {title:"Pekerjaan",description:"Adaptasi pekerjaan dari FURINA ke Telegram",usage:"{prefix}pekerjaan [nama]",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("pekerjaan"))return
 registry.register(["pekerjaan"],async(ctx)=>{
  try{return await fortune({...ctx,command:"pekerjaan"},"pekerjaan")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"pekerjaan",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
