export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { premiumSend } from './_furina_premium.js'
import {createHash,randomInt} from 'node:crypto'
const reply=(ctx,t)=>premiumSend(ctx,t,'star')
const zodiac=[['Capricorn',1,19],['Aquarius',2,18],['Pisces',3,20],['Aries',4,19],['Taurus',5,20],['Gemini',6,20],['Cancer',7,22],['Leo',8,22],['Virgo',9,22],['Libra',10,22],['Scorpio',11,21],['Sagitarius',12,21],['Capricorn',12,31]]
const animals=['Tikus','Kerbau','Macan','Kelinci','Naga','Ular','Kuda','Kambing','Monyet','Ayam','Anjing','Babi']
const tarot=[['The Fool','Awal baru dan rasa ingin tahu.'],['The Magician','Kreativitas dan kemampuan.'],['The High Priestess','Renungan dan intuisi.'],['The Empress','Merawat dan bertumbuh.'],['The Emperor','Rencana dan tanggung jawab.'],['The Hierophant','Belajar dari pengalaman.'],['The Lovers','Keselarasan dan pilihan.'],['The Chariot','Tekad mencapai tujuan.'],['Strength','Keberanian dan kesabaran.'],['The Hermit','Waktu untuk merenung.'],['Wheel of Fortune','Perubahan dan peluang.'],['Justice','Pertimbangan yang seimbang.'],['The Hanged Man','Sudut pandang baru.'],['Death','Mengakhiri kebiasaan lama.'],['Temperance','Menemukan keseimbangan.'],['The Devil','Kenali hal yang mengikatmu.'],['The Tower','Menyusun ulang rencana.'],['The Star','Harapan dan inspirasi.'],['The Moon','Tidak semua hal terlihat jelas.'],['The Sun','Kejelasan dan semangat.'],['Judgement','Evaluasi keputusan.'],['The World','Penutup satu tahap dan awal tahap lain.']]
const lines=['Coba hal baru yang sederhana hari ini.','Berikan waktu untuk mendengar pendapat orang lain.','Simpan ide yang muncul untuk dikembangkan.','Kerjakan hal yang bisa kamu kendalikan dulu.','Komunikasi yang jujur membantu hubungan.','Istirahat sejenak lalu evaluasi tujuanmu.','Jaga keseimbangan antara rencana dan tindakan.','Percaya diri boleh, tetap cek fakta.','Luangkan waktu untuk kegiatan yang kamu sukai.','Rayakan satu kemajuan kecilmu.']
function hash(type,name){return createHash('sha256').update(`${type}|${name}|${new Date().toISOString().slice(0,10)}`).digest().readUInt32BE(0)}
export async function fortune(ctx,kind){
 const value=String(ctx.rawArgs||'').trim()
 if(kind==='zodiak'){
  const m=value.match(/^(\d{1,2})[-/ ](\d{1,2})(?:[-/ ]\d{4})?$/)
  if(!m) return reply(ctx,`Contoh: .${ctx.command||kind} 15-08`)
  const d=Number(m[1]),month=Number(m[2]);if(month<1||month>12||d<1||d>new Date(2024,month,0).getDate())throw new Error('Tanggal tidak valid')
  const day=month*100+d
  const sign= day<=119?'Capricorn':day<=218?'Aquarius':day<=320?'Pisces':day<=419?'Aries':day<=520?'Taurus':day<=620?'Gemini':day<=722?'Cancer':day<=822?'Leo':day<=922?'Virgo':day<=1022?'Libra':day<=1121?'Scorpio':day<=1221?'Sagitarius':'Capricorn'
  return reply(ctx,`♈ ZODIAK ${sign}\n🗓️ ${d}/${month}\nBerdasarkan kalender zodiak populer. Hanya hiburan.`)
 }
 if(kind==='shio'){
  const y=Number(value);if(!Number.isInteger(y)||y<1900||y>2100)return reply(ctx,`Contoh: .${ctx.command||kind} 2005`)
  const shio=animals[((y-2020)%12+12)%12]
  return reply(ctx,`🐉 SHIO ${shio}\n📅 Tahun ${y}\nCatatan: tanggal awal Tahun Baru Imlek berbeda setiap tahun, jadi kelahiran Januari/Februari perlu kalender lunar.`)
 }
 if(kind==='nomerhoki'){
  if(!value||!/[0-9]/.test(value))return reply(ctx,`Contoh: .${ctx.command||kind} 08123456789`)
  const digits=value.match(/\d/g)||[];if(digits.length>50)throw new Error('Terlalu banyak angka')
  let sum=digits.reduce((a,b)=>a+Number(b),0)
  while(sum>9)sum=String(sum).split('').reduce((a,b)=>a+Number(b),0)
  return reply(ctx,`🔢 ANGKA NUMEROLOGI: ${sum}\nHanya permainan penjumlahan angka, bukan prediksi keberuntungan.`)
 }
 if(['tarot','karturama'].includes(kind)){
  const [card,meaning]=tarot[randomInt(tarot.length)]
  return reply(ctx,`🃏 ${kind.toUpperCase()}\n${card}\n${meaning}\n\nTafsir simbolis untuk hiburan, bukan kepastian masa depan.`)
 }
 const target=value||String(ctx.msg?.sender?.id||ctx.msg.chat.id)
 const seed=hash(kind,target)
 const phrase=lines[seed%lines.length]
 return reply(ctx,`✨ ${kind.toUpperCase()}\n👤 ${value.slice(0,50)||'Kamu'}\n🔮 ${phrase}\n\nHanya hiburan acak; tidak memprediksi hal nyata.`)
}
