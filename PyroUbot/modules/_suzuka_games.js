// SUZUKA games adapted to Telegram text interactions (not original graphical WA games).
export const meta={hidden:true,title:'SUZUKA game helper',emoji:'premium'}
import { randomInt } from 'node:crypto'
const registry=globalThis[Symbol.for('celine.suzuka.games.v1')] ||= new Map()
const say=(c,t)=>c.client.sendText(c.msg.chat.id,String(t).slice(0,3700),{replyTo:c.msg.id})
const key=c=>`${c.self?.id||0}/${c.msg.chat.id}`
const arg=c=>String(c.rawArgs||'').trim().toLowerCase()
const pick=a=>a[randomInt(a.length)]
const normalize=t=>String(t).toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s]/g,'').replace(/\s+/g,' ').trim()
const QUIZZES={
 kataacak:[['tikus','tikus'],['makan','makan'],['sabar','sabar'],['seluas','seluas'],['ikan','ikan'],['burung','burung']],
 tebakhewan:[['Hewan dengan belalai panjang dan telinga besar?','gajah'],['Hewan tercepat di darat?','cheetah'],['Hewan berkantong dari Australia?','kanguru'],['Hewan yang membangun bendungan di sungai?','berang berang'],['Unggas yang tidak bisa terbang dan hidup di Antarktika?','penguin']],
 tebakepep:[['Nama peta klasik Free Fire dengan lokasi Peak?','bermuda'],['Perangkat yang membuat dinding sementara di Free Fire?','gloo wall'],['Istilah zona aman yang mengecil dalam battle royale?','safe zone'],['Mode dua tim yang bertanding beberapa ronde di Free Fire?','clash squad']]
}
const shuffled=s=>{let a=[...s];if(a.length<2)return s;for(let i=a.length-1;i>0;i--){let j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}const result=a.join('');return result===s&&s.length>1?s.slice(1)+s[0]:result}
function session(c){const k=key(c);const s=registry.get(k);if(s&&Date.now()-s.time>600000){registry.delete(k);return null}return s}
export async function runGame(c,name){let k=key(c),a=arg(c);try{
 if(name==='hint'||name==='nyerah'){
  const s=session(c);if(!s||s.kind!=='quiz')return say(c,'Belum ada kuis. Mulai .tebakhewan / .kataacak / .tebakepep.');
  if(name==='hint')return say(c,`💡 Petunjuk: ${s.answer[0].toUpperCase()}${' _'.repeat(Math.min(s.answer.length-1,25))} (${s.answer.length} huruf)`)
  registry.delete(k);return say(c,'🏳️ Menyerah. Jawabannya: '+s.answer)
 }
 if(QUIZZES[name]){
  const s=session(c)
  if(a && s?.kind==='quiz' && s.name===name){if(normalize(a)===normalize(s.answer)){registry.delete(k);return say(c,'✅ Benar! Jawabannya '+s.answer+'. Sesi selesai.')}return say(c,'❌ Belum benar. Coba .'+name+' [jawaban], .hint, atau .nyerah.')} 
  if(a)return say(c,'Tidak ada sesi '+name+'. Jalankan .'+name+' dahulu.')
  let q=pick(QUIZZES[name]);const answer=q[1]==='cheetah'?'cheetah':q[1]
  let question=name==='kataacak'?`Susun huruf menjadi kata: ${shuffled(''+q[1]).toUpperCase()}`:q[0]
  registry.set(k,{kind:'quiz',name,answer,question,time:Date.now()})
  return say(c,'🎮 '+name.toUpperCase()+'\n'+question+'\n\nJawab: .'+name+' [jawaban] | .hint | .nyerah')
 }
 if(name==='mario'||name==='sonic'||name==='dino'){
  const act=a||'start';let s=session(c)
  if(['stop','selesai','batal'].includes(act)){registry.delete(k);return say(c,'🎮 Game '+name+' dibatalkan.')}
  if(!s||s.kind!==name){registry.set(k,{kind:name,time:Date.now(),pos:0,score:0,hp:3,rings:0,obstacle:randomInt(2)?'jump':'run'});return say(c,`🎮 ${name.toUpperCase()} — game teks Telegram\nNyawa: 3. Langkah pertama: .${name} jump atau .${name} run\nAksi pertama tersedia: ${registry.get(k).obstacle==='jump'?'Lompat!':'Lari!'}`)}
  if(!['jump','run'].includes(act))return say(c,`Aksi: .${name} jump / .${name} run / .${name} stop`)
  if(act!==s.obstacle)s.hp--;else s.score+=name==='sonic'?15:10
  s.pos++;s.time=Date.now();s.obstacle=randomInt(2)?'jump':'run';
  if(s.hp<=0){registry.delete(k);return say(c,`💀 Game over ${name}! Skor: ${s.score}, langkah: ${s.pos}`)}
  if(s.pos>=8){registry.delete(k);return say(c,`🏁 Tamat! ${name} menang. Skor: ${s.score}, nyawa: ${s.hp}.`)}
  return say(c,`${act==='jump'?'🦘':'🏃'} Langkah ${s.pos}/8\nNyawa: ${s.hp} | Skor: ${s.score}\nAksi berikutnya: ${s.obstacle==='jump'?'Lompat':'Lari'}\n.${name} ${s.obstacle}`)
 }
 if(name==='ludo'){
  let s=session(c);if(!s||s.kind!=='ludo'){registry.set(k,{kind:'ludo',time:Date.now(),you:0,bot:0});return say(c,'🎲 LUDO MINI — lawan komputer\nGiliran bergantian sampai kotak 30. Ketik .ludo roll untuk mulai.')}if(!['roll','lempar'].includes(a))return say(c,'Ketik .ludo roll untuk melempar dadu.');let y=randomInt(1,7),b=randomInt(1,7);s.you=Math.min(30,s.you+y);s.bot=Math.min(30,s.bot+b);s.time=Date.now();let win=s.you>=30||s.bot>=30;if(win)registry.delete(k);return say(c,`🎲 Kamu: ${y} • Bot: ${b}\nPosisi kamu: ${s.you}/30\nPosisi bot: ${s.bot}/30`+(win?'\n🏁 '+(s.you>=30&&s.you>=s.bot?'Kamu menang!':'Bot menang!'):'\nLanjut .ludo roll'))}
 throw Error('Game belum ada')
}catch(e){return say(c,'❌ '+String(e?.message||e).slice(0,250))}}
