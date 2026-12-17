export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { premiumSend } from './_furina_premium.js'
const say=(ctx,text)=>premiumSend(ctx,text,'info')
async function json(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(13000),headers:{'User-Agent':'FurinaCeline/1.0 (Telegram userbot)','Accept':'application/json'}})
 if(!r.ok)throw new Error('Provider HTTP '+r.status)
 return r.json()
}
function need(ctx,label){const t=String(ctx.rawArgs||'').trim();if(!t)throw new Error(`Contoh: ${ctx.prefix||'.'}${ctx.command||''} <${label}>`);return t}
function safeUrl(v){const u=new URL(v);if(!['http:','https:'].includes(u.protocol))throw new Error('Hanya link HTTP/HTTPS diperbolehkan');if(!u.hostname||/^(localhost|127\.\d+\.\d+\.\d+|10\.|192\.168\.|169\.254\.|0\.0\.0\.0)/i.test(u.hostname)||/\.local$/i.test(u.hostname))throw new Error('URL lokal tidak diizinkan');return u}
export async function infoApi(ctx,type){
 if(type==='gempa'){
  const {Infogempa}=await json('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json')
  const g=Infogempa?.gempa;if(!g)throw new Error('Data gempa BMKG tidak tersedia')
  return say(ctx,`🌏 GEMPA TERBARU (BMKG)\n📅 ${g.Tanggal||'-'} ${g.Jam||'-'}\n📏 Magnitudo ${g.Magnitude||'-'} · Kedalaman ${g.Kedalaman||'-'}\n📍 ${g.Wilayah||'-'}\n🌊 ${g.Potensi||'-'}\nSumber: BMKG data.bmkg.go.id`)
 }
 if(type==='weather'){
  const place=need(ctx,'kota'),j=await json('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(place))
  const a=j.results?.[0];if(!a)throw new Error('Nama kota tidak ditemukan')
  const x=await json(`https://api.open-meteo.com/v1/forecast?latitude=${a.latitude}&longitude=${a.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`)
  const c=x.current||{}
  return say(ctx,`🌦️ CUACA ${a.name}, ${a.country||''}\n🌡️ ${c.temperature_2m??'-'}°C\n💧 Kelembapan ${c.relative_humidity_2m??'-'}%\n💨 Angin ${c.wind_speed_10m??'-'} km/jam\n🕒 ${c.time||'-'}\nSumber: Open-Meteo`)
 }
 if(type==='npmstalk'){
  const pkg=need(ctx,'nama paket').replace(/^@/,'@');if(!/^(@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i.test(pkg))throw new Error('Nama package npm tidak valid')
  const j=await json('https://registry.npmjs.org/'+encodeURIComponent(pkg).replace('%2F','%2f')+'/latest')
  return say(ctx,`📦 NPM: ${j.name||pkg}\n🔖 Versi: ${j.version||'-'}\n📝 ${(j.description||'-').slice(0,300)}\n🌐 ${j.homepage||`https://www.npmjs.com/package/${pkg}`}`)
 }
 if(type==='myip'){
  const j=await json('https://api.ipify.org?format=json');return say(ctx,`🌐 IP publik hosting userbot: ${j.ip||'-'}\n⚠️ Bukan IP pribadi pemilik Telegram.`)
 }
 if(type==='git'){
  const arg=need(ctx,'owner/repo').replace(/^https?:\/\/github\.com\//i,'').replace(/\/?$/,'')
  if(!/^[a-z\d_.-]+\/[a-z\d_.-]+$/i.test(arg))throw new Error('Format: owner/repo')
  const j=await json('https://api.github.com/repos/'+arg)
  return say(ctx,`🐙 ${j.full_name||arg}\n⭐ ${j.stargazers_count??0} · 🍴 ${j.forks_count??0}\n📝 ${(j.description||'-').slice(0,330)}\n🔗 ${j.html_url||''}`)
 }
 if(type==='wiki'){
  const q=need(ctx,'topik'),j=await json('https://id.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent(q)+'&gsrlimit=1&prop=extracts&exintro=1&explaintext=1&format=json&origin=*')
  const obj=Object.values(j.query?.pages||{})[0];if(!obj)throw new Error('Artikel tidak ditemukan')
  return say(ctx,`📚 ${obj.title}\n\n${String(obj.extract||'Tidak ada ringkasan tersedia').slice(0,1000)}\n\nhttps://id.wikipedia.org/wiki/${encodeURIComponent(obj.title.replaceAll(' ','_'))}`)
 }
 if(type==='wikimedia'){
  const q=need(ctx,'gambar'),j=await json('https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent(q)+'&gsrnamespace=6&gsrlimit=4&prop=imageinfo&iiprop=url&format=json&origin=*')
  const rows=Object.values(j.query?.pages||{}).map(x=>`${x.title}\n${x.imageinfo?.[0]?.url||'-'}`).slice(0,4)
  if(!rows.length)throw new Error('Gambar tidak ditemukan')
  return say(ctx,'🖼️ WIKIMEDIA COMMONS\n\n'+rows.join('\n\n'))
 }
 if(type==='tinyurl'){
  const u=safeUrl(need(ctx,'url'))
  const r=await fetch('https://is.gd/create.php?format=simple&url='+encodeURIComponent(u.toString()),{signal:AbortSignal.timeout(12000)})
  if(!r.ok)throw new Error('Layanan URL singkat bermasalah')
  const txt=(await r.text()).trim();if(!/^https:\/\/is\.gd\/\S+$/i.test(txt))throw new Error('Gagal membuat URL pendek')
  return say(ctx,`🔗 Tautan pendek:\n${txt}`)
 }
 throw new Error('Provider belum tersedia')
}
