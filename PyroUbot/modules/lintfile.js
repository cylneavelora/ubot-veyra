import { checkSyntax } from './_furina_security.js'
export const meta = {title:"Lintfile",description:"Adaptasi lintfile dari FURINA ke Telegram",usage:"{prefix}lintfile <kode>",category:"Tools",emoji:"code"}
export default function register({registry}){
 if(registry.get("lintfile"))return
 registry.register(["lintfile"],async(ctx)=>{
  try{return await checkSyntax({...ctx,command:"lintfile"},"lintfile")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"lintfile",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
