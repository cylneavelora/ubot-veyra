export const meta={hidden:true}
import {createHash,randomInt} from 'node:crypto'
import {premiumSend} from './_furina_premium.js'
const args=c=>String(c.rawArgs??c.args?.join(' ')??'').trim().slice(0,300)
const score=s=>createHash('sha256').update(s).digest().readUInt16BE(0)%101
const themes=['Penyabar dan reflektif','Berani mencoba hal baru','Peka terhadap teman','Penuh ide kreatif','Punya tekad kuat','Senang membantu','Suka merencanakan','Cepat belajar']
const rng=n=>randomInt(n)
const norm=s=>s.normalize('NFKC').toLocaleLowerCase('id').replace(/\s+/g,' ').trim()
const words=['Hujan','Bunga','Laut','Gunung','Sekolah','Ular','Mobil','Pohon','Rumah','Langit']
const img={hujan:'Rasa ingin beristirahat dan mencari ketenangan.',ular:'Ada persoalan yang sedang kamu pikirkan.',air:'Keinginan untuk memulai perubahan.',terbang:'Keinginan memiliki kebebasan lebih.',jatuh:'Kecemasan menghadapi sesuatu yang baru.',uang:'Harapan terhadap hasil kerja keras.',gigi:'Kekhawatiran tentang perubahan.',laut:'Rasa penasaran terhadap sesuatu yang luas.',rumah:'Kebutuhan akan rasa aman.'}
function birthFacts(s){
 if(!/^\d{4}-\d\d-\d\d$/.test(s))return 'Format tanggal: YYYY-MM-DD, contoh .livefunfact 2002-01-11'
 const [year,month,day]=s.split('-').map(Number),when=new Date(Date.UTC(year,month-1,day))
 if(when.getUTCFullYear()!==year||when.getUTCMonth()+1!==month||when.getUTCDate()!==day)return 'Tanggal tidak valid.'
 const today=new Date(),now=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()))
 if(when>now)return 'Tanggal lahir tidak boleh di masa depan.'
 let age=now.getUTCFullYear()-year
 if(now.getUTCMonth()+1<month||(now.getUTCMonth()+1===month&&now.getUTCDate()<day))age--
 let next=new Date(Date.UTC(now.getUTCFullYear(),month-1,day))
 if(next<=now)next=new Date(Date.UTC(now.getUTCFullYear()+1,month-1,day))
 const diff=Math.round((next-now)/86400000)
 const weekday=new Intl.DateTimeFormat('id-ID',{weekday:'long',timeZone:'UTC'}).format(when)
 const lived=Math.floor((now-when)/86400000)
 return `🎂 FAKTA TANGGAL LAHIR\nTanggal ${s} · ${weekday}\nUmur sekarang: ${age} tahun\nSudah melewati ${lived.toLocaleString('id-ID')} hari\nUlang tahun berikutnya dalam ${diff} hari.\nTanggal dihitung berdasarkan UTC.`
}
export async function funPlus(ctx,action){
 const text=args(ctx),query=norm(text)
 let out=''
 switch(action){
  case 'livefunfact':out=birthFacts(text);break
  case 'funfacthidup':out=birthFacts(text);break
  case 'cocoknama':case 'cocokpasangan':case 'ramaljodoh':case 'ramaljodohbali':case 'suamiistri':{
   const [a,b]=text.split(/[|,]/).map(x=>x.trim()).filter(Boolean)
   if(!a||!b){out=`💞 Contoh: .${action} Nama A | Nama B`;break}
   const chance=score([norm(a),norm(b)].sort().join(':'))
   out=`💕 ${action.toUpperCase()} (HIBURAN)\n${a} × ${b}\nKecocokan imajiner: ${chance}/100\n${chance>=70?'Coba saling mendukung!':chance>=40?'Komunikasi itu penting.':'Setiap orang bisa saling mengenal.'}\nBukan ramalan sungguhan.`;break
  }
  case 'nomorhoki':{if(!text){out='Masukkan nama atau tanggal, misalnya .nomorhoki Biann';break}const n=score(norm(text));out=`🍀 Nomor hiburan ${text}: ${n}\nHanya permainan angka acak deterministik.`;break}
  case 'sifat':case 'karakter':{
   if(!text){out=`Contoh: .${action} Biann`;break}
   const a=themes[score(norm(text)+action)%themes.length],b=themes[score(action+norm(text))%themes.length]
   out=`🌼 SIFAT (HIBURAN)\n${text}\n${a}; ${b}.\nBukan penilaian kepribadian yang valid.`;break
  }
  case 'tafsirmimpi':{
   if(!text){out='Contoh: .tafsirmimpi mimpi terbang';break}
   const w=Object.keys(img).find(x=>query.includes(x))
   out=`🌙 MIMPI: ${text}\n${w?img[w]:'Mimpi bisa dipengaruhi ingatan dan kegiatan sehari-hari.'}\nInterpretasi ini hanya hiburan, bukan prediksi.`;break
  }
  default:out='Fitur belum tersedia.'
 }
 return premiumSend(ctx,out,'sparkle')
}
