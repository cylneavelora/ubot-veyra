import {say,guard,pick,text,stablePercent,valueRequired} from './_hosh_core.js'
import {data} from './_hosh_data.js'
export const meta={hidden:true,emoji:'premium'}
const answers=['Bisa jadi, kalau kamu berusaha.','Belum tentu—coba cari faktanya.','Sepertinya iya.','Sepertinya tidak.','Beri waktu dulu.','Tergantung keputusanmu.','Tanyakan lagi nanti.','Peluangnya terbuka.','Lebih baik bicarakan langsung.','Tidak bisa dipastikan.']
const questions={akankah:'Apakah ini akan terjadi?',apakah:'Apakah benar begitu?',bagaimana:'Bagaimana hasilnya?',berapa:'Berapa perkiraannya?',bisakah:'Apakah kamu bisa?',coba:'Ayo coba!',dimana:'Di mana tempatnya?',haruskah:'Haruskah dilakukan?',kapan:'Kapan waktunya?',mengapa:'Mengapa demikian?',siapa:'Siapa orangnya?'}
const when=['hari ini','besok','minggu depan','bulan ini','beberapa waktu lagi','belum bisa dipastikan']
const places=['di rumah','di sekolah/kampus','di tempat ramai','secara online','di tempat tak terduga','belum diketahui']
const people=['seseorang yang kamu kenal','teman dekatmu','orang baru','dirimu sendiri','belum diketahui']
const advice=['Tarik kesimpulan dari bukti, bukan tebakan.','Fokus ke langkah kecil hari ini.','Tanyakan langsung kepada orang terkait.','Jangan terburu-buru menentukan pilihan.','Istirahat sebentar dan pikirkan lagi.']
export function runFun(c,k){return guard(c,async()=>{
 const q=text(c);const key=k.toLowerCase()
 if(key==='puisi'){let lines=['Di bawah langit yang tenang,','harap tumbuh perlahan,','hari yang berat pun berlalu,','menyisakan langkah dan tujuan.'];return say(c,'📖 PUISI\n\n'+lines.join('\n'))}
 if(key==='senja')return say(c,pick(['Senja mengingatkan bahwa akhir juga bisa indah.','Cahaya perlahan pulang, esok datang kembali.','Di ujung hari, ada waktu untuk mengikhlaskan.']))
 if(key==='renungan')return say(c,pick(advice))
 if(key==='bucin')return say(c,pick(data.bucin).slice(0,500))
 if(['akankah','apakah','bagaimana','berapa','bisakah','coba','dimana','haruskah','kapan','mengapa','siapa'].includes(key)){
  if(!q)throw Error('Contoh: .'+key+' aku sukses?')
  const r=key==='kapan'?pick(when):key==='dimana'?pick(places):key==='siapa'?pick(people):key==='berapa'?String(1+Math.floor(Math.random()*100)):pick(answers)
  return say(c,'🔮 '+questions[key]+'\nPertanyaan: '+q+'\nJawaban hiburan: '+r+'\n(Bukan prediksi fakta.)')
 }
 if(key==='putus'||key==='terima'||key==='tolak'||key==='tembak'||key==='confess'){
  const to=q||'kamu'; const templates={putus:`${to}, kurasa lebih baik kita berpisah baik-baik. Terima kasih untuk waktunya.`,terima:`${to}, terima kasih sudah jujur. Aku mau mengenalmu lebih dekat.`,tolak:`${to}, terima kasih untuk perasaanmu, tapi aku belum bisa membalasnya.`,tembak:`${to}, aku suka kamu. Mau nggak kita saling mengenal lebih serius?`,confess:`${to}, sebenarnya sudah lama aku ingin bilang: aku punya perasaan padamu.`}
  return say(c,'💌 Draf pesan (tidak otomatis dikirim):\n'+templates[key])
 }
 if(key==='soulmatch'||key==='cekpacar')return say(c,'💗 Kecocokan hiburan: '+stablePercent(c,key,q)+'%. Tidak mencerminkan hubungan sebenarnya.')
 if(key==='sulap'){return say(c,'🎩 Trik matematika: pilih angka apa pun di kepala. Kalikan 2, tambah 10, bagi 2, lalu kurangi angka awalmu. Hasilnya selalu 5!')}
 if(key==='top')return say(c,'✨ Rekomendasi hari ini: '+pick(['Belajar 20 menit','Rapikan ruang kerja','Coba aktivitas kreatif','Hubungi teman lama','Jalan santai']))
 throw Error('Mode fun tidak tersedia')
})}
