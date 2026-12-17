export const meta = { hidden: true, title: 'Internal', emoji: 'code' }
import { randomInt } from 'node:crypto'
const games=new Map()
const pick=list=>list[randomInt(list.length)]
const k=ctx=>`${ctx.self?.id || 0}:${ctx.msg.chat.id}`
const reply=(ctx,txt)=>ctx.client.sendText(ctx.msg.chat.id,txt,{replyTo:ctx.msg.id})
const words=[['Jenis transportasi yang berlayar','kapal'],['Hewan berbelalai','gajah'],['Benda untuk menulis','pensil'],['Alat pembuka pintu','kunci'],['Buah berwarna kuning','pisang'],['Benda untuk berteduh','payung'],['Alat menentukan arah','kompas'],['Perangkat untuk telepon','ponsel'],['Planet tempat kita tinggal','bumi'],['Penyimpan buku','rak']]
const riddles=[['Punya gigi, tetapi tak bisa menggigit','sisir'],['Makin dipotong makin panjang, apakah itu?','jalan'],['Punya leher tanpa kepala','botol'],['Punya wajah dan dua tangan, tapi tak hidup','jam']]
const ml=[['Hero tank bertubuh panda','akai'],['Hero marksman ahli senapan','lesley'],['Hero mage menggunakan payung','kagura'],['Hero assassin dengan empat pedang','gusion']]
const clueLists={tebakkata:words,tekateki:riddles,tebakheroml:ml,caklontong:[['Benda yang kalau dibeli tak dipakai sendiri','peti mati'],['Buah apa yang selalu segar?','buah pikiran'],['Sayur apa yang bisa bernyanyi?','kolplay']]}
function norm(s){return String(s||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')}
export async function arcade(ctx,type){
 const id=k(ctx), now=Date.now(), args=String(ctx.rawArgs||'').trim(), old=games.get(id)
 if(old && old.deadline<=now)games.delete(id)
 const curr=games.get(id)
 if(['tebakkata','tekateki','tebakheroml','caklontong'].includes(type)){
  if(curr)return reply(ctx,'Masih ada game. Jawab dengan .jawabarkade <jawaban> atau .stoparkade.')
  const [q,a]=pick(clueLists[type]);games.set(id,{type,answer:a,deadline:now+90000})
  return reply(ctx,`🧩 ${type.toUpperCase()}\n${q}\n\n⏱️ 90 detik. Balas .jawabarkade <jawaban>`)
 }
 if(type==='jawabarkade'){
  if(!curr)return reply(ctx,'Tidak ada game arkade yang aktif.')
  if(!args)return reply(ctx,'Isi jawaban, contoh: .jawabarkade kapal')
  if(norm(curr.answer)===norm(args)){games.delete(id);return reply(ctx,'🎉 Jawaban benar!')}
  return reply(ctx,'❌ Jawaban belum tepat.')
 }
 if(type==='stoparkade'){
  if(!curr)return reply(ctx,'Tidak ada game arkade aktif.')
  games.delete(id);return reply(ctx,`🏳️ Permainan dihentikan. Jawaban: ${curr.answer||'-'}`)
 }
 if(type==='hangman'){
  if(args==='end'||args==='stop'){games.delete(id);return reply(ctx,'Hangman dihentikan.')}
  const letters=words.map(x=>x[1]).filter(x=>/^[a-z]+$/.test(x))
  if(!args||args==='start'){
   const word=pick(letters);games.set(id,{type,answer:word,guessed:[],miss:0,deadline:now+180000});return reply(ctx,'🎮 HANGMAN\n'+[...word].map(x=>'_').join(' ')+'\nKetik .hangman <huruf> (maks 6 kesalahan)')
  }
  if(!curr||curr.type!==type)return reply(ctx,'Mulai dulu: .hangman start')
  if(!/^[a-z]$/i.test(args))return reply(ctx,'Masukkan satu huruf A-Z.')
  const ch=args.toLowerCase();if(curr.guessed.includes(ch))return reply(ctx,'Huruf sudah dicoba.')
  curr.guessed.push(ch);if(!curr.answer.includes(ch))curr.miss++
  const masked=[...curr.answer].map(x=>curr.guessed.includes(x)?x:'_').join(' ')
  if(!masked.includes('_')){games.delete(id);return reply(ctx,`🏆 Menang! ${curr.answer}`)}
  if(curr.miss>=6){games.delete(id);return reply(ctx,`💀 Game over. Kata: ${curr.answer}`)}
  return reply(ctx,`🎮 ${masked}\nSalah: ${curr.miss}/6\nDitebak: ${curr.guessed.join(', ')}`)
 }
 if(type==='bom'){
  if(!args||args==='start'){
   const mine=randomInt(1,10);games.set(id,{type,mine,opened:[],deadline:now+120000});return reply(ctx,'💣 BOM 1–9. Satu petak berisi bom. Ketik .bom <angka 1-9> untuk membuka petak. .bom stop untuk berhenti.')
  }
  if(args==='stop'){games.delete(id);return reply(ctx,'Permainan bom dihentikan.')}
  if(!curr||curr.type!==type)return reply(ctx,'Mulai dengan .bom start')
  const n=Number(args);if(!Number.isInteger(n)||n<1||n>9)return reply(ctx,'Pilih angka 1–9.')
  if(curr.opened.includes(n))return reply(ctx,'Petak sudah dibuka.')
  if(n===curr.mine){games.delete(id);return reply(ctx,`💥 BOOM! Bom ada di petak ${n}.`)}
  curr.opened.push(n);if(curr.opened.length===8){games.delete(id);return reply(ctx,'🏆 Menang! Semua petak aman berhasil dibuka.')}
  return reply(ctx,`✅ Aman: ${n}\nPetak dibuka: ${curr.opened.sort((a,b)=>a-b).join(', ')}\nSisa: ${8-curr.opened.length}`)
 }
 return reply(ctx,'Mode permainan tidak dikenal.')
}
