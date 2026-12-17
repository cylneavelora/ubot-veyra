import { InputMedia } from '@mtcute/node'
export const meta={title:'Bratvid',description:'Teks animasi Brat untuk Telegram.',category:'Maker',usage:'{prefix}bratvid <teks>',emoji:'image'}
export async function run({client,msg,rawArgs,prefix}){
 const text=String(rawArgs||'').trim()
 const reply=t=>client.sendText(msg.chat.id,t,{replyTo:msg.id})
 if(!text)return reply(`Contoh: ${prefix||'.'}bratvid halo`)
 if(text.length>250)return reply('Maksimal 250 karakter.')
 try{
  const url=`https://brat.siputzx.my.id/gif?text=${encodeURIComponent(text)}`
  const response=await fetch(url,{signal:AbortSignal.timeout(22000)})
  if(!response.ok)throw Error('HTTP '+response.status)
  if(Number(response.headers.get('content-length')||0)>8*1024*1024)throw Error('File animasi terlalu besar')
  const data=Buffer.from(await response.arrayBuffer())
  if(data.length>8*1024*1024||!(['GIF8','RIFF'].includes(data.subarray(0,4).toString('ascii'))))throw Error('API tidak mengirim GIF/WebP')
  return client.sendMedia(msg.chat.id,InputMedia.animation(data,{fileName:'brat.gif'}),{caption:'🎞️ Brat Animation',replyTo:msg.id})
 }catch(e){console.error('[bratvid]',e.message);return reply('❌ Animasi tidak dapat dibuat saat ini. Layanan mungkin sedang bermasalah.')}
}
