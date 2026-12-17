import { startQuiz } from './_meymell_quiz.js'
export const meta = { title: 'Tebak Warna', description: 'Tebak angka pada gambar Ishihara.', category: 'Game', usage: '{prefix}tebakwarna', emoji: 'image' }
const API='https://raw.githubusercontent.com/siputzx/databasee/main/games/butawarna.json'
export async function run(ctx){
 try{
  const res=await fetch(API,{signal:AbortSignal.timeout(17000)})
  if(!res.ok)throw new Error(`HTTP ${res.status}`)
  const rows=await res.json()
  if(!Array.isArray(rows))throw new Error('Format salah')
  const good=rows.filter(x=>x && /^https:\/\//.test(x.image||'') && /^\d+$/.test(String(x.correct||'')))
  if(!good.length)throw new Error('Soal kosong')
  const row=good[Math.floor(Math.random()*good.length)]
  return startQuiz(ctx,'tebakwarna',{soal:'Berapakah angka pada gambar?',img:row.image,jawaban:String(row.correct)})
 }catch(err){console.error('[tebakwarna]',err?.message||err);return ctx.client.sendText(ctx.msg.chat.id,'❌ Soal tes warna belum tersedia dari provider. Coba beberapa saat lagi.',{replyTo:ctx.msg.id})}
}
