export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { premiumSend } from './_furina_premium.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomInt } from 'node:crypto'
const saveTo=path.join(process.cwd(),'data','furina_userbot_pets.json')
const animal=['kucing','anjing','rubah','kelinci','panda','serigala','naga']
let all, queue=Promise.resolve()
const send=(c,t)=>premiumSend(c,t,'premium')
async function db(){if(!all){try{all=JSON.parse(await fs.readFile(saveTo,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;all={}}}return all}
function uid(ctx){return `${ctx.self?.id||0}:${ctx.msg.sender?.id||ctx.msg.from?.id||ctx.msg.chat.id}`}
async function persist(){
 queue=queue.catch(()=>{}).then(async()=>{
  await fs.mkdir(path.dirname(saveTo),{recursive:true})
  const temp=saveTo+'.tmp-'+process.pid
  await fs.writeFile(temp,JSON.stringify(all,null,2))
  await fs.rename(temp,saveTo)
 });return queue
}
export async function petAction(ctx,type){
 const records=await db(), id=uid(ctx)
 const state=records[id] ||= {coins:500,pet:'',name:'',health:100,food:80,xp:0,wins:0,lastSalary:0}
 const arg=String(ctx.rawArgs||'').trim(),key=arg.toLowerCase()
 const status=()=>`🐾 ${state.name||'Belum punya peliharaan'} (${state.pet||'-'})\n❤️ HP ${state.health}/100 · 🍖 Kenyang ${state.food}/100\n⭐ XP ${state.xp} · 🥇 Menang ${state.wins}\n🪙 Koin ${state.coins}`
 if(type==='petstore'||type==='petshop')return send(ctx,`🛒 TOKO PET\nPilih: ${animal.join(', ')}\nHarga hewan 150 koin.\nBeli lewat .${ctx.command||'setpet'} <hewan> <nama>\n\n${status()}`)
 if(type==='setpet'){
  if(!arg)return send(ctx,status()+'\nPilih: .setpet <hewan> <nama>')
  const [kind,...names]=key.split(/\s+/)
  if(!animal.includes(kind))throw new Error('Hewan tersedia: '+animal.join(', '))
  if(state.pet)throw new Error('Kamu sudah punya hewan. Hanya satu peliharaan per akun.')
  if(state.coins<150)throw new Error('Koin tidak cukup')
  state.pet=kind;state.name=names.join(' ').slice(0,30)||kind;state.coins-=150;await persist();return send(ctx,'✅ Peliharaan berhasil diadopsi!\n'+status())
 }
 if(type==='equippet')return send(ctx,state.pet?`🐾 ${status()}\nPeliharaan ini aktif otomatis.`:'Kamu belum punya hewan. Gunakan .petstore.')
 if(type==='gajian'){
   const now=Date.now();if(now-state.lastSalary<86400000)return send(ctx,`⏳ Gajian lagi dalam ${Math.ceil((86400000-(now-state.lastSalary))/3600000)} jam.`)
   state.coins+=100;state.lastSalary=now;await persist();return send(ctx,'🪙 Gajian 100 koin!\n'+status())
 }
 if(!state.pet)return send(ctx,'🐾 Kamu belum punya pet. Cek .petstore')
 if(type==='feedpet'||type==='kasihmakan'){
  if(state.coins<10)return send(ctx,'Butuh 10 koin untuk membeli makanan pet.')
  state.coins-=10;state.food=Math.min(100,state.food+25);state.health=Math.min(100,state.health+8)
  await persist();return send(ctx,'🍖 Hewan diberi makan!\n'+status())
 }
 if(type==='adupet'||type==='petbattle'){
  if(state.food<15||state.health<20)return send(ctx,'Pet butuh makan atau memulihkan HP sebelum bertarung.')
  state.food-=15;state.health=Math.max(0,state.health-randomInt(4,20))
  const win=randomInt(0,100)<(50+Math.min(20,Math.floor(state.xp/15)))
  if(win){state.wins++;state.coins+=randomInt(10,40);state.xp+=10}
  else state.xp+=3
  await persist();return send(ctx,`${win?'🏆 Menang latihan':'💔 Kalah latihan'}\n${status()}\n\nLatihan saja; tidak ada taruhan uang asli.`)
 }
 throw new Error('Operasi pet tidak tersedia')
}
