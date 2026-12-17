// Source-adapted games for MTcute; no Baileys game object required.
export const meta={hidden:true,title:'AQUA quiz/game engine',emoji:'premium'};
import {pick,arg,normalize,chatKey,say,sayUsage,safe} from './_aqua_core.js';
import {randomInt} from 'node:crypto';
const sessions=globalThis[Symbol.for('celine.aqua.quiz.v1')] ||= new Map();
const banks={
 cerdascermat:[
 ['Planet terbesar dalam Tata Surya?','jupiter'],['Berapa jumlah sisi segi enam?','6'],['Ibu kota provinsi Jawa Barat?','bandung'],['Air membeku pada suhu berapa derajat Celsius?','0'],['Bilangan prima terkecil?','2'],['Rumus kimia air?','h2o'],['Organ yang memompa darah pada manusia?','jantung'],['Pulau tempat Gunung Rinjani berada?','lombok']],
 tebakprofesi:[
 ['Aku memeriksa pasien dan meresepkan obat.','dokter'],['Aku merancang bangunan dan denah.','arsitek'],['Aku menyiapkan kopi di kedai.','barista'],['Aku menerbangkan pesawat.','pilot'],['Aku mengajar murid di sekolah.','guru'],['Aku memotret acara atau pemandangan.','fotografer'],['Aku memperbaiki kendaraan bermotor.','montir'],['Aku mengembangkan perangkat lunak.','programmer'],['Aku meracik obat sesuai resep.','apoteker'],['Aku membantu memadamkan kebakaran.','pemadam kebakaran'],['Aku meneliti bintang dan galaksi.','astronom'],['Aku mewakili orang dalam perkara hukum.','pengacara']],
 tebakff:[
 ['Perisai portabel yang bisa diletakkan dalam permainan Free Fire?','gloo wall'],['Nama peta klasik Free Fire yang memuat Peak?','bermuda'],['Mode pertempuran dua tim dalam beberapa ronde?','clash squad'],['Item untuk memulihkan HP karakter?','medkit'],['Zona aman yang semakin mengecil disebut?','safe zone'],['Mode di mana pemain terakhir bertahan menang?','battle royale']],
 tebakpemainbola:[
 ['Bintang Argentina yang menjuarai Piala Dunia 2022, dikenal bernomor 10.','lionel messi'],['Pemain Portugal peraih beberapa Ballon d’Or yang dikenal selebrasi Siuuu.','cristiano ronaldo'],['Penyerang Brasil yang pernah bermain untuk Barcelona dan PSG.','neymar'],['Penyerang Norwegia yang dikenal bermain untuk Manchester City.','erling haaland'],['Legenda penjaga gawang Italia, pernah lama membela Juventus.','gianluigi buffon'],['Legenda Barcelona asal Spanyol, berposisi gelandang, bernama depan Xavi.','xavi hernandez']],
 tebakkartun:[
 ['Anak kecil berkacamata dengan kantong ajaib dan kucing robot biru.','doraemon'],['Bocah berkacamata yang menyelidiki misteri setelah tubuhnya mengecil.','detective conan'],['Bajak laut bertopi jerami yang ingin menjadi Raja Bajak Laut.','one piece'],['Ninja berambut pirang dari Konoha.','naruto'],['Kartun spons kuning yang tinggal di rumah nanas.','spongebob'],['Keluarga kuning dari Springfield.','the simpsons']],
 akuntansi:[
 ['Persamaan dasar akuntansi: aset = liabilitas + ...?','ekuitas'],['Dokumen pencatatan transaksi harian dalam akuntansi?','jurnal'],['Sisi kiri akun dalam pembukuan disebut?','debit'],['Sisi kanan akun dalam pembukuan disebut?','kredit'],['Pendapatan dikurangi beban menghasilkan?','laba'],['Aset yang mudah dicairkan dalam waktu singkat disebut aset ...?','lancar'],['Laporan yang merangkum aset, kewajiban, dan ekuitas?','neraca'],['Pengalokasian biaya aset tetap sepanjang umur manfaat?','depresiasi']],
 listrik:[
 ['Satuan hambatan listrik dalam SI?','ohm'],['Satuan arus listrik dalam SI?','ampere'],['Satuan tegangan listrik?','volt'],['Hukum yang menyatakan V = I × R?','ohm'],['Alat untuk mengukur tegangan?','voltmeter'],['Simbol satuan daya listrik?','watt'],['Sambungan yang membagi arus menjadi beberapa cabang?','paralel'],['Sambungan yang arusnya sama di setiap komponen?','seri']],
 multimedia:[
 ['Format gambar umum dengan transparansi lossless?','png'],['Format vektor yang sering dipakai untuk ikon web?','svg'],['Satuan jumlah bingkai video per detik?','fps'],['Singkatan dari red green blue dalam citra digital?','rgb'],['Ukuran jumlah titik gambar secara horizontal × vertikal disebut?','resolusi'],['Perubahan tingkat terang-gelap suatu gambar disebut penyesuaian ...?','brightness'],['Perangkat lunak populer untuk menyunting audio multitrack?','audacity'],['Teknik menghilangkan bagian pinggir gambar?','crop']],
 tebakkarturemi:[
  ['Sebutkan kartu yang memiliki nilai tertinggi dalam banyak permainan kartu remi (AS atau Ace).','as'],['Berapa jumlah jenis simbol pada satu set kartu remi standar?','4'],['Apa nama simbol hati dalam kartu remi bahasa Inggris?','hearts'],['Apa nama simbol sekop dalam kartu remi bahasa Inggris?','spades'],['Berapa kartu dalam satu set remi tanpa joker?','52']]
};
const TTL=120000;
export async function playQuiz(c,name){return safe(c,async()=>{
 if(name==='tebakkarturemi')return playCard(c);
 const k=chatKey(c)+'/'+name,t=arg(c),last=sessions.get(k);
 if(last&&Date.now()-last.time>TTL)sessions.delete(k);
 const active=sessions.get(k);
 if(active&&t){if(['nyerah','giveup','stop'].includes(normalize(t))){sessions.delete(k);return say(c,`${name.toUpperCase()} • MENYERAH`,`Jawaban: ${active.answer}`)}
 if(normalize(t)==='hint'){return say(c,name.toUpperCase(),`Hint: ${active.answer.slice(0,1).toUpperCase()}${' _'.repeat(Math.min(18,active.answer.length-1))}\nSisa waktu: ${Math.ceil((active.time+TTL-Date.now())/1000)} detik`)}
 if(normalize(t)===normalize(active.answer)){sessions.delete(k);return say(c,'✅ BENAR',`Jawaban: ${active.answer}\nSesi selesai. Ketik .${name} untuk soal baru.`)}
 return say(c,'❌ BELUM TEPAT',`Coba lagi: .${name} jawaban\nHint: .${name} hint\nMenyerah: .${name} nyerah`)}
 if(t&&!active)return say(c,'SESI BELUM ADA',`Jalankan .${name} tanpa argumen untuk mulai.`);
 if(active)return say(c,'SOAL BELUM SELESAI',`${active.question}\nJawab: .${name} [jawaban]`);
 let row=pick(banks[name]);sessions.set(k,{question:row[0],answer:row[1],time:Date.now()});
 return say(c,'🎯 '+name.toUpperCase(),`${row[0]}\n\nWaktu 120 detik • .${name} jawaban\nHint: .${name} hint • .${name} nyerah`)
})}
const raceGames={balapkarung:['Lomba karung','🪢'],balaplari:['Lomba lari','🏃'],renang:['Lomba renang','🏊'],tariktambang:['Tarik tambang','💪'],aduayam:['Duel ayam virtual','🐓'],'8ballpool':['8 Ball Pool mini','🎱']};
export async function playRace(c,name){return safe(c,async()=>{
 const raw=arg(c);
 if(!raw){
  const prefix=String(c.prefix||'.');
  const title=raceGames[name]?.[0]||name;
  return sayUsage(c,{
    command:name,
    title,
    description:`Game simulasi ${title} — masukkan 2–8 nama peserta dipisah koma. Tanpa taruhan, hasil acak.`,
    usage:`${prefix}${name} Andi, Budi, Caca`,
    example:`${prefix}${name} Rina, Budi, Siti, Andi`,
    tip:'Minimal 2 nama, maksimal 8. Pisahkan dengan koma atau |.'
  });
 }
 const participants=raw.split(/[,|]/).map(v=>v.trim()).filter(Boolean);if(participants.length<2||participants.length>8)throw Error('Gunakan 2–8 nama dipisah koma atau |.');if(participants.some(v=>v.length>28))throw Error('Maksimal 28 karakter setiap nama.');
 const scores=participants.map(name=>({name,score:randomInt(65,101)})).sort((a,b)=>b.score-a.score);
 const out=scores.map((v,i)=>`${i+1}. ${v.name}: ${v.score} poin`).join('\n');
 return say(c,`${raceGames[name][1]} ${raceGames[name][0].toUpperCase()}`,`${out}\n\n🏆 Pemenang: ${scores[0].name}\nHasil simulasi acak untuk hiburan.`)
})}
const funMap={
 sifatusaha:['Sifat Usaha','Pilihan tema usaha virtual untuk hiburan, bukan saran bisnis.'],
 haribaik:['Hari Baik','Hari pilihan acak untuk permainan, bukan penanggalan adat.'],
 arahrezeki:['Arah Rezeki','Pilihan arah acak untuk hiburan, bukan nasihat keuangan.'],
 peruntungan:['Peruntungan','Keberuntungan virtual tanpa nilai prediktif.'],
 tebakjodoh:['Cocok Jodoh','Nama pasangan dapat dimasukkan memakai koma.'],
 tebakstatus:['Status Hubungan','Hanya permainan, bukan informasi sungguhan.'],
 tebaknikah:['Kapan Nikah','Hanya prediksi permainan dan bukan ramalan nyata.'],
 tebakumur:['Tebak Umur','Angka acak untuk hiburan, bukan usia asli.'],
 cekgacha:['Cek Hoki Gacha','Hasil hiburan, bukan peluang gacha sebenarnya.'],
 cekjelek:['Cek Keunikan','Jangan menilai orang dari penampilan.'],
 cekkaya:['Cek Kaya','Kekayaan virtual, bukan kekayaan sebenarnya.'],
 cekmiskin:['Cek Hemat','Skor hiburan, bukan kondisi keuangan sebenarnya.'],
 cekwibu:['Cek Wibu','Skor penggemar anime untuk hiburan.'],
 badut:['Cek Badut Cinta','Skor komedi untuk hiburan.']
};
export async function playFun(c,name){return safe(c,async()=>{
 const raw=arg(c)||c.self?.firstName||'Kamu';const score=randomInt(0,101);
 return say(c,'🔮 '+funMap[name][0].toUpperCase(),`${raw.slice(0,100)}\nSkor: ${score}%\n${funMap[name][1]}`)
})}

