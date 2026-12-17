import { data } from './_hosh_data.js'
import { guard, say, text, pick, session } from './_hosh_core.js'
export const meta={hidden:true,emoji:'premium'}
const norm=s=>String(s||'').toLocaleLowerCase('id').normalize('NFKD').replace(/[^a-z0-9]/g,'')
function convert(type,row){
 if(type==='quizbattle')return {q:row.question+'\n'+row.options.map((s,i)=>`${i+1}. ${s}`).join('\n'),a:String(row.answerIndex+1),hint:'Pilih angka 1–'+row.options.length}
 const q=row.soal||row.deskripsi||(row.img?'Tebak tokoh/gambar: '+row.img:'')
 const answer=String(row.jawaban||'')
 return {q:String(q).slice(0,550),a:answer,hint:answer.length+' karakter, awalan '+answer.slice(0,1)}
}
export function runQuiz(c,type){return guard(c,async()=>{
 const cmd=type,raw=text(c),old=session(c,cmd)
 if(raw.toLowerCase()==='stop'){session(c,cmd,null);return say(c,'Sesi '+cmd+' dibatalkan.')}
 if(raw.toLowerCase()==='hint'){if(!old)throw Error('Belum ada game. Ketik .'+cmd);return say(c,'Petunjuk: '+old.hint)}
 if(raw && old){
  if(Date.now()>old.until){session(c,cmd,null);return say(c,'Waktu habis! Jawaban: '+old.a)}
  if(norm(raw)===norm(old.a)){session(c,cmd,null);return say(c,'✅ Benar! Jawaban: '+old.a)}
  old.attempts--;if(old.attempts<=0){session(c,cmd,null);return say(c,'Kesempatan habis. Jawaban: '+old.a)}
  return say(c,'Belum tepat. Sisa '+old.attempts+' percobaan. .'+cmd+' hint untuk petunjuk.')
 }
 let pool=data[type];if(!Array.isArray(pool)||!pool.length)throw Error('Dataset kosong')
 let row=pick(pool),v=convert(type,row)
 if(!v.q||!v.a)throw Error('Soal tidak lengkap')
 session(c,cmd,{...v,attempts:4,until:Date.now()+600000})
 return say(c,'🎮 '+type.toUpperCase()+'\n'+v.q+'\n\nBalas: .'+cmd+' jawaban | .'+cmd+' hint | .'+cmd+' stop\nBatas 10 menit.')
})}
