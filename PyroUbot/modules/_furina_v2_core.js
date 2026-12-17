export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomInt } from 'node:crypto'

const file = path.resolve(process.cwd(), 'data', 'furina_userbot_v2.json')
let state = null
let queue = Promise.resolve()
const empty = () => ({ users: {}, chats: {}, games: {} })
export const rand = (a, b) => randomInt(a, b + 1)
export const pick = a => a[rand(0, a.length - 1)]
export const uid = c => String(c?.msg?.sender?.id ?? c?.user?.id ?? c?.msg?.senderId ?? c?.self?.id ?? c?.msg?.chat?.id ?? 'unknown')
export const cid = c => String(c?.msg?.chat?.id ?? 'unknown')
export const args = c => String(c?.rawArgs ?? c?.args?.join(' ') ?? '').trim()
export const say = (c, value) => c.client.sendText(c.msg.chat.id, String(value).slice(0, 4000), { replyTo:c.msg.id })
export const money = amount => Math.floor(amount || 0).toLocaleString('id-ID')
function freshUser(){ return {cash:6000,bank:0,hp:100,energy:100,exp:0,level:1,attack:12,defense:5,inventory:{},last:{},marriage:null,waifu:null,ring:0,affection:0,job:null,dating:0,criminal:0,police:0,loot:{},nickname:'Sayang',class:'Petualang',invest:0} }
async function getData() {
 if(state) return state
 try { state = JSON.parse(await fs.readFile(file, 'utf8')) } catch(e) { if(e?.code !== 'ENOENT') throw e;state=empty() }
 if(!state || typeof state !== 'object')state=empty()
 for(const k of ['users','chats','games']) if(!state[k] || typeof state[k] !== 'object') state[k]={}
 return state
}
export async function runDB(callback){
 const job = queue.then(async()=>{
  const data=await getData()
  const result=await callback(data)
  await fs.mkdir(path.dirname(file),{recursive:true})
  const tmp = `${file}.${process.pid}.tmp`
  await fs.writeFile(tmp,JSON.stringify(data),{mode:0o600})
  await fs.rename(tmp,file)
  return result
 })
 queue=job.catch(()=>{})
 return job
}
export const getUser = (db,c) => {
 const id = uid(c)
 if(!db.users[id] || typeof db.users[id] !== 'object' || Array.isArray(db.users[id])) db.users[id] = freshUser()
 const u = db.users[id]
 for(const key of ['inventory','last','loot']) if(!u[key] || typeof u[key] !== 'object' || Array.isArray(u[key]))u[key]={}
 for(const [key,value] of Object.entries(freshUser())) if(u[key] == null)u[key]=structuredClone(value)
 for(const key of ['cash','bank','hp','energy','level','exp','attack','defense']){
  const n=Number(u[key]);u[key]=Number.isFinite(n)?Math.max(0,Math.min(n,1e12)):freshUser()[key]
 }
 return u
}
export function cooldown(user,key,ms){const now=Date.now();const last=Number(user.last[key]||0);if(now-last<ms)return Math.ceil((ms-now+last)/1000);user.last[key]=now;return 0}
export function reward(u,amount,exp=0){ u.cash=Math.max(0,Number(u.cash||0)+amount);u.exp=Math.max(0,(u.exp||0)+exp);while(u.exp>=u.level*100){u.exp-=u.level*100;u.level++;u.hp=100;u.energy=100} }
export const clean = v => String(v??'').replace(/[\u0000-\u001F\u007F]/g,' ').slice(0,90)
export const requireEnergy = (u,n=10) => {if(u.energy<n)return `⚡ Energi kurang (${u.energy}/${n}). Pakai .istirahat atau .makan.`;u.energy-=n;return ''}
export function numberArg(c,def=0){const v=Number(args(c).replace(/[,.](?=\d{3}(\D|$))/g,''));return Number.isSafeInteger(v)&&v>=0?v:def}
