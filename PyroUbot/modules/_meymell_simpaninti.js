// Shared, atomic on-disk storage for Meymell standalone modules.
import fs from 'node:fs/promises'
import path from 'node:path'
export const meta={hidden:true,title:'Penyimpanan internal',emoji:'module'}
const files=new Map();
function filename(key){return path.join(process.cwd(),'data','meymell_'+key+'.json')}
export async function readStore(key){try{const raw=await fs.readFile(filename(key),'utf8');const j=JSON.parse(raw);return j&&typeof j==='object'&&!Array.isArray(j)?j:{}}catch(e){if(e.code==='ENOENT')return {};throw e}}
export async function updateStore(key,fn){const prior=files.get(key)||Promise.resolve();const next=prior.catch(()=>{}).then(async()=>{const data=await readStore(key);const result=await fn(data);await fs.mkdir(path.dirname(filename(key)),{recursive:true});const tmp=filename(key)+'.'+process.pid+'.tmp';await fs.writeFile(tmp,JSON.stringify(data,null,2),'utf8');await fs.rename(tmp,filename(key));return result});files.set(key,next);return next}
export function getIDs(ctx){const chat=String(ctx.msg?.chat?.id??'0');const user=String(ctx.msg?.sender?.id??ctx.msg?.senderId??ctx.msg?.from?.id??ctx.client?.selfId??'unknown');return {chat,user}}
export function output(ctx,text){return ctx.client.sendText(ctx.msg.chat.id,String(text),{replyTo:ctx.msg.id})}
