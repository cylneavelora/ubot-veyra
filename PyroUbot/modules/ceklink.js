import { analyzeUrl } from './_furina_security.js'
export const meta = {title:"Ceklink",description:"Adaptasi ceklink dari FURINA ke Telegram",usage:"{prefix}ceklink <url>",category:"Keamanan",emoji:"shield"}
export default function register({registry}){
 if(registry.get("ceklink"))return
 registry.register(["ceklink"],async(ctx)=>{
  try{return await analyzeUrl({...ctx,command:"ceklink"},"ceklink")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"ceklink",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