async function playCard(c){
 const name='tebakkarturemi',k=chatKey(c)+'/'+name,text=arg(c),s=sessions.get(k),now=Date.now();
 if(s&&now-s.time>120000)sessions.delete(k);
 const active=sessions.get(k);
 if(active&&text){const norm=v=>String(v).replace(/[️\s]+/gu,'').toUpperCase().replace(/^A$/,'AS');
  if(['nyerah','stop'].includes(normalize(text))){sessions.delete(k);return say(c,'KARTU TERBUKA',active.card)}
  if(norm(text)===norm(active.card)){sessions.delete(k);return say(c,'BENAR','Kartunya '+active.card)}
  return say(c,'BELUM TEPAT','Tebakan salah. Clue: warna '+active.color+'. Jawab .tebakkarturemi ♠ AS / ♥ 10, atau .tebakkarturemi nyerah');
 }
 if(active)return say(c,'TEBAK KARTU','Masih ada kartu disembunyikan. Warna: '+active.color+'\nJawab: .tebakkarturemi ♠ AS');
 const suits=['♠','♥','♦','♣'],ranks=['AS','2','3','4','5','6','7','8','9','10','J','Q','K'];let suit=pick(suits),rank=pick(ranks),color=['♥','♦'].includes(suit)?'merah':'hitam';sessions.set(k,{time:now,card:suit+' '+rank,color});return say(c,'TEBAK KARTU REMI','Satu kartu remi disembunyikan dari 52 kartu.\nPetunjuk warna: '+color+'\nJawab contoh: .tebakkarturemi ♠ AS\nAtau: .tebakkarturemi nyerah');
}
// Optional multiplayer: incoming chat answers can solve any active AQUA quiz.
// Called once by the Meymell plugin loader; limited to sessions started in that chat.
export default function register({registry}){
 registry.onIncoming(async ({client,msg,self})=>{
  try{
   const text=normalize(msg?.text||msg?.rawText||'');if(!text||text.length>90)return;
   const prefix=`${self?.id||'unknown'}/${String(msg?.chat?.id||'unknown')}/`;
   for(const [key,s] of sessions){
    if(!key.startsWith(prefix)||!s?.answer)continue;
    if(Date.now()-s.time>TTL){sessions.delete(key);continue}
    if(text!==normalize(s.answer))continue;
    sessions.delete(key);
    const who=msg?.sender?.username?'@'+msg.sender.username:msg?.sender?.firstName||'Peserta';
    await client.sendText(msg.chat.id,`✅ ${who} menjawab BENAR!\nJawaban: ${s.answer}`,{replyTo:msg.id});
    return;
   }
  }catch(e){console.warn('[AQUA INCOMING QUIZ]',e?.message||e)}
 },{name:'aqua-quiz-answers',hidden:true})
}
