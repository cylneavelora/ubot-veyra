import { checkSyntax } from './_furina_security.js'
export const meta = {title:"Checksyntax",description:"Adaptasi checksyntax dari FURINA ke Telegram",usage:"{prefix}checksyntax <kode>",category:"Tools",emoji:"code"}
export default function register({registry}){
 if(registry.get("checksyntax"))return
 registry.register(["checksyntax"],async(ctx)=>{
  try{return await checkSyntax({...ctx,command:"checksyntax"},"checksyntax")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"checksyntax",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
