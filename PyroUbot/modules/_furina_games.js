export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { premiumSend } from './_furina_premium.js'
import { randomInt } from 'node:crypto'
const send=(c,s)=>premiumSend(c,s,'puzzle')
const sessions=new Map()
const key=c=>String(c.self?.id||'self')+':'+String(c.msg.chat.id)+':'+String(c.msg.sender?.id||c.msg.senderId||c.msg.from?.id||c.self?.id||'user')
const normalize=s=>String(s||'').toLocaleLowerCase('id').normalize('NFKC').trim().replace(/\s+/g,' ').replace(/[^\p{L}\p{N} ]/gu,'')
const list={
 tebakkalimat:[['Lengkapi ungkapan: hemat pangkal ...','kaya'],['Lengkapi ungkapan: rajin pangkal ...','pandai'],['Air tenang menghanyutkan adalah sebuah ...','peribahasa'],['Satu jam terdiri dari enam puluh ...','menit'],['Bendera Indonesia berwarna merah dan ...','putih']],
 tebaklirik:[['Lagu rekaan: Hujan turun membasahi ...','jalan'],['Lagu rekaan: Mentari pagi menyapa ...','hari'],['Lagu rekaan: Bintang kecil di langit ...','malam'],['Lagu rekaan: Ombak laut berkejaran di ...','pantai'],['Lagu rekaan: Sepucuk surat kutitip pada ...','angin']],
 tebaklogo:[['Logo huruf M kuning seperti lengkungan emas milik gerai makanan cepat saji?','mcdonalds'],['Logo apel tergigit milik perusahaan teknologi?','apple'],['Logo burung biru dulu digunakan platform apa?','twitter'],['Logo lingkaran merah dengan tanda putar putih digunakan aplikasi video apa?','youtube'],['Logo huruf N merah milik layanan streaming?','netflix']],
 tebakgame:[['Game sandbox blok dengan Creeper?','minecraft'],['Game MOBA dengan hero Miya dan Layla?','mobile legends'],['Game battle royale dengan map Erangel?','pubg'],['Game terkenal tentang menyusun balok jatuh?','tetris'],['Game tentang menangkap monster dengan Pokeball?','pokemon']],
 tebakkabupaten:[['Kabupaten dengan ibu kota Singaraja ada di Bali, namanya?','buleleng'],['Kabupaten dengan ibu kota Wonosobo?','wonosobo'],['Kabupaten di Jawa Barat dengan ibu kota Cibinong?','bogor'],['Kabupaten dengan ibu kota Bantul?','bantul'],['Kabupaten dengan ibu kota Sleman?','sleman']],
 tebakkimia:[['Lambang unsur emas?','au'],['Lambang unsur besi?','fe'],['Rumus kimia air?','h2o'],['Lambang unsur oksigen?','o'],['Lambang unsur karbon?','c']],
 asahotak:[['Kalau lima mesin membuat lima benda dalam lima menit, berapa menit untuk seratus mesin membuat seratus benda?','5'],['Ada 3 apel, kamu ambil 2. Berapa apel yang kamu punya?','2'],['Apa yang naik terus tetapi tidak pernah turun, terkait manusia?','umur'],['Semakin banyak diambil semakin besar, apakah itu?','lubang'],['Satu lusin berisi berapa benda?','12']],
 siapaaku:[['Aku punya jarum tetapi tidak bisa menjahit.','jam'],['Aku memiliki halaman tetapi bukan kebun.','buku'],['Aku punya kaki tetapi tidak bisa berjalan, untuk duduk.','kursi'],['Aku terang saat malam dan ada di langit.','bulan'],['Aku benda kecil untuk membuka pintu.','kunci']],
 susunkata:[['Susun: B A T U','batu'],['Susun: J A E M','meja'],['Susun: K U B U','buku'],['Susun: P I A S','sapi'],['Susun: K A M A N','makan']],
 tebakbendera:[['Merah putih horizontal, negara ASEAN?','indonesia'],['Merah lingkaran tengah pada putih?','jepang'],['Daun maple merah pada bidang putih?','kanada'],['Warna putih-biru dengan Bintang Daud?','israel'],['Tiga garis vertikal hijau putih merah?','italia']],
 tebaktebakan:[['Hewan apa yang terkenal lambat dan membawa rumah?','siput'],['Alat penunjuk arah utara?','kompas'],['Apa yang kamu gunakan untuk melihat dari jauh?','teropong'],['Benda penyimpan es agar beku?','freezer'],['Hewan berkantong dari Australia?','kanguru']],
 holotts:[['Bahasa Inggris dari kucing?','cat'],['Bahasa Inggris dari rumah?','house'],['Bahasa Inggris dari matahari?','sun'],['Bahasa Inggris dari buku?','book'],['Bahasa Inggris dari bunga?','flower']]
}
list.tebakbenderav2=list.tebakbendera
list.tebakbendera2=list.tebakbendera
export async function startQuiz(ctx,type){
 const k=key(ctx), now=Date.now();let sess=sessions.get(k)
 if(sess&&sess.deadline<now){sessions.delete(k);sess=null}
 const arg=String(ctx.rawArgs||'').trim()
 if(['stop','menyerah','giveup'].includes(arg.toLowerCase())){
  if(!sess)return send(ctx,'Tidak ada kuis yang aktif.');sessions.delete(k);return send(ctx,`🏳️ Menyerah. Jawaban: ${sess.answer}`)
 }
 if(sess){
  if(sess.type!==type)return send(ctx,`Masih ada game ${sess.type} aktif. Jawab dengan .${sess.name} <jawaban> atau .${sess.name} menyerah.`)
  if(!arg)return send(ctx,`Masukkan jawaban: .${sess.name} <jawaban>`)
  if(normalize(arg)===normalize(sess.answer)){sessions.delete(k);return send(ctx,'🎉 Betul! Kamu berhasil menjawab.')}
  return send(ctx,'❌ Belum tepat, coba lagi. Ketik “menyerah” untuk selesai.')
 }
 let q,answer
 if(type==='mathquiz'){
  const a=randomInt(2,25),b=randomInt(2,15),oper=['+','-','*'][randomInt(3)];q=`${a} ${oper} ${b} = ...?`;answer=String(oper==='+'?a+b:oper==='-'?a-b:a*b)
 }else{
  const pool=list[type];if(!pool?.length)throw new Error('Soal tidak ditemukan')
  ;[q,answer]=pool[randomInt(pool.length)]
 }
 const name=ctx.command||type
 sessions.set(k,{type,name,answer,deadline:now+120000})
 if(sessions.size>3000){for(const [k,v] of sessions){if(v.deadline<now)sessions.delete(k)}}
 return send(ctx,`🧩 ${type.toUpperCase()}\n${q}\n\n⏱️ 2 menit. Jawab: .${name} <jawaban>`)
}
const table=new Map();const card=()=>randomInt(1,12), format=n=>n>21?'BUST':String(n)
const symbols=['🍎','🍋','🍇','🍉','🔔','⭐','7️⃣']
export async function arcade(ctx,type){
 const k=key(ctx),arg=String(ctx.rawArgs||'').trim().toLowerCase()
 if(type==='roulette')return send(ctx,`🎡 ROULETTE · Tanpa uang asli\nHasil: ${randomInt(0,37)} · ${randomInt(2)?'🔴 Merah':'⚫ Hitam'}`)
 if(type==='slot1'||type==='casino'){
  const arr=[0,0,0].map(()=>symbols[randomInt(symbols.length)]),win=arr.every(x=>x===arr[0]);return send(ctx,`🎰 ${arr.join(' | ')}\n${win?'🎉 Jackpot!':'Coba lagi!'} (hanya hiburan, tanpa taruhan)`)
 }
 if(type==='hilo'){
  let s=table.get(k)
  if(!s||s.type!==type){s={type,n:randomInt(1,14),turn:0};table.set(k,s);return send(ctx,`🃏 HI-LO\nKartu: ${s.n}. Tebak .${ctx.command||'hilo'} high atau low`)}
  if(!['high','low','tinggi','rendah'].includes(arg))return send(ctx,`Tebak high atau low, misalnya .${ctx.command||'hilo'} high`)
  const next=randomInt(1,14),correct=['high','tinggi'].includes(arg)?next>s.n:next<s.n
  s.n=next;s.turn++;if(s.turn>=10)table.delete(k)
  return send(ctx,`Kartu berikutnya: ${next}. ${correct?'✅ Benar!':'❌ Salah / seri.'}\n${s.turn<10?'Tebak lagi!':'Game selesai.'}`)
 }
 if(type==='blackjack'){
  let s=table.get(k)
  if(arg==='stop'){table.delete(k);return send(ctx,'Blackjack dihentikan.')}
  if(!s||s.type!=='blackjack'||arg==='start'){
   s={type,player:[card(),card()],dealer:[card(),card()]};table.set(k,s)
   return send(ctx,`🃏 BLACKJACK\nKartumu: ${s.player.join(', ')} (total ${s.player.reduce((a,b)=>a+b,0)})\nDealer: ${s.dealer[0]}, ?\nKetik .${ctx.command||'blackjack'} hit atau stand`)
  }
  if(arg==='hit'){
   s.player.push(card());const sum=s.player.reduce((a,b)=>a+b,0)
   if(sum>21){table.delete(k);return send(ctx,`❌ Bust ${sum}. Dealer menang.`)}
   return send(ctx,`🃏 Kartumu: ${s.player.join(', ')} (total ${sum})\nKetik hit atau stand`)
  }
  if(arg==='stand'){
   while(s.dealer.reduce((a,b)=>a+b,0)<17)s.dealer.push(card())
   const a=s.player.reduce((a,b)=>a+b,0),b=s.dealer.reduce((a,b)=>a+b,0)
   table.delete(k)
   return send(ctx,`🃏 Kamu ${a} vs Dealer ${b}\n${b>21||a>b?'🎉 Menang!':a===b?'🤝 Seri.':'❌ Kalah.'}`)
  }
  return send(ctx,`Ketik .${ctx.command||'blackjack'} hit / stand / stop`)
 }
 if(type==='poker3'){
  const deck='23456789TJQKA',one=Array.from({length:5},()=>deck[randomInt(deck.length)]),two=Array.from({length:5},()=>deck[randomInt(deck.length)])
  function rank(hand){const counts=Object.values(hand.reduce((x,c)=>(x[c]=(x[c]||0)+1,x),{})).sort((a,b)=>b-a);return counts[0]===5?7:counts[0]===4?6:counts[0]===3&&counts[1]===2?5:counts[0]===3?4:counts[0]===2&&counts[1]===2?3:counts[0]===2?2:1}
  const a=rank(one),b=rank(two)
  return send(ctx,`🃏 POKER SEDERHANA\nKamu: ${one.join(' ')}\nDealer: ${two.join(' ')}\n${a>b?'🎉 Menang!':a<b?'❌ Kalah.':'🤝 Seri.'}\nSimulasi kartu tanpa taruhan.`)
 }
 throw new Error('Game tidak tersedia')
}
