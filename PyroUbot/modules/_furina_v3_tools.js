export const meta={hidden:true}
import {createHash, randomBytes, randomUUID, randomInt} from 'node:crypto'
import {premiumSend} from './_furina_premium.js'
const arg=c=>String(c.rawArgs??c.args?.join(' ')??'').trim()
const asText=x=>String(x||'').slice(0,2400)
const hint=(c,ex='teks')=>`Contoh: .${c.command} ${ex}`
const fmt=(a)=>JSON.stringify(a,null,2)
const alpha='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%*-_'
const morse={'a':'.-','b':'-...','c':'-.-.','d':'-..','e':'.','f':'..-.','g':'--.','h':'....','i':'..','j':'.---','k':'-.-','l':'.-..','m':'--','n':'-.','o':'---','p':'.--.','q':'--.-','r':'.-.','s':'...','t':'-','u':'..-','v':'...-','w':'.--','x':'-..-','y':'-.--','z':'--..','0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.'}
const invMorse=Object.fromEntries(Object.entries(morse).map(([k,v])=>[v,k]))
function toRoman(x){const pairs=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];let out='';for(const [n,s] of pairs){while(x>=n){x-=n;out+=s}}return out}
function romanNum(input){let val=0,prev=0;const dic={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};for(const c of [...input.toUpperCase()].reverse()){const x=dic[c];if(!x)return 0;val+=x<prev?-x:x;prev=x}return val>=1&&val<=3999&&toRoman(val)===input.toUpperCase()?val:0}
const hexcolor = x=>/^#[a-f\d]{6}$/i.test(x)
export async function utilityPlus(ctx, action){
 const input=arg(ctx);const text=asText(input);let out=''
 try{
 switch(action){
  case 'hashmd5':case 'hashsha1':case 'hashsha256':case 'hashsha512':{
   if(!text){out=hint(ctx);break}
   const hash=action.replace('hash','');out=`🔐 ${hash.toUpperCase()} (hash, bukan enkripsi)\n${createHash(hash).update(text).digest('hex')}`;break
  }
  case 'base64enc':out=text?Buffer.from(text).toString('base64'):hint(ctx);break
  case 'base64dec':{
   if(!/^[A-Za-z0-9+/]*={0,2}$/.test(text)||!text||text.length%4===1){out='Base64 tidak valid.';break}
   out=Buffer.from(text,'base64').toString('utf8');if(out.includes('�'))out='Input bukan UTF-8 valid';break
  }
  case 'urlenc':out=text?encodeURIComponent(text):hint(ctx);break
  case 'urldec':out=text?decodeURIComponent(text):hint(ctx);break
  case 'hexenc':out=text?Buffer.from(text).toString('hex'):hint(ctx);break
  case 'hexdec':{
   if(!/^(?:[a-f0-9]{2})+$/i.test(text)){out='Masukkan hex dengan pasangan digit genap';break}out=Buffer.from(text,'hex').toString('utf8');break
  }
  case 'rot13':out=text?[...text].map(c=>/[a-z]/i.test(c)?String.fromCharCode(c.charCodeAt(0)+(c.toLowerCase()>'m'?-13:13)):c).join(''):hint(ctx);break
  case 'atbash':out=text?[...text].map(c=>/[a-z]/i.test(c)?String.fromCharCode((c===c.toUpperCase()?65:97)+25-((c.toLowerCase().charCodeAt(0)-97))):c).join(''):hint(ctx);break
  case 'morseenc':out=text?[...text.toLowerCase()].map(c=>c===' '?' / ':morse[c]||'?').join(' '):hint(ctx);break
  case 'morsedec':out=text?text.split(' / ').map(s=>s.trim().split(/\s+/).map(k=>invMorse[k]||'?').join('')).join(' '):hint(ctx,'.... . .-.. .-.. ---');break
  case 'slugify':out=text?text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''):hint(ctx);break
  case 'hurufbesar':out=text?text.toLocaleUpperCase('id'):hint(ctx);break
  case 'hurufkecil':out=text?text.toLocaleLowerCase('id'):hint(ctx);break
  case 'reversekata':out=text?[...text].reverse().join(''):hint(ctx);break
  case 'hitungkata':out=text?`📝 Kata: ${text.match(/\S+/g)?.length||0}\nKarakter: ${[...text].length}`:hint(ctx);break
  case 'hitungkarakter':out=`🔢 Jumlah karakter Unicode: ${[...text].length}`;break
  case 'randomangka':{
   const vals=text.split(/\s+/).map(Number),min=vals.length>=2?vals[0]:1,max=vals.length>=2?vals[1]:100
   if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||max<min||max-min>10000000){out='Contoh: .randomangka 1 100 (rentang maksimal 10 juta)';break}
   out=`🎲 ${randomInt(min,max+1)}`;break
  }
  case 'acakpilih':{const x=text.split(/[|,]/).map(x=>x.trim()).filter(Boolean);out=x.length>=2?`🎯 Terpilih: ${x[randomInt(x.length)]}`:hint(ctx,'merah | hijau | biru');break}
  case 'passwordkuat':{let n=Number(text||20);if(!Number.isInteger(n)||n<12||n>64){out='Panjang kata sandi harus 12–64 karakter.';break}const a=[...alpha];out='🔐 Kata sandi acak:\n'+Array.from({length:n},()=>a[randomInt(a.length)]).join('')+'\n⚠️ Hapus pesan ini jika berisi kata sandi sungguhan.';break}
  case 'uuidgen':out='🆔 UUID: '+randomUUID();break
  case 'timestampunix':out='🕒 Unix timestamp (detik): '+Math.floor(Date.now()/1000);break
  case 'tanggalhariini':out=new Intl.DateTimeFormat('id-ID',{dateStyle:'full',timeZone:'Asia/Jakarta'}).format(new Date())+' (WIB)';break
  case 'selisihhari':{
   const vals=text.split(/[|\s]+/).filter(Boolean)
   if(vals.length!==2){out=hint(ctx,'2026-01-01 2026-12-31');break}
   const parse=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const d=new Date(s+'T00:00:00Z');return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===s?d:null}
   const [a,b]=vals.map(parse);out=a&&b?`📆 Selisih ${Math.abs(Math.round((b-a)/86400000))} hari.`:'Tanggal tidak valid.';break
  }
  case 'formatjson':case 'minifyjson':{if(!text){out=hint(ctx,'{"nama":"Biann"}');break}const obj=JSON.parse(text);out=action==='formatjson'?fmt(obj):JSON.stringify(obj);break}
  case 'angka2romawi':{const n=Number(text);out=Number.isInteger(n)&&n>0&&n<4000?toRoman(n):'Masukkan angka bulat 1–3999';break}
  case 'romawi2angka':out=romanNum(text)?String(romanNum(text)):'Angka Romawi tidak valid (I–MMMCMXCIX)';break
  case 'binerenc':out=text?[...Buffer.from(text)].map(x=>x.toString(2).padStart(8,'0')).join(' '):hint(ctx);break
  case 'binerdec':{
   const t=text.replace(/\s+/g,'');out=t&&/^[01]+$/.test(t)&&t.length%8===0?Buffer.from(t.match(/.{8}/g).map(x=>parseInt(x,2))).toString('utf8'):'Biner harus terdiri dari kelompok 8 bit.';break
  }
  case 'rgb2hex':{
   const v=text.split(/[\s,]+/).map(Number)
   out=v.length===3&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=255)?'#'+v.map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase():hint(ctx,'255 127 0');break
  }
  case 'hex2rgb':out=hexcolor(text)?[1,3,5].map(i=>parseInt(text.slice(i,i+2),16)).join(', '):hint(ctx,'#FF7F00');break
  case 'formatangka':{const n=Number(text);out=Number.isFinite(n)?n.toLocaleString('id-ID',{maximumFractionDigits:8}):hint(ctx,'1234567');break}
  case 'koinflip':out='🪙 '+(randomInt(2)?'Kepala':'Ekor');break
  case 'dadu6':out='🎲 Hasil: '+randomInt(1,7);break
  default:out='Perintah tidak tersedia.'
 }
 }catch(e){out='❌ Input tidak valid: '+String(e.message).slice(0,110)}
 return premiumSend(ctx,out.slice(0,3500),'code')
}
