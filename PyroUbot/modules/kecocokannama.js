import { fortune } from './_furina_fortune.js'
export const meta = {title:"Kecocokannama",description:"Adaptasi kecocokannama dari FURINA ke Telegram",usage:"{prefix}kecocokannama <2 nama>",category:"Fun",emoji:"star"}
export default function register({registry}){
 if(registry.get("kecocokannama"))return
 registry.register(["kecocokannama"],async(ctx)=>{
  try{return await fortune({...ctx,command:"kecocokannama"},"kecocokannama")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"kecocokannama",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
