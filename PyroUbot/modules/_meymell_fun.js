export const meta = { hidden: true, title: 'Internal', emoji: 'code' }
import { randomInt } from 'node:crypto'
const choose=items=>items[randomInt(items.length)]
const pct=()=>randomInt(101)
const reply=(ctx,text)=>ctx.client.sendText(ctx.msg.chat.id,text,{replyTo:ctx.msg.id})
export async function fun(ctx,key){
 const arg=String(ctx.rawArgs||'').trim().slice(0,300)
 const name=arg || ctx.self?.displayName || ctx.self?.username || 'Kamu'
 switch(key){
 case 'cekcantik': return reply(ctx,`🎀 Kecantikan ${name}: ${pct()}%\n(Hanya hiburan)`)
 case 'cekganteng':return reply(ctx,`😎 Ketampanan ${name}: ${pct()}%\n(Hanya hiburan)`)
 case 'cekiq':return reply(ctx,`🧠 IQ versi hiburan ${name}: ${randomInt(80,161)}\nBukan tes IQ sungguhan.`)
 case 'cektt':return reply(ctx,`📱 Skor TikTok ${name}: ${pct()}% (hiburan)`)
 case 'angka':{
   const n=Number(arg);if(!Number.isInteger(n)||n<0||n>9)return reply(ctx,'Masukkan angka 0–9. Contoh: .angka 4')
   const pick=randomInt(10);return reply(ctx,`🎲 Tebak angka\nKamu: ${n}\nAcak: ${pick}\n${n===pick?'✅ Benar!':'❌ Belum benar!'}`)
 }
 case 'pilih':{
  const options=arg.split(/\s*(?:\||,|atau)\s*/i).filter(Boolean)
  if(options.length<2||options.length>15)return reply(ctx,'Contoh: .pilih mie | nasi | bakso')
  return reply(ctx,'🎯 Pilihan: '+choose(options))
 }
 case 'cap':return reply(ctx,'🪙 Lempar koin: '+choose(['Angka','Gambar']))
 case 'dadu':return reply(ctx,'🎲 Dadu: '+randomInt(1,7))
 case 'slot':{
  const icons=['🍎','🍌','🍇','🍒','⭐'];const a=Array.from({length:3},()=>choose(icons));return reply(ctx,`${a.join(' | ')}\n${new Set(a).size===1?'Jackpot!':'Coba lagi!'}\n(Tidak menggunakan uang nyata)`)
 }
 case 'stress':return reply(ctx,`🧘 Stres meter (hiburan) ${name}: ${pct()}%`)
 case 'jadian':return reply(ctx,`💕 Kecocokan ${name}: ${pct()}% (hanya permainan)`)
 case 'bucin':return reply(ctx,choose(['Cinta itu sederhana: saling mendengar.','Orang yang tulus hadir tanpa perlu diminta.','Senyum kecil bisa bikin hari lebih hangat.','Yang baik tidak perlu terburu-buru.']))
 case 'sadboy':return reply(ctx,choose(['Ada hari ketika diam lebih mudah dari bercerita.','Tidak semua yang pergi harus dikejar.','Beri ruang untuk hati yang sedang lelah.']))
 case 'quotes':return reply(ctx,choose(['Langkah kecil setiap hari membawa perubahan.','Istirahat juga bagian dari perjalanan.','Jangan bandingkan awalmu dengan akhir orang lain.']))
 case 'tebakwarna':{
  const c=['merah','biru','hijau','kuning','hitam','putih'];return reply(ctx,`🎨 Warna acak: ${choose(c)}`)
 }
 case 'tebakhewan':{
  const rows=[['Hewan besar bercula','badak'],['Mengeong dan berbulu','kucing'],['Lehernya panjang','jerapah'],['Raja hutan','singa']];const [q,a]=choose(rows);return reply(ctx,`🐾 Tebak hewan: ${q}\nJawaban: ||${a}||`)
 }
 default:return reply(ctx,'Perintah belum dikenal.')
 }
}
