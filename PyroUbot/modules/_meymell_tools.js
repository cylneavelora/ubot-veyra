// Meymell shared tools: gabungan helper lama + helper tambahan tanpa menghapus export lama.
import { createHash, randomBytes } from 'node:crypto'
import { InputMedia } from '@mtcute/node'
export const meta = { hidden: true, title: 'Tools internal', emoji: 'info' }

const reply=(ctx,t)=>ctx.client.sendText(ctx.msg.chat.id,t,{replyTo:ctx.msg.id})
const args=ctx=>String(ctx.rawArgs||'').trim()
const chars='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
function textRequired(ctx,example){const s=args(ctx); if(!s)throw Error(`Isi teksnya. Contoh: ${ctx.prefix||'.'}${example}`);if(s.length>2000)throw Error('Panjang teks dibatasi 2000 karakter.');return s}
export async function tool(ctx,key){
 try{
 const txt=args(ctx)
 switch(key){
 case 'reverse':return reply(ctx,[...textRequired(ctx,'reverse halo')].reverse().join(''))
 case 'lowercase':return reply(ctx,textRequired(ctx,'lowercase HALO').toLowerCase())
 case 'uppercase':return reply(ctx,textRequired(ctx,'uppercase halo').toUpperCase())
 case 'titlecase':return reply(ctx,textRequired(ctx,'titlecase halo dunia').toLowerCase().replace(/\b\p{L}/gu,c=>c.toUpperCase()))
 case 'smallcaps':return reply(ctx,textRequired(ctx,'smallcaps halo').toLowerCase().replace(/[a-z]/g,c=>({'a':'ᴀ','b':'ʙ','c':'ᴄ','d':'ᴅ','e':'ᴇ','f':'ꜰ','g':'ɢ','h':'ʜ','i':'ɪ','j':'ᴊ','k':'ᴋ','l':'ʟ','m':'ᴍ','n':'ɴ','o':'ᴏ','p':'ᴘ','q':'ǫ','r':'ʀ','s':'ꜱ','t':'ᴛ','u':'ᴜ','v':'ᴠ','w':'ᴡ','x':'x','y':'ʏ','z':'ᴢ'}[c]||c)))
 case 'base64':return reply(ctx,Buffer.from(textRequired(ctx,'base64 halo')).toString('base64'))
 case 'unbase64':{const s=textRequired(ctx,'unbase64 aGFsbyA=');if(!/^[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('Format Base64 tidak valid');return reply(ctx,Buffer.from(s,'base64').toString('utf8'))}
 case 'urlencode':return reply(ctx,encodeURIComponent(textRequired(ctx,'urlencode halo')))
 case 'urldecode':return reply(ctx,decodeURIComponent(textRequired(ctx,'urldecode halo%20dunia')))
 case 'hex':return reply(ctx,Buffer.from(textRequired(ctx,'hex halo')).toString('hex'))
 case 'unhex':{const s=textRequired(ctx,'unhex 68616c6f');if(!/^(?:[A-Fa-f0-9]{2})+$/.test(s))throw Error('Hex tidak valid');return reply(ctx,Buffer.from(s,'hex').toString('utf8'))}
 case 'binary':return reply(ctx,[...Buffer.from(textRequired(ctx,'binary halo'))].map(x=>x.toString(2).padStart(8,'0')).join(' '))
 case 'unbinary':{const s=textRequired(ctx,'unbinary 01101000 01101001');const bits=s.split(/\s+/);if(!bits.every(x=>/^[01]{8}$/.test(x)))throw Error('Biner harus kelipatan 8 bit');return reply(ctx,Buffer.from(bits.map(x=>parseInt(x,2))).toString('utf8'))}
 case 'sha256':return reply(ctx,createHash('sha256').update(textRequired(ctx,'sha256 halo')).digest('hex'))
 case 'md5':return reply(ctx,createHash('md5').update(textRequired(ctx,'md5 halo')).digest('hex'))
 case 'uuid':{const b=randomBytes(16);b[6]=(b[6]&0x0f)|0x40;b[8]=(b[8]&0x3f)|0x80;const h=b.toString('hex');return reply(ctx,`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`)}
 case 'password':{let n=txt?Number(txt):16;if(!Number.isInteger(n)||n<8||n>64)throw Error('Panjang 8–64');let v='';for(let i=0;i<n;i++)v+=chars[randomBytes(1)[0]%chars.length];return reply(ctx,'🔑 '+v)}
 case 'wordcount':return reply(ctx,`Jumlah kata: ${textRequired(ctx,'wordcount teks...').split(/\s+/).filter(Boolean).length}`)
 case 'charcount':return reply(ctx,`Jumlah karakter: ${[...textRequired(ctx,'charcount teks...')].length}`)
 case 'palindrome':{const s=textRequired(ctx,'palindrome kasur rusak').toLowerCase().replace(/[^a-z0-9]/g,'');return reply(ctx,s===[...s].reverse().join('')?'✅ Palindrom':'❌ Bukan palindrom')}
 case 'leetspeak':return reply(ctx,textRequired(ctx,'leetspeak halo').replace(/[aA]/g,'4').replace(/[eE]/g,'3').replace(/[iI]/g,'1').replace(/[oO]/g,'0').replace(/[sS]/g,'5'))
 case 'rot13':return reply(ctx,textRequired(ctx,'rot13 halo').replace(/[A-Za-z]/g,x=>String.fromCharCode((x<='Z'?65:97)+(x.charCodeAt(0)-(x<='Z'?65:97)+13)%26)))
 case 'formatjson':return reply(ctx,JSON.stringify(JSON.parse(textRequired(ctx,'formatjson {"a":1}')),null,2).slice(0,3800))
 case 'randomnumber':{const a=txt.split(/\s+/).map(Number);const [min,max]=a.length===2?a:[1,100];if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||max<min||max-min>1000000000)throw Error('Contoh: .randomnumber 1 100');const b=randomBytes(4).readUInt32BE();return reply(ctx,String(min+b%(max-min+1)))}
 default: throw Error('Fitur tidak dikenal')
 }} catch(err){return reply(ctx,'❌ '+String(err?.message||err).slice(0,280))}
}

function out(ctx,text){return ctx.client.sendText(ctx.msg.chat.id,String(text),{replyTo:ctx.msg.id})}
const argOf=ctx=>String(ctx.rawArgs||'').trim()
async function getJson(url,opts={}){const r=await fetch(url,{...opts,signal:AbortSignal.timeout(12000),headers:{'User-Agent':'CelineUserbot/1.0 (public info; contact: bot-owner)','Accept':'application/json',...opts.headers}});if(!r.ok)throw new Error('Penyedia info HTTP '+r.status);return r.json()}
export async function githubProfile(ctx){const name=argOf(ctx);if(!/^[a-z0-9-]{1,39}$/i.test(name))return out(ctx,'Contoh: .githubstalk torvalds');const j=await getJson('https://api.github.com/users/'+encodeURIComponent(name));return out(ctx,['👤 GitHub @'+j.login,'Nama: '+(j.name||'-'),'Bio: '+(j.bio||'-'),'Repositori: '+j.public_repos,'Pengikut: '+j.followers,'Mengikuti: '+j.following,'Bergabung: '+(j.created_at||'').slice(0,10),j.html_url].join('\n'))}
export async function searchPlace(ctx){const q=argOf(ctx);if(q.length<2||q.length>90)return out(ctx,'Contoh: .caritempat Monas Jakarta');const api='https://nominatim.openstreetmap.org/search?format=json&limit=3&q='+encodeURIComponent(q);const j=await getJson(api);if(!Array.isArray(j)||!j.length)return out(ctx,'Lokasi tidak ditemukan.');return out(ctx,'📍 Hasil lokasi:\n'+j.map((x,i)=>`${i+1}. ${String(x.display_name).slice(0,200)}\nhttps://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lon}#map=14/${x.lat}/${x.lon}`).join('\n\n'))}
export async function movieSearch(ctx){const q=argOf(ctx);if(q.length<2||q.length>95)return out(ctx,'Contoh: .imdb Breaking Bad (pencarian serial TV).');const j=await getJson('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(q));if(!Array.isArray(j)||!j.length)return out(ctx,'Serial tidak ditemukan.');return out(ctx,'🎬 Pencarian serial:\n'+j.slice(0,5).map((x,i)=>`${i+1}. ${x.show?.name||'-'} | ${x.show?.premiered?.slice(0,4)||'?'} | Rating: ${x.show?.rating?.average??'-'}\n${x.show?.url||''}`).join('\n\n'))}
export async function rulesTelegram(ctx){return out(ctx,'📋 PANDUAN USERBOT CELINE\n1. Jangan spam command atau API publik.\n2. Jangan gunakan fitur untuk mengganggu orang lain.\n3. Jangan membagikan sesi Telegram/token.\n4. Beberapa fitur memerlukan internet dan API eksternal.\n5. Fitur baru memakai command sendiri; cek menu jika ragu.')}
function githubRepo(raw){let s=raw.trim();if(s.startsWith('https://github.com/'))s=s.substring('https://github.com/'.length);const m=s.match(/^([a-z0-9_.-]+)\/([a-z0-9_.-]+?)(?:\.git)?\/?$/i);if(!m)throw new Error('Contoh: .gitclone nodejs/node');return {owner:m[1],repo:m[2]}}
export async function githubArchive(ctx){const {owner,repo}=githubRepo(argOf(ctx));const api='https://api.github.com/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo);const meta=await getJson(api);if(meta.private||meta.disabled)throw new Error('Hanya repo publik yang aktif');const u='https://codeload.github.com/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo)+'/zip/refs/heads/'+encodeURIComponent(meta.default_branch||'main');const r=await fetch(u,{signal:AbortSignal.timeout(20000),redirect:'error'});if(!r.ok)throw new Error('Arsip tidak tersedia: '+r.status);if(Number(r.headers.get('content-length')||0)>14e6)throw new Error('Arsip terlalu besar (maks 14 MB)');const chunks=[];let total=0;for await(const ch of r.body||[]){const b=Buffer.from(ch);total+=b.length;if(total>14e6)throw new Error('Arsip terlalu besar');chunks.push(b)}const data=Buffer.concat(chunks);if(data.subarray(0,2).toString()!=='PK')throw new Error('Bukan ZIP valid');return ctx.client.sendMedia(ctx.msg.chat.id,InputMedia.document(data,{fileName:(owner+'-'+repo+'.zip').slice(0,90),fileMime:'application/zip'}),{replyTo:ctx.msg.id})}
export async function qrImage(ctx){const t=argOf(ctx);if(!t||t.length>500)return out(ctx,'Contoh: .toqr halo (maks 500 karakter)');const r=await fetch('https://quickchart.io/qr?size=300&margin=2&text='+encodeURIComponent(t),{signal:AbortSignal.timeout(14000)});if(!r.ok)throw new Error('Penyedia QR HTTP '+r.status);const b=Buffer.from(await r.arrayBuffer());if(b.length>2000000||b.length<50||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw new Error('Hasil QR bukan PNG valid');return ctx.client.sendMedia(ctx.msg.chat.id,InputMedia.photo(b,{fileName:'kodeqr.png'}),{replyTo:ctx.msg.id})}
