export const meta = { hidden: true, title: 'Internal', emoji: 'code' }
import { QUESTIONS } from './_meymell_quiz_data.js'
import { InputMedia } from '@mtcute/node'
const sessions = new Map()
const TTL = 90000
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const keyOf = (self, msg) => `${self?.id || 'global'}:${msg?.chat?.id}`
const pick = a => a[Math.floor(Math.random() * a.length)]
const answerOf = (type, row) => {
 if (type === 'tebakkimia') return [row.lambang]
 if (type === 'tebaklagu') return [row.judul]
 if (type === 'tebakbendera') return [row.jawaban || row.negara || row.country || row.name].filter(Boolean)
 return [row.jawaban ?? row.answer].flat().filter(Boolean)
}
function prompt(type, row) {
 const mapping = {
  siapakahaku: row.soal, susunkata: `${row.soal} (kategori: ${row.tipe || '?'})`,
  tebakbenda: row.question, tebakbuah: row.soal,
  tebakgambar: row.deskripsi || 'Perhatikan gambar ini!',
  tebakgame: 'Apa nama game pada gambar?', tebakkimia: `Apa lambang unsur kimia ${row.unsur}?`,
  tebaklirik: row.soal, tebaklogo: row.deskripsi || 'Tebak merek pada gambar!',
  tebaktebakan: row.soal, tebakwarna: 'Kamu melihat angka berapa pada gambar ini?', tebaksurah: `Surah apakah ayat ini?\n${row.soal}`, tebaklagu: `Apa judul lagu dari ${row.artis || 'audio berikut'}?`,
  tebakbendera: `Bendera negara mana ini? ${row.flag || ''}`,
  tebakanml: row.soal, family100: row.soal
 }
 return mapping[type] || 'Jawab pertanyaan berikut.'
}
function mediaUrl(type, row) { return type === 'tebaklagu' ? row.lagu : type === 'tebaksurah' ? row.audio : row.img }
function showAnswers(session) { return session.answers.join(', ') }
async function send(ctx, text) {return ctx.client.sendText(ctx.msg.chat.id, text, { replyTo: ctx.msg.id })}
export async function startQuiz(ctx, type, overrideRow=null) {
 const data=overrideRow ? [overrideRow] : (QUESTIONS[type] || [])
 if (!data.length) return send(ctx, 'Soal game belum tersedia.')
 const key=keyOf(ctx.self,ctx.msg)
 const current=sessions.get(key)
 if(current && current.expires>Date.now())return send(ctx,`Masih ada game ${current.type}. Jawab dengan .jawabtebak <jawaban> atau .nyerahtebak.`)
 const row=pick(data)
 const answers=answerOf(type,row).map(String).filter(Boolean)
 if(!answers.length)return send(ctx,'Data jawaban game ini tidak tersedia.')
 const session={type,answers,remaining:new Set(answers.map(norm)),expires:Date.now()+TTL,chat:ctx.msg.chat.id,self:ctx.self?.id}
 sessions.set(key,session)
 const title=type.toUpperCase()
 const desc=prompt(type,row)
 const text=`🧩 ${title}\n\n${desc}\n\n⏱️ 90 detik\nBalas: .jawabtebak <jawaban>\nMenyerah: .nyerahtebak`
 const url=mediaUrl(type,row)
 if(typeof url==='string' && /^https:\/\//i.test(url)) {
  try {
   if(type==='tebaklagu' || type==='tebaksurah') await ctx.client.sendMedia(ctx.msg.chat.id,InputMedia.audio(url),{caption:text,replyTo:ctx.msg.id})
   else await ctx.client.sendMedia(ctx.msg.chat.id,InputMedia.photo(url),{caption:text,replyTo:ctx.msg.id})
   return
  }catch(err) {console.warn('[quiz media]',String(err?.message || err).slice(0,150))}
 }
 return send(ctx,text+(url && /^https:\/\//i.test(url) ? `\n🖼️ ${url}`:''))
}
export async function answerQuiz(ctx,value,isGiveUp=false) {
 const key=keyOf(ctx.self,ctx.msg), s=sessions.get(key)
 if(!s)return send(ctx,'Tidak ada game yang aktif. Jalankan .tebakgambar atau game tebak lain.')
 if(Date.now()>s.expires){sessions.delete(key);return send(ctx,`⏱️ Waktu habis. Jawaban: ${showAnswers(s)}`)}
 if(isGiveUp){sessions.delete(key);return send(ctx,`🏳️ Menyerah. Jawaban: ${showAnswers(s)}`)}
 const q=norm(value)
 if(!q)return send(ctx,'Isi jawaban setelah command.')
 if(!s.remaining.has(q))return send(ctx,'❌ Belum tepat. Coba lagi!')
 s.remaining.delete(q)
 if(s.remaining.size){return send(ctx,`✅ Benar! Masih ada ${s.remaining.size} jawaban. Lanjutkan.`)}
 sessions.delete(key);return send(ctx,'🎉 Benar! Semua jawaban telah ditemukan.')
}
export async function incomingAnswer(ctx) {
 if(ctx.msg?.chat?.id==null)return
 const s=sessions.get(keyOf(ctx.self,ctx.msg))
 if(!s)return
 if(Date.now()>s.expires){sessions.delete(keyOf(ctx.self,ctx.msg));return}
 const value=norm(ctx.msg.text || '')
 if(!value || !s.remaining.has(value))return
 return answerQuiz(ctx,value)
}
export function activeSessionCount(){ return sessions.size }

export async function quizHint(ctx){
 const s=sessions.get(keyOf(ctx.self,ctx.msg))
 if(!s)return send(ctx,'Tidak ada game tebak yang aktif.')
 const ans=s.answers[0]||''
 const masked=ans.length>2 ? ans[0]+ '_'.repeat(Math.max(1,ans.length-2))+ans.at(-1) : ans[0]+'_' 
 return send(ctx,`🧩 Petunjuk ${s.type}: ${masked}`)
}
