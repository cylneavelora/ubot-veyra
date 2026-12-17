import { startQuiz } from './_meymell_quiz.js'
export const meta = {title:'Tebak Surah',description:'Tebak nama surah dari ayat Al-Quran.',category:'Game',usage:'{prefix}tebaksurah',emoji:'book'}
const API='https://api.alquran.cloud/v1/ayah/'
export async function run(ctx){
 try{
  const n=Math.floor(Math.random()*6236)+1
  const res=await fetch(API+n+'/ar.alafasy',{signal:AbortSignal.timeout(20000)})
  if(!res.ok)throw Error('HTTP '+res.status)
  const json=await res.json();const row=json?.data
  if(!row?.surah?.englishName||!row?.text)throw Error('Ayat tidak valid')
  return startQuiz(ctx,'tebaksurah',{soal:row.text,audio:row.audio,jawaban:String(row.surah.englishName)})
 }catch(err){console.error('[tebaksurah]',err?.message||err);return ctx.client.sendText(ctx.msg.chat.id,'❌ Gagal mengambil ayat saat ini. Coba lagi nanti.',{replyTo:ctx.msg.id})}
}
