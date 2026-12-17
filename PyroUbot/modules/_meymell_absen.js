export const meta = { hidden: true, title: 'Internal', emoji: 'code' }
import fs from 'node:fs/promises'
import path from 'node:path'
const FILE=path.resolve(process.cwd(),'data/meymell-absen.json')
let cache,mutex=Promise.resolve()
async function load(){if(cache)return cache;try{const j=JSON.parse(await fs.readFile(FILE,'utf8'));cache=j&&typeof j==='object'?j:{}}catch{cache={}}return cache}
async function save(){await fs.mkdir(path.dirname(FILE),{recursive:true});const tmp=FILE+'.tmp';await fs.writeFile(tmp,JSON.stringify(cache,null,2),{mode:0o600});await fs.rename(tmp,FILE)}
const reply=(ctx,s)=>ctx.client.sendText(ctx.msg.chat.id,s.slice(0,3800),{replyTo:ctx.msg.id})
const isGroup=(chat)=>/group|supergroup/i.test(String(chat?.type||'')) || chat?.isGroup===true
async function isAdmin(ctx){
 const {client,msg,self}=ctx
 try{const row=await client.getChatMember(msg.chat.id,self.id);return row?.status==='creator'||row?.status==='admin'||row?.isAdmin===true||row?.isCreator===true}
 catch{return false}
}
export async function absen(ctx,command){
 if(!isGroup(ctx.msg?.chat))return reply(ctx,'❌ Absensi hanya berlaku di grup Telegram.')
 const job=async()=>{
  const db=await load(), key=String(ctx.self?.id||'0')+':'+String(ctx.msg.chat.id),row=db[key]
  let res=''
  if(command==='mulaiabsen'){
   if(row)res=`📋 Absensi sudah aktif. ${Object.keys(row.users||{}).length} peserta hadir.`
   else{db[key]={created:Date.now(),users:{}};res='📢 Absensi dimulai! Gunakan .absen untuk hadir, .listabsen untuk daftar peserta.'}
  }else if(command==='absen'){
   if(!row)res='❌ Absensi belum dibuka. Ketik .mulaiabsen dahulu.'
   else{const id=String(ctx.self?.id||ctx.msg?.sender?.id||0)
    if(row.users?.[id])res='⚠️ Akun ini sudah absen.'
    else{row.users ||= {};row.users[id]={name:String(ctx.self?.displayName||ctx.self?.username||id).slice(0,64),date:Date.now()};res=`✅ Berhasil absen! Total: ${Object.keys(row.users).length} peserta.`}}
  }else if(command==='listabsen'){
   if(!row)res='Belum ada absensi aktif.'
   else{const rows=Object.values(row.users||{});res='📋 List Absensi\n'+(rows.length?rows.slice(0,75).map((u,i)=>`${i+1}. ${u.name} — ${new Date(u.date).toLocaleTimeString('id-ID')}`).join('\n'):'Belum ada peserta.')+`\nTotal: ${rows.length}`}
  }else if(command==='resetabsen'){
   if(!row)res='Tidak ada absensi aktif.'
   else if(!(await isAdmin(ctx)))res='❌ Hanya admin grup yang bisa mereset absensi.'
   else{delete db[key];res='♻️ Absensi berhasil direset.'}
  }
  await save();return reply(ctx,res)
 }
 const pending=mutex.then(job,job);mutex=pending.then(()=>{},()=>{});return pending
}

// Peserta lain dapat mengetik "hadir" saat absensi aktif. Hook ini hanya
// merespons frasa tunggal dan satu kali per peserta untuk menghindari spam.
export async function incomingAbsen({client,msg,self}){
 if(!isGroup(msg?.chat))return
 if(!/^(hadir|absen)$/i.test(String(msg.text||'').trim()))return
 const who=String(msg.sender?.id || '')
 if(!who || who===String(self?.id||''))return
 const job=async()=>{
  const db=await load(), key=String(self?.id||0)+':'+String(msg.chat.id)
  const row=db[key]; if(!row || row.users?.[who])return
  row.users ||= {}
  row.users[who]={name:String(msg.sender?.displayName||msg.sender?.username||who).slice(0,64),date:Date.now()}
  await save()
  return client.sendText(msg.chat.id,`✅ ${row.users[who].name} tercatat hadir. Total ${Object.keys(row.users).length} peserta.`,{replyTo:msg.id})
 }
 const pending=mutex.then(job,job);mutex=pending.then(()=>{},()=>{});return pending
}
