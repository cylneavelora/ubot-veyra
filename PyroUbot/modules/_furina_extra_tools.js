export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
// Native Telegram ports from supported Furina commands. No Baileys or WhatsApp identifiers.
import { randomInt } from 'node:crypto'
import { premiumSend } from './_furina_premium.js'
const esc=x=>String(x??'').replace(/[<>]/g,'').slice(0,2000)
const text=c=>String(c.rawArgs??c.args?.join(' ')??'').trim()
const send=(c,s)=>premiumSend(c,s,'sparkle')
async function senderInfo(ctx){
 let u=ctx.msg.sender||{};try{u=await ctx.msg.getCompleteSender?.()||u}catch{}
 return {id:u.id??ctx.msg.senderId??ctx.msg.chat.id,name:[u.firstName,u.lastName].filter(Boolean).join(' ')||u.displayName||'Pengguna',username:u.username||'-'}
}
const pick=a=>a[randomInt(a.length)]
export async function extraTools(ctx,action){
 const input=text(ctx)
 switch(action){
 case 'id':case 'profile':{
  const u=await senderInfo(ctx)
  return send(ctx,`👤 TELEGRAM PROFILE\nNama: ${esc(u.name)}\nUsername: ${esc(u.username)}\nUser ID: ${u.id}\nChat ID: ${ctx.msg.chat?.id??'-'}`)
 }
 case 'status':{
  const up=Math.round(process.uptime()),d=Math.floor(up/86400),h=Math.floor(up%86400/3600),m=Math.floor(up%3600/60)
  const mb=(process.memoryUsage().rss/1048576).toFixed(1)
  return send(ctx,`✅ Userbot aktif\nUptime proses: ${d}h ${h}j ${m}m\nRAM proses: ${mb} MiB\nNode: ${process.version}`)
 }
 case 'quotechat':case 'quotly':{
  let source=input
  if(!source){try{const r=await ctx.client.getReplyTo(ctx.msg);source=r?.text||r?.message||''}catch{}}
  if(!source)return send(ctx,`Balas pesan atau ketik .${ctx.command} <kalimat>`)
  source=esc(source).slice(0,1300)
  const result=action==='quotly'?`╭─ ❝ QUOTE TELEGRAM ❞ ─╮\n${source.split('\n').map(x=>'│ '+x).join('\n')}\n╰─────────────────╯`:`❝ ${source} ❞\n— Quote Telegram`
  return send(ctx,result)
 }
 case 'checklink':{
  if(!input)return send(ctx,`Contoh: .${ctx.command} https://example.com`)
  let url;try{url=new URL(input)}catch{return send(ctx,'URL tidak valid. Gunakan https://...')}
  const host=url.hostname.toLowerCase(),isHttp=['http:','https:'].includes(url.protocol)
  const privateHost=/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.0\.0\.0|\[::1\])/.test(host)
  const warning=url.protocol==='http:'||host.includes('xn--')||host.match(/\d+\.\d+\.\d+\.\d+/)||url.username||url.password
  return send(ctx,`🔎 ANALISIS FORMAT LINK\nDomain: ${host}\nSkema: ${url.protocol}\n${!isHttp||privateHost?'🚫 Tidak aman untuk dibuka dari server.':warning?'⚠️ Periksa domain dengan hati-hati.':'✅ Tidak ditemukan indikator sederhana dalam format URL.'}\n\nIni bukan pemindai malware/reputasi situs.`)
 }
 case 'artimimpi':{
  if(!input)return send(ctx,`Contoh: .${ctx.command} hujan`)
  const d={hujan:'masa perubahan dan emosi',laut:'rasa ingin bebas atau petualangan',ular:'kekhawatiran atau kewaspadaan',terbang:'harapan dan kebebasan',gigi:'perasaan tidak aman',sekolah:'belajar dan tanggung jawab',uang:'nilai diri dan prioritas',rumah:'rasa aman dan keluarga',kucing:'kemandirian dan kenyamanan',banjir:'emosi yang terasa penuh'}
  const q=input.toLowerCase(),k=Object.keys(d).find(x=>q.includes(x));return send(ctx,`🌙 Tafsir hiburan: ${esc(input)}\n${k?`Dalam simbolisme populer, ${k} sering diasosiasikan dengan ${d[k]}.`:'Tafsir mimpi berbeda-beda menurut budaya dan pengalaman pribadi.'}\n(Bukan ramalan ilmiah.)`)
 }
 case 'rate':{
  if(!input)return send(ctx,`Contoh: .${ctx.command} mie ayam`)
  // stable fun rating (same topic => same value for the day)
  const today=new Date().toISOString().slice(0,10),s=input.toLowerCase()+today
  let h=0;for(const ch of s)h=(Math.imul(31,h)+ch.charCodeAt(0))>>>0
  return send(ctx,`⭐ Nilai hiburan untuk “${esc(input)}”: ${h%101}/100\nHanya permainan, bukan penilaian fakta.`)
 }
 case 'speedtest':{
  const start=performance.now()
  try{const response=await fetch('https://www.cloudflare.com/cdn-cgi/trace',{signal:AbortSignal.timeout(6000)});if(!response.ok)throw new Error('HTTP '+response.status);await response.text();const ms=Math.round(performance.now()-start);return send(ctx,`🌐 Uji respons HTTPS: ${ms} ms ke Cloudflare\nIni bukan tes kecepatan download/upload.`)}catch(e){return send(ctx,`⚠️ Tes jaringan gagal: ${esc(e.message).slice(0,90)}`)}
 }
 case 'detiknews':{
  try{
   const response=await fetch('https://rss.detik.com/index.php/detikcom',{signal:AbortSignal.timeout(9000),headers:{'User-Agent':'Mozilla/5.0'}})
   if(!response.ok)throw new Error('HTTP '+response.status)
   const xml=(await response.text()).slice(0,120000)
   const hits=[...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].slice(0,6)
   const stories=hits.map(x=>{const title=/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(x[1])?.[1]||'Berita';const link=/<link>([\s\S]*?)<\/link>/i.exec(x[1])?.[1]||'';return {title:title.replace(/<[^>]*>/g,'').trim().slice(0,130),link:link.trim()}})
   if(!stories.length)throw new Error('RSS kosong/tidak kompatibel')
   return send(ctx,'📰 Berita terbaru RSS Detik\n\n'+stories.map((x,i)=>`${i+1}. ${x.title}\n${x.link}`).join('\n\n'))
  }catch(e){return send(ctx,`⚠️ RSS berita sedang tidak dapat diakses: ${esc(e.message).slice(0,100)}`)}
 }
 default:throw new Error('Tool belum tersedia')
 }
}
