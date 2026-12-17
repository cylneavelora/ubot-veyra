import { analyzeUrl } from './_furina_security.js'
export const meta = {title:"Cekphising",description:"Adaptasi cekphising dari FURINA ke Telegram",usage:"{prefix}cekphising <url>",category:"Keamanan",emoji:"shield"}
export default function register({registry}){
 if(registry.get("cekphising"))return
 registry.register(["cekphising"],async(ctx)=>{
  try{return await analyzeUrl({...ctx,command:"cekphising"},"cekphising")}
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e.message||e).slice(0,180),{replyTo:ctx.msg.id})}
 },{primary:"cekphising",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
