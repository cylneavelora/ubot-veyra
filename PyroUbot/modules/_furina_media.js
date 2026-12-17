export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { getFurinaData } from './_furina_datasets.js'
import { randomInt } from 'node:crypto'
import { InputMedia } from '@mtcute/node'

const MAX_BYTES = 12 * 1024 * 1024
const wait = ms => new Promise(resolve => setTimeout(resolve,ms))
const pictureCache = new Map()
const safeUrl = value => {
 const u = new URL(String(value))
 const host = u.hostname.toLowerCase().replace(/\.$/,'')
 if(u.protocol !== 'https:' || u.username || u.password || u.port || !host) throw new Error('URL media harus HTTPS publik')
 if(host==='localhost' || host==='0.0.0.0' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('Alamat jaringan privat ditolak')
 const parts=host.split('.').map(Number)
 if(parts.length===4 && parts.every(n=>Number.isInteger(n)&&n>=0&&n<=255)){
  const [a,b]=parts
  if(a===0||a===10||a===127||a>=224||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===169&&b===254)||(a===100&&b>=64&&b<=127))throw new Error('IP privat ditolak')
 }
 if(host.startsWith('[')||host.includes(':'))throw new Error('IPv6 literal tidak didukung untuk URL media')
 return u.toString()
}
export async function requestPublicImage(url) {
 let current=safeUrl(url)
 for(let n=0;n<4;n++){
  const r=await fetch(current,{signal:AbortSignal.timeout(15000),redirect:'manual',headers:{'User-Agent':'CelineFurina/2.0','Accept':'image/*'}})
  if([301,302,303,307,308].includes(r.status)){
    const location=r.headers.get('location');if(!location)throw new Error('Redirect media tanpa lokasi')
    current=safeUrl(new URL(location,current).toString());continue
  }
  return r
 }
 throw new Error('Terlalu banyak redirect gambar')
}
export async function fetchImage(url) {
  url = safeUrl(url)
  const r = await requestPublicImage(url)
  if (!r.ok) throw new Error('Unduh gambar gagal: HTTP '+r.status)
  if (Number(r.headers.get('content-length')||0)>MAX_BYTES) throw new Error('Gambar terlalu besar')
  const type = String(r.headers.get('content-type')||'').toLowerCase()
  const parts = []; let size=0
  if (!r.body) throw new Error('Respons gambar kosong')
  for await (const p of r.body) { size += p.length; if(size>MAX_BYTES) { try { await r.body.cancel() }catch {} throw new Error('Gambar terlalu besar') } parts.push(Buffer.from(p)) }
  const bytes=Buffer.concat(parts)
  const jpg=bytes.length>3&&bytes[0]===255&&bytes[1]===216
  const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
  const gif=bytes.subarray(0,3).toString('ascii')==='GIF'
  const webp=bytes.subarray(0,4).toString('ascii')==='RIFF'&&bytes.subarray(8,12).toString('ascii')==='WEBP'
  if(!jpg&&!png&&!gif&&!webp)throw new Error('Respons bukan gambar yang valid')
  return { bytes, ext: jpg?'jpg':png?'png':gif?'gif':'webp', mime:jpg?'image/jpeg':png?'image/png':gif?'image/gif':'image/webp' }
}
async function sendImage(ctx,url,caption){
 const {bytes,ext}=await fetchImage(url)
 const opts={ fileName: `furina.${ext}` }
 const media=ext==='gif' ? InputMedia.animation(bytes,opts) : InputMedia.photo(bytes,opts)
 return ctx.client.sendMedia(ctx.msg.chat.id,media,{caption,replyTo:ctx.msg.id})
}
export async function randomPicture(ctx,category){
 let urls=pictureCache.get(category)
 if(!urls){
   urls=getFurinaData(category)
   if(!Array.isArray(urls)||!urls.length)throw new Error('Dataset gambar kosong')
   pictureCache.set(category,urls)
 }
 const idx=randomInt(urls.length)
 let lastError
 for(let i=0;i<Math.min(5,urls.length);i++){
   try{return await sendImage(ctx,urls[(idx+i)%urls.length],`✨ ${category.toUpperCase()} · FURINA → Telegram`)}
   catch(e){ lastError=e }
 }
 throw new Error(`Semua URL gambar gagal diakses: ${String(lastError?.message||'provider offline')}`)
}
const validReactions=new Set('waifu neko shinobu megumin bully cuddle cry hug awoo kiss lick pat smug bonk yeet blush smile wave highfive handhold nom bite glomp slap kill kick happy wink poke dance cringe tickle feed gecg'.split(' '))
const waifuCategories=new Set('waifu neko shinobu bully cry hug kiss lick pat smug highfive nom bite slap wink poke dance cringe blush'.split(' '))
let nekosCategories=null
async function providerUrl(category){
 if(waifuCategories.has(category)){
  try{
   const r=await fetch(`https://api.waifu.pics/sfw/${category}`,{signal:AbortSignal.timeout(10000),headers:{'User-Agent':'CelineFurina/2.0'}})
   if(r.ok){const d=await r.json();if(typeof d.url==='string')return d.url}
  }catch{}
 }
 if(!nekosCategories){
  const r=await fetch('https://nekos.best/api/v2/endpoints',{signal:AbortSignal.timeout(10000),headers:{'User-Agent':'CelineFurina/2.0 (Telegram)'}})
  if(!r.ok)throw new Error('Provider kategori anime tidak tersedia')
  nekosCategories=new Set(Object.keys(await r.json()))
 }
 if(!nekosCategories.has(category))throw new Error(`Kategori anime ${category} tidak tersedia dari provider aktif`)
 const r=await fetch(`https://nekos.best/api/v2/${category}`,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'CelineFurina/2.0 (Telegram)'}})
 if(!r.ok)throw new Error('API anime tidak tersedia: '+r.status)
 const d=await r.json(),url=d?.results?.[0]?.url
 if(typeof url!=='string')throw new Error('URL reaksi anime tidak ditemukan')
 return url
}
export async function animeReaction(ctx,category){
 if(!validReactions.has(category))throw new Error('Reaksi anime belum tersedia')
 const url=await providerUrl(category)
 return sendImage(ctx,url,`✨ ${category.toUpperCase()}`)
}
