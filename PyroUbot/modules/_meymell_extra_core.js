// Meymell extra utilities: Telegram MTcute native, offline-first.
// Internal helper, hidden from menus. No AI/API tokens/external requests.
import { createHash, randomInt } from 'node:crypto'
import { isIP } from 'node:net'
export const meta = { hidden: true, title: 'Celine Extra Internal', emoji: 'code' }
const MAX = 3500
const esc = v => String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const need = (s, ex='teks') => { if(!s.trim()) throw Error(`Masukkan ${ex}, atau reply pesan.`); return s }
const lines = s => need(s).split(/\r?\n/)
const words = s => need(s).match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)||[]
const data = s => { let j=JSON.parse(need(s,'JSON')); return j }
const assert = (yes,msg) => { if(!yes) throw Error(msg) }
const tokens = s=>need(s).trim().split(/\s+/)
const number = (x) => { const n=Number(x);assert(Number.isFinite(n),'Masukkan angka valid.');return n }
const int = (x) => {const n=number(x);assert(Number.isSafeInteger(n),'Butuh bilangan bulat aman.');return n}
const nums = (s,n=2)=>{let a=tokens(s).map(number);assert(a.length===n,`Gunakan ${n} angka, dipisahkan spasi.`);return a}
const keySort=(o)=>Array.isArray(o)?o.map(keySort):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,keySort(v)])):o
const cleanLine=a=>a.replace(/\s+$/,'')
const quoteReg=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const camel=s=>need(s).trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((v,i)=>i===0?v.toLowerCase():v.charAt(0).toUpperCase()+v.slice(1).toLowerCase()).join('')
const slug=s=>need(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const rand=a=>a[randomInt(a.length)]
const dec=date=>{const d=new Date(date);assert(Number.isFinite(d.getTime()),'Tanggal tidak valid. Format: YYYY-MM-DD');return d}
const darg=s=>{assert(/^\d{4}-\d\d-\d\d$/.test(s),'Format tanggal: YYYY-MM-DD');const d=dec(s+'T00:00:00Z');assert(d.toISOString().slice(0,10)===s,'Tanggal tidak valid.');return d}
const parseCSV=s=>{const out=[],row=[];let cell='',quotes=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(quotes&&s[i+1]==='"'){cell+='"';i++}else quotes=!quotes}else if(!quotes&&c===','){row.push(cell);cell=''}else if(!quotes&&(c==='\n'||c==='\r')){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);out.push([...row]);row.length=0;cell=''}else cell+=c}assert(!quotes,'CSV memiliki tanda kutip tidak berpasangan');row.push(cell);if(row.length>1||row[0]||out.length)out.push(row);assert(out.length<=100,'CSV maksimal 100 baris');return out}
const csvCell=x=>{let s=String(x??'');return /[",\n\r]/.test(s)?'"'+s.replaceAll('"','""')+'"':s}
const jsonString=o=>JSON.stringify(o,null,2)
const integers=s=>tokens(s).map(int)
const numFmt=x=>Number.isInteger(x)?String(x):Number(x.toPrecision(10)).toString()
const average=a=>a.reduce((x,y)=>x+y,0)/a.length
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b]}return a}
const factorize=x=>{const a=[];for(let d=2;d*d<=x&&d<1e6;d++){while(x%d===0){a.push(d);x/=d}}if(x>1)a.push(x);return a}
const romanMap=[['M',1000],['CM',900],['D',500],['CD',400],['C',100],['XC',90],['L',50],['XL',40],['X',10],['IX',9],['V',5],['IV',4],['I',1]]
const toRoman=x=>{let o='';for(const [c,n] of romanMap){while(x>=n){o+=c;x-=n}}return o}
const fromRoman=s=>{s=need(s).trim().toUpperCase();assert(/^[MDCLXVI]+$/.test(s),'Angka Romawi tidak valid');let x=0;for(let i=0;i<s.length;i++){const a=Object.fromEntries(romanMap.filter(([k])=>k.length===1).map(([k,v])=>[k,v]));x+=(a[s[i]]<(a[s[i+1]]||0))?-a[s[i]]:a[s[i]]}assert(x>=1&&x<=3999&&toRoman(x)===s,'Format Romawi bukan bentuk kanonis');return x}
const pct=(a,b)=>assert(b!==0,'Pembagi tidak boleh 0')||(a/b*100)
const contrast=(h1,h2)=>{const rgb=h=>{assert(/^#[0-9a-fA-F]{6}$/.test(h),'Format warna #RRGGBB');return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)};const l=h=>{const [r,g,b]=rgb(h);return r*.2126+g*.7152+b*.0722};const [a,b]=[l(h1),l(h2)].sort((x,y)=>y-x);return (a+.05)/(b+.05)}
const base32alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const b32enc=s=>{let bytes=Buffer.from(need(s),'utf8'),v=0,bits=0,o='';for(const b of bytes){v=v<<8|b;bits+=8;while(bits>=5){bits-=5;o+=base32alphabet[(v>>bits)&31]}}if(bits)o+=base32alphabet[(v<<(5-bits))&31];return o.padEnd(Math.ceil(o.length/8)*8,'=')}
const b32dec=s=>{let text=need(s).trim().toUpperCase().replace(/=+$/,'');assert(/^[A-Z2-7]+$/.test(text),'Base32 tidak valid');let v=0,bits=0,out=[];for(const c of text){v=v<<5|base32alphabet.indexOf(c);bits+=5;if(bits>=8){bits-=8;out.push((v>>bits)&255)}}return Buffer.from(out).toString('utf8')}
const fromInput=(ctx)=>String(ctx.rawArgs??'').trim()
export async function inputOf(ctx,needReply=false){let s=fromInput(ctx);if(!s||needReply){try{const m=await ctx.client.getReplyTo(ctx.msg);s=s||String(m?.text||m?.raw?.message||m?.caption||'').trim()}catch{}}return s.slice(0,MAX)}
const outputText=async(ctx,title,body)=>{const raw=String(body??'');const text=`${title}\n${raw}`.slice(0,3900);if(ctx.rich?.reply && ctx.rich?.emoji && text.length<3600){try{const icon=ctx.rich.emoji('premium');const html=`<h2>${icon} ${esc(title)}</h2><blockquote>${esc(raw).replace(/\n/g,'<br>')}</blockquote>`;await ctx.rich.reply(html,{title,description:title});return}catch{}}if(typeof ctx.msg?.replyText==='function')return ctx.msg.replyText(text);return ctx.client.sendText(ctx.msg.chat.id,text,{replyTo:ctx.msg.id})}
export const operations = {
// TEXT
trimlines:s=>lines(s).map(x=>x.trim()).join('\n'),
collapsewhitespace:s=>need(s).replace(/\s+/g,' ').trim(),
sortlines:s=>lines(s).map(cleanLine).sort((a,b)=>a.localeCompare(b,'id',{sensitivity:'base'})).join('\n'),
reverselines:s=>lines(s).reverse().join('\n'),
uniquelines:s=>[...new Set(lines(s).map(x=>x.trim()).filter(Boolean))].join('\n'),
shufflelines:s=>{let a=lines(s);for(let i=a.length-1;i>0;i--){let j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a.join('\n')},
randomline:s=>rand(lines(s).filter(x=>x.trim())),
prefixlines:s=>{let [prefix,...rows]=lines(s);assert(rows.length>0,'Baris pertama = prefix, berikutnya = teks');return rows.map(v=>prefix+v).join('\n')},
suffixlines:s=>{let [suffix,...rows]=lines(s);assert(rows.length>0,'Baris pertama = suffix, berikutnya = teks');return rows.map(v=>v+suffix).join('\n')},
numberlines:s=>lines(s).map((x,i)=>`${i+1}. ${x}`).join('\n'),
indentlines:s=>lines(s).map(x=>'    '+x).join('\n'),
striphtml:s=>need(s).replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,'').replace(/<[^>]*>/g,'').replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g,m=>({'&nbsp;':' ','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"})[m]||m),
escapehtml:s=>esc(need(s)),
unescapehtml:s=>need(s).replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"})[m]),
extractlinks:s=>[...new Set((need(s).match(/https?:\/\/[^\s<>'"()]+/gi)||[]))].join('\n')||'Tidak ditemukan',
extractemails:s=>[...new Set((need(s).match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g)||[]))].join('\n')||'Tidak ditemukan',
extracthashtags:s=>[...new Set((need(s).match(/#[\p{L}\p{N}_]+/gu)||[]))].join(' ')||'Tidak ditemukan',
extractmentions:s=>[...new Set((need(s).match(/@[A-Za-z0-9_]{3,}/g)||[]))].join(' ')||'Tidak ditemukan',
redactemail:s=>need(s).replace(/([\w.+-])([\w.+-]*)(@[^\s]+)/g,(_,f,m,d)=>f+'***'+d),
redactphone:s=>need(s).replace(/(?:\+?\d[\s-]?){9,15}/g,m=>m.slice(0,3)+'****'+m.slice(-2)),
wordfreq:s=>{let o=new Map();for(const w of words(s).map(w=>w.toLowerCase()))o.set(w,(o.get(w)||0)+1);return [...o].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,30).map(([w,n])=>`${w}: ${n}`).join('\n')},
vowelcount:s=>(need(s).match(/[aiueo]/gi)||[]).length+' vokal Latin (a,i,u,e,o)',
consonantcount:s=>(need(s).match(/[bcdfghjklmnpqrstvwxyz]/gi)||[]).length+' konsonan Latin',
initials:s=>words(s).map(w=>w[0].toUpperCase()).join('.'),
slugtext:s=>slug(s),
kebabtext:s=>slug(s),
snaketext:s=>slug(s).replace(/-/g,'_'),
cameltext:s=>camel(s),
pascaltext:s=>{let t=camel(s);return t[0]?.toUpperCase()+t.slice(1)},
sentencefix:s=>need(s).trim().replace(/\s+/g,' ').replace(/(^|[.!?]\s+)(\p{L})/gu,(_,a,b)=>a+b.toUpperCase()),
textstats:s=>{let t=need(s);return `Karakter: ${[...t].length}\nKata: ${words(t).length}\nBaris: ${lines(t).length}\nKalimat: ${t.split(/[.!?]+/).filter(x=>x.trim()).length}`},
wordwrap:s=>{let t=need(s).trim(),a=[];for(const raw of t.split(/\s+/)){if(a.length&&[...a.at(-1)].length+raw.length+1<=55)a[a.length-1]+=' '+raw;else a.push(raw)}return a.join('\n')},
letterfreq:s=>{let o={};for(const c of need(s).toLowerCase().match(/[a-z]/g)||[])o[c]=(o[c]||0)+1;return Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([c,n])=>`${c}: ${n}`).join('\n')||'Tidak ada huruf Latin'},
readingtime:s=>{const n=words(s).length;return `${n} kata ≈ ${Math.max(1,Math.ceil(n/200))} menit baca (200 kata/menit)`},
extractnumbers:s=>(need(s).match(/[-+]?\d+(?:[.,]\d+)*/g)||[]).join('\n')||'Tidak ditemukan',
// DATA / DEV
jsonmin:s=>JSON.stringify(data(s)),
jsonvalidate:s=>{let j=data(s);return `JSON valid ✅\nTipe: ${Array.isArray(j)?'array':typeof j}`},
jsonsort:s=>JSON.stringify(keySort(data(s)),null,2),
jsonkeys:s=>{let j=data(s);return (j&&typeof j==='object'?Object.keys(j):[]).join('\n')||'(tidak ada key)'},
jsonsize:s=>Buffer.byteLength(JSON.stringify(data(s)))+' byte saat diminify',
csv2json:s=>{let a=parseCSV(need(s,'CSV'));assert(a.length>=2,'CSV butuh header + minimal 1 baris');const head=a.shift();return jsonString(a.map(row=>Object.fromEntries(head.map((key,i)=>[key,row[i]??'']))))},
json2csv:s=>{let a=data(s);assert(Array.isArray(a)&&a.every(x=>x&&typeof x==='object'&&!Array.isArray(x)),'Input harus JSON array of objects');assert(a.length<=100,'Maks 100 data');let h=[...new Set(a.flatMap(x=>Object.keys(x)))];return [h.map(csvCell).join(','),...a.map(x=>h.map(k=>csvCell(x[k])).join(','))].join('\n')},
csvpreview:s=>{let a=parseCSV(need(s,'CSV'));return `Baris data: ${Math.max(0,a.length-1)}\nKolom: ${a[0]?.length||0}\n${a.slice(0,6).map(r=>r.join(' | ')).join('\n')}`},
urldetails:s=>{let u=new URL(need(s,'URL lengkap'));assert(['https:','http:'].includes(u.protocol),'Harus HTTP/HTTPS');return `Protokol: ${u.protocol}\nHost: ${u.hostname}\nPath: ${u.pathname}\nQuery: ${u.search||'-'}\nFragment: ${u.hash||'-'}`},
queryparse:s=>{let u=need(s,'query string');if(u.includes('://'))u=new URL(u).search;let a=[...new URLSearchParams(u.replace(/^\?/,''))];return a.length?a.map(([k,v])=>`${k} = ${v}`).join('\n'):'Tidak ada parameter'},
querybuild:s=>{const p=new URLSearchParams();for(const t of lines(s)){let i=t.indexOf('=');assert(i>0,'Satu parameter per baris: key=value');p.append(t.slice(0,i).trim(),t.slice(i+1).trim())}return '?'+p.toString()},
jwtpeek:s=>{let t=need(s,'JWT').split('.');assert(t.length===3,'Format JWT harus 3 segmen');let b=x=>{let v=x.replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(Buffer.from(v,'base64').toString('utf8'))};return `Header:\n${jsonString(b(t[0]))}\nPayload:\n${jsonString(b(t[1]))}\n⚠️ Payload belum diverifikasi tanda tangannya.`},
base32enc:s=>b32enc(s),
base32dec:s=>b32dec(s),
hexrgb:s=>{const t=need(s,'warna hex').trim();assert(/^#?[0-9a-fA-F]{6}$/.test(t),'Contoh: #FF00AA');let h=t.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).join(', ')},
rgbhex:s=>{let a=need(s,'3 angka RGB').trim().split(/[\s,]+/).map(int);assert(a.length===3&&a.every(x=>x>=0&&x<=255),'RGB harus 3 angka 0-255');return '#'+a.map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase()},
colorcontrast:s=>{let a=tokens(s);assert(a.length===2,'Contoh: #FFFFFF #000000');let v=contrast(...a);return `Rasio: ${v.toFixed(2)}:1\nTeks normal WCAG AA: ${v>=4.5?'Lulus':'Belum'}\nTeks besar AA: ${v>=3?'Lulus':'Belum'}`},
ipv4check:s=>{let t=need(s,'alamat IP');let type=isIP(t);return type===0?'Bukan IP valid':`IPv${type} valid`},
unicodeinfo:s=>[...need(s)].slice(0,40).map(c=>`${c} U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')}`).join('\n'),
codepoints:s=>[...need(s)].map(c=>c.codePointAt(0)).join(' '),
text2unicode:s=>[...need(s)].map(c=>'\\u{'+c.codePointAt(0).toString(16)+'}').join(''),
unicode2text:s=>need(s).replace(/\\u\{([a-fA-F0-9]{1,6})\}/g,(_,h)=>{let n=parseInt(h,16);return n<=0x10ffff?String.fromCodePoint(n):'�'}),
// MATH / DATE
 gcdcalc:s=>{const a=integers(s);assert(a.length===2,'Gunakan 2 bilangan bulat');return String(gcd(a[0],a[1]))},
 lcmcalc:s=>{let a=integers(s);assert(a.length===2,'Gunakan 2 bilangan bulat');let [x,y]=a;return String(x===0||y===0?0:Math.abs((x/gcd(x,y))*y))},
 primecheck:s=>{let n=int(need(s));assert(n>=0&&n<=1e9,'Rentang 0 sampai 1 miliar');if(n<2)return `${n} bukan prima`;for(let i=2;i*i<=n;i++)if(n%i===0)return `${n} bukan prima (habis dibagi ${i})`;return `${n} bilangan prima`},
 primefactors:s=>{let n=int(need(s));assert(n>=2&&n<=1e10,'Rentang 2..10 miliar');return factorize(n).join(' × ')},
 numdivisors:s=>{let n=int(need(s));assert(n>=1&&n<=1e7,'Rentang 1..10 juta');let a=[];for(let i=1;i*i<=n;i++)if(n%i===0){a.push(i);if(i*i!==n)a.push(n/i)}return a.sort((x,y)=>x-y).join(', ')},
 fibcalc:s=>{let n=int(need(s));assert(n>=0&&n<=250,'n: 0..250');let a=0n,b=1n;for(let i=0;i<n;i++)[a,b]=[b,a+b];return String(a)},
 factcalc:s=>{let n=int(need(s));assert(n>=0&&n<=200,'n: 0..200');let x=1n;for(let i=2n;i<=BigInt(n);i++)x*=i;return String(x)},
 numroman:s=>{let n=int(need(s));assert(n>=1&&n<=3999,'Angka 1..3999');return toRoman(n)},
 roman2num:s=>String(fromRoman(s)),
 digitsum:s=>String([...need(s).replace(/[+\-\.\s]/g,'')].map(x=>{assert(/^\d$/.test(x),'Masukkan angka');return Number(x)}).reduce((a,b)=>a+b,0)),
 digitalroot:s=>{let t=need(s).trim();assert(/^\d+$/.test(t),'Masukkan bilangan bulat positif');let x=[...t].reduce((a,b)=>a+Number(b),0);while(x>=10)x=[...String(x)].reduce((a,b)=>a+Number(b),0);return String(x)},
 percentchange:s=>{let [a,b]=nums(s);assert(a!==0,'Nilai awal tidak boleh 0');return `${numFmt((b-a)/Math.abs(a)*100)}%`},
 percentagecalc:s=>{let [part,total]=nums(s);assert(total!==0,'Total tidak boleh 0');return `${numFmt(part/total*100)}%`},
 dateweekday:s=>{let d=darg(need(s));return new Intl.DateTimeFormat('id-ID',{weekday:'long',timeZone:'UTC'}).format(d)},
 dateplus:s=>{let [ds,delta]=tokens(s);let d=darg(ds),n=int(delta);assert(Math.abs(n)<=10000,'Maks +/-10000 hari');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)},
 datediffdays:s=>{let [a,b]=tokens(s).map(darg);assert(a&&b,'Butuh 2 tanggal');return String(Math.round((b-a)/86400000))+' hari'},
 unix2date:s=>{let n=number(need(s));let d=dec(n*1000);return d.toISOString()},
 date2unix:s=>String(Math.floor(darg(need(s)).getTime()/1000)),
 weekdaysbetween:s=>{let [d1,d2]=tokens(s).map(darg);assert(d1<=d2,'Tanggal pertama harus sebelum kedua');assert(d2-d1<=86400000*3660,'Maksimal 10 tahun');let n=0;for(let t=d1.getTime();t<=d2.getTime();t+=86400000){let wd=new Date(t).getUTCDay();if(wd!==0&&wd!==6)n++}return `${n} hari kerja (Senin–Jumat, belum termasuk libur nasional)`},
 modecalc:s=>{let a=integers(s);assert(a.length<=200,'Maks 200 angka');let m=new Map();for(const x of a)m.set(x,(m.get(x)||0)+1);let high=Math.max(...m.values());return [...m].filter(([,n])=>n===high).map(([x])=>x).join(', ')},
 mediantool:s=>{let a=tokens(s).map(number).sort((x,y)=>x-y);assert(a.length<=200,'Maks 200 angka');return numFmt(a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2)},
 stddevtool:s=>{let a=tokens(s).map(number);assert(a.length<=200,'Maks 200 angka');let mu=average(a);return `Rata-rata: ${numFmt(mu)}\nStandar deviasi populasi: ${numFmt(Math.sqrt(average(a.map(x=>(x-mu)**2))))}`},
 // FUN / GROUP
 dicecustom:s=>{let a=need(s,'format NdM (misal 2d6)').trim().match(/^(\d{1,2})d(\d{1,4})$/i);assert(a,'Contoh: .dicecustom 2d6');let n=Number(a[1]),faces=Number(a[2]);assert(n>=1&&n<=20&&faces>=2&&faces<=1000,'1-20 dadu, 2-1000 sisi');let rolls=Array.from({length:n},()=>randomInt(1,faces+1));return `Hasil: ${rolls.join(' + ')}\nTotal: ${rolls.reduce((a,b)=>a+b,0)}`},
 coinflipcustom:()=>randomInt(2)?'HEAD / KEPALA':'TAIL / EKOR',
 randomteams:s=>{let [nStr,...people]=lines(s);let n=int(nStr);assert(n>=2&&n<=12,'Baris pertama: jumlah tim 2..12');let users=people.map(v=>v.trim()).filter(Boolean);assert(users.length>=n,'Jumlah orang tidak cukup');for(let i=users.length-1;i>0;i--){let j=randomInt(i+1);[users[i],users[j]]=[users[j],users[i]]}let out=Array.from({length:n},()=>[]);users.forEach((v,i)=>out[i%n].push(v));return out.map((team,i)=>`TIM ${i+1}: ${team.join(', ')}`).join('\n')},
 listpick:s=>rand(lines(s).map(v=>v.trim()).filter(Boolean)),
 lottery6:s=>{let max=s.trim()?int(s):49;assert(max>=6&&max<=1000,'Nilai maksimum 6..1000');let selected=new Set();while(selected.size<6)selected.add(randomInt(1,max+1));return [...selected].sort((a,b)=>a-b).join(' - ')},
 passwordentropy:s=>{let t=need(s,'password');let pool=0;if(/[a-z]/.test(t))pool+=26;if(/[A-Z]/.test(t))pool+=26;if(/[0-9]/.test(t))pool+=10;if(/[^\p{L}\p{N}]/u.test(t))pool+=33;const bits=pool>0?t.length*Math.log2(pool):0;return `Estimasi entropi maksimum acak: ${bits.toFixed(1)} bit.\n⚠️ Estimasi optimistis, tidak menguji kebocoran/pola.`},
}
export async function runTool(ctx,feature){try{const fn=operations[feature];if(!fn)throw Error('Fitur tidak tersedia');let s=await inputOf(ctx);let body=String(await fn(s,ctx));if(body.length>3600)body=body.slice(0,3550)+'\n… (output dipotong)';await outputText(ctx,feature.toUpperCase(),body)}catch(e){const m='❌ '+String(e?.message||e).slice(0,200);if(ctx.msg?.replyText)return ctx.msg.replyText(m);return ctx.client.sendText(ctx.msg.chat.id,m,{replyTo:ctx.msg.id})}}
