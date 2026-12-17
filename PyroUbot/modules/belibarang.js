// Telegram addition for the FURINA marketplace (not an original FURINA case).
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = {title:"belibarang",description:'Beli item di pasar RPG FURINA (uang virtual).',usage:'{prefix}belibarang batu 2',category:'FURINA RPG',emoji:'shop',aliases:[]}
export default function register({registry}){if(registry.get("belibarang"))return;registry.register("belibarang",async ctx=>{try{return await extraRpg(ctx,'belibarang')}catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+e.message,{replyTo:ctx.msg.id})}},{primary:"belibarang",description:meta.description,category:meta.category,emoji:meta.emoji})}
