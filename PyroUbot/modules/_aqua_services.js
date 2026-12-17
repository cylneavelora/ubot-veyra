export const meta={hidden:true,title:'AQUA Telegram tools engine',emoji:'premium'};
import {arg,person,say,safe} from './_aqua_core.js';
function requireArgs(c,hint){const x=arg(c);if(!x)throw Error('Contoh: .'+hint);if(x.length>1000)throw Error('Teks terlalu panjang (maks 1000).');return x}
async function getJson(url){const r=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{Accept:'application/json','User-Agent':'CelineUserbot/1.0'}});if(!r.ok)throw Error('API HTTP '+r.status);return r.json()}
const operators={'+':1,'-':1,'*':2,'/':2,'^':3};
function calculate(expression){
 const source=expression.replaceAll('×','*').replaceAll('÷','/').replace(/\bpi\b|π/gi,String(Math.PI));if(source.length>140)throw Error('Ekspresi terlalu panjang');
 const tokens=source.match(/(?:\d*\.\d+|\d+\.?\d*|[+*/^()\-])/g)||[];
 if(tokens.join('').replaceAll(' ','')!==source.replace(/\s+/g,''))throw Error('Ekspresi hanya boleh angka, + - × ÷ ^ dan ().');
 const values=[],ops=[];let previous='start';
 function apply(){const op=ops.pop();const b=values.pop(),a=values.pop();if(!Number.isFinite(a)||!Number.isFinite(b))throw Error('Angka atau operasi kurang');const v=op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:op==='/'?a/b:a**b;if(!Number.isFinite(v)||Math.abs(v)>1e20)throw Error('Hasil di luar batas');values.push(v)}
 for(let i=0;i<tokens.length;i++){
  const t=tokens[i];if(/^\d/.test(t)||t.startsWith('.')){if(previous==='num'||previous===')')throw Error('Operator hilang');values.push(Number(t));previous='num';continue}
  if(t==='('){if(previous==='num'||previous===')')throw Error('Operator hilang');ops.push(t);previous='(';continue}
  if(t===')'){while(ops.length&&ops.at(-1)!=='(')apply();if(ops.pop()!=='(')throw Error('Kurung tidak seimbang');previous=')';continue}
  if(!(t in operators))throw Error('Operator salah');
  if(t==='-'&&(previous==='start'||previous==='('||previous==='op')){values.push(0);if(previous==='op')throw Error('Gunakan (0-n) untuk negatif setelah operator')}
  else if(previous!=='num'&&previous!==')')throw Error('Format operator salah');
  while(ops.length&&ops.at(-1)!=='('&&(operators[ops.at(-1)]>operators[t]||(operators[ops.at(-1)]===operators[t]&&t!=='^')))apply();ops.push(t);previous='op';
 }
 if(previous==='op'||previous==='(')throw Error('Ekspresi belum lengkap');while(ops.length){if(ops.at(-1)==='(')throw Error('Kurung tidak seimbang');apply()};if(values.length!==1)throw Error('Ekspresi tidak valid');return values[0]
}
const reminders=globalThis[Symbol.for('celine.aqua.reminder.v1')] ||= new Map();
export async function runTool(c,name){return safe(c,async()=>{
 const text=arg(c);
 if(name==='cekumur'){
  const v=requireArgs(c,'cekumur 2007-05-24');if(!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error('Tanggal harus YYYY-MM-DD.');let d=new Date(v+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)throw Error('Tanggal tidak valid');const now=new Date();if(d>now)throw Error('Tanggal lahir tidak boleh masa depan');let age=now.getUTCFullYear()-d.getUTCFullYear();const anniv=new Date(Date.UTC(now.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()));if(now<anniv)age--;if(age>125)throw Error('Usia lebih dari 125 tahun');return say(c,'CEK UMUR',`Lahir: ${v}\nUsia: ${age} tahun`)
 }
 if(name==='cekpremium'){const s=c.self||{};let v=s.isPremium??s.premium;return say(c,'PREMIUM AKUN',`Akun: ${person(c)}\nStatus: ${v===true?'Premium':v===false?'Bukan Premium':'Tidak tersedia pada informasi akun'}\nStatus hanya milik akun userbot.`)}
 if(name==='checkme'){let s=c.self||{};return say(c,'INFO AKUN CELINE',`Nama: ${person(c)}\nID: ${s.id||'-'}\nUsername: ${s.username?'@'+s.username:'-'}\nPremium: ${s.isPremium===true?'Ya':s.isPremium===false?'Tidak':'Belum diketahui'}`)}
 if(name==='cekid'){const q=await c.client.getReplyTo(c.msg).catch(()=>null);return say(c,'CEK ID TELEGRAM',`Chat ID: ${c.msg.chat.id}\nPesan: ${c.msg.id}\nAkun userbot: ${c.self?.id||'-'}\nID pengirim reply: ${q?.sender?.id||q?.from?.id||'-'}`)}
 if(name==='metadatadesc'){const q=await c.client.getReplyTo(c.msg).catch(()=>null);if(!q)throw Error('Reply pesan Telegram terlebih dahulu.');const m=q.media;return say(c,'METADATA PESAN',`Tipe: ${m?.type||'text'}\nMIME: ${m?.mimeType||m?.mime||'-'}\nUkuran: ${m?.fileSize??m?.size??'-'} byte\nDurasi: ${m?.duration??'-'} detik\nTeks: ${String(q.text||q.rawText||'').slice(0,300)||'-'}`)}
 if(name==='kalkulator'){const x=requireArgs(c,'kalkulator (12+8)/4');return say(c,'KALKULATOR',`${x}\n= ${calculate(x)}`)}
 if(name==='jam'){const date=new Date();return say(c,'JAM JAKARTA',new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'full',timeStyle:'medium'}).format(date))}
 if(name==='npmsearch'){const x=requireArgs(c,'npmsearch express');const data=await getJson('https://registry.npmjs.org/-/v1/search?size=5&text='+encodeURIComponent(x));const results=(data.objects||[]).map((r,i)=>`${i+1}. ${r.package?.name||'-'} @${r.package?.version||'-'}\n${String(r.package?.description||'').slice(0,120)}`).join('\n\n');return say(c,'NPM SEARCH',results||'Tidak ada hasil.')}
 if(name==='applemusic'){const x=requireArgs(c,'applemusic lagu atau artis');const data=await getJson('https://itunes.apple.com/search?media=music&limit=5&term='+encodeURIComponent(x));const results=(data.results||[]).map((r,i)=>`${i+1}. ${r.artistName||'-'} — ${r.trackName||'-'}\n${r.trackViewUrl||r.collectionViewUrl||''}`).join('\n\n');return say(c,'APPLE MUSIC SEARCH',results||'Tidak ada hasil.')}
 if(name==='translate'){const x=requireArgs(c,'translate en Halo dunia');const m=x.match(/^([a-z]{2})\s+([\s\S]{1,800})$/i);if(!m)throw Error('Contoh: .translate en Selamat pagi (kode bahasa 2 huruf)');const url='https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl='+m[1].toLowerCase()+'&dt=t&q='+encodeURIComponent(m[2]);const data=await getJson(url);const translated=Array.isArray(data?.[0])?data[0].map(x=>x?.[0]||'').join(''):'';if(!translated)throw Error('Provider tidak mengembalikan terjemahan');return say(c,'TRANSLATE → '+m[1].toUpperCase(),translated)}
 if(name==='reminder'){
  const match=text.match(/^(\d+)(s|m|h)\s+([\s\S]{1,350})$/i);if(!match)throw Error('Contoh: .reminder 5m minum air | s=detik, m=menit, h=jam (maks 6 jam)');const ms=Number(match[1])*({s:1000,m:60000,h:3600000}[match[2].toLowerCase()]);if(ms<1000||ms>6*3600000)throw Error('Durasi 1 detik sampai 6 jam');const key=String(c.self?.id)+'|'+String(c.msg.chat.id);if(reminders.get(key)?.timer)clearTimeout(reminders.get(key).timer);
  const chat=c.msg.chat.id,client=c.client;const timer=setTimeout(async()=>{reminders.delete(key);await client.sendText(chat,`⏰ PENGINGAT CELINE\n${match[3]}`).catch(()=>{})},ms);timer.unref?.();reminders.set(key,{timer});return say(c,'PENGINGAT DIPASANG',`Akan dikirim dalam ${match[1]}${match[2].toLowerCase()}.\n${match[3]}\nCatatan: pengingat ini hilang jika server direstart.`)
 }
 throw Error('Fitur belum tersedia')
})}
