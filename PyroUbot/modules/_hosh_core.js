// Hoshino -> Meymell Telegram adapter. No WhatsApp SDK, sessions or network side effects at import.
import fs from 'node:fs'
import path from 'node:path'
import { randomInt, createHash } from 'node:crypto'
export const meta = {hidden:true, title:'Hoshino shared core', emoji:'premium'}
const root=process.cwd()
const dbPath=path.join(root,'data','meymell_hoshino_v1.json')
const roomGames=new Map()
export const pick = a => a[randomInt(a.length)]
export const text = c => String(c.rawArgs||'').trim()
export const who = c => String(c.self?.id || c.msg?.sender?.id || 0)
export const room = c => `${who(c)}:${c.msg?.chat?.id||0}`
export const clean = s => String(s??'').replace(/[\u0000-\u0009\u000b-\u001f]/g,' ').slice(0,3500)
export const html = s => String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export async function say(c,s,{rich=true}={}) {
 const out=clean(s)
 if(rich&&c.rich?.reply){try{
  const title=c.rich.emoji?.('premium')||'✦'
  return await c.rich.reply(`<h2>${title} CELINE • HOSHINO</h2><p>${html(out).replaceAll('\n','</p><p>')}</p>`,{title:'Celine Hoshino',description:'Telegram userbot module'})
 }catch(e){/* Rich bridge might be unavailable; fall back to Telegram text */}}
 return c.client.sendText(c.msg.chat.id,out,{replyTo:c.msg.id})
}
export async function guard(c,fn){try{return await fn()}catch(e){return say(c,'❌ '+String(e?.message||e).slice(0,220),{rich:false})}}
function readDB(){try{const j=JSON.parse(fs.readFileSync(dbPath,'utf8'));return j&&typeof j==='object'?j:{users:{},clans:{},catalog:{},orders:{}}}catch{return {users:{},clans:{},catalog:{},orders:{}}}}
export function transact(fn){let db=readDB();db.users||={};db.clans||={};db.catalog||={};db.orders||={};const res=fn(db);fs.mkdirSync(path.dirname(dbPath),{recursive:true});const tmp=dbPath+'.tmp';fs.writeFileSync(tmp,JSON.stringify(db,null,2),{mode:0o600});fs.renameSync(tmp,dbPath);return res}
export function getUser(db,c){const id=who(c);let p=db.users[id];if(!p)p=db.users[id]={coin:2500,energy:100,exp:0,materials:{wood:5,iron:3,stone:4,fish:0,food:2,leather:0,gold:0},items:{},last:{},clan:null,stats:{wins:0,losses:0}};p.materials||={};p.items||={};p.last||={};p.stats||={wins:0,losses:0};return p}
export function gain(p,cost=0,reward=0,cool=0,k=''){const now=Date.now();if(cool&&now-Number(p.last[k]||0)<cool)throw Error('Cooldown '+Math.ceil((cool-(now-p.last[k]))/1000)+' detik');if((p.energy||0)<cost)throw Error('Energi kurang. Pulihkan via .meditation atau .stamina.');p.energy-=cost;p.coin=Math.max(0,p.coin+reward);p.exp+=Math.max(1,Math.floor(reward/20));if(k)p.last[k]=now}
export function session(c,id,entry){const k=room(c)+':'+id; if(entry!==undefined){if(entry===null)roomGames.delete(k);else roomGames.set(k,entry)}return roomGames.get(k)}
export function stablePercent(c,name,target=''){const hash=createHash('sha256').update(name+':'+who(c)+':'+target.trim().toLowerCase()).digest();return hash[0]%101}
export function valueRequired(c,usage){const s=text(c);if(!s)throw Error('Contoh: .'+usage);return s}
