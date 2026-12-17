export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { premiumSend } from './_furina_premium.js'
const send=(c,t)=>premiumSend(c,t,'alphabet')
function input(ctx){return String(ctx.rawArgs||'').trim()}
const mapFlip = Object.fromEntries(Object.entries({a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ǝ',f:'ɟ',g:'ƃ',h:'ɥ',i:'ᴉ',j:'ɾ',k:'ʞ',l:'l',m:'ɯ',n:'u',o:'o',p:'d',q:'b',r:'ɹ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z','?':'¿','!':'¡','(':')',')':'(','.':'˙',',':'\'','_':'‾'}))
export async function transformText(ctx,kind){
 const t=input(ctx);if(!t)return send(ctx,`Format: ${ctx.prefix||'.'}${kind} <teks>`)
 let result
 if(kind==='halah'||kind==='hilih'){const v=kind==='halah'?'a':'i';result=t.replace(/[aiueo]/gi,c=>c===c.toUpperCase()?v.toUpperCase():v)}
 else if(kind==='fliptext')result=[...t.toLowerCase()].reverse().map(c=>mapFlip[c]??c).join('')
 else if(kind==='ebinary')result=Array.from(new TextEncoder().encode(t)).map(n=>n.toString(2).padStart(8,'0')).join(' ')
 else if(kind==='dbinary'){
   const bits=t.split(/\s+/)
   if(bits.length>1000||bits.some(x=>!/^[01]{8}$/.test(x)))throw new Error('Gunakan byte biner delapan digit dipisah spasi')
   result=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(bits,b=>parseInt(b,2)))
 }else if(kind==='glitchtext'){
   const glitch=['\u0301','\u0302','\u0308','\u0337','\u034f','\u0361'];result=[...t].map(c=>/\s/.test(c)?c:c+glitch[Math.floor(Math.random()*glitch.length)]).join('')
 }else throw new Error('Efek teks tidak dikenal')
 return send(ctx,result)
}
const tokenize = s => s.match(/\d+(?:\.\d+)?|[+*/()%-]/g)
function expression(text){
 if(!text||text.length>130||!/^[\d\s.()+*/%-]+$/.test(text))throw new Error('Hanya angka dan operator + - * / % ( )')
 const toks=tokenize(text);if(!toks||toks.join('')!==text.replace(/\s/g,''))throw new Error('Ekspresi tidak valid')
 let pos=0
 function primary(){
  const t=toks[pos++];if(t==='-')return -primary();if(t==='+')return primary()
  if(t==='('){const r=sum();if(toks[pos++]!==')')throw new Error('Kurung tidak seimbang');return r}
  if(t===undefined||!/^(\d+\.?\d*|\.\d+)$/.test(t))throw new Error('Angka tidak valid')
  return Number(t)
 }
 function mult(){let a=primary();while(['*','/','%'].includes(toks[pos])){const op=toks[pos++],b=primary();if((op==='/'||op==='%')&&b===0)throw new Error('Tidak bisa dibagi nol');a=op==='*'?a*b:op==='/'?a/b:a%b}return a}
 function sum(){let a=mult();while(['+','-'].includes(toks[pos])){const op=toks[pos++],b=mult();a=op==='+'?a+b:a-b}return a}
 const n=sum();if(pos!==toks.length||!Number.isFinite(n)||Math.abs(n)>1e18)throw new Error('Hasil tidak valid/terlalu besar');return n
}
export async function calculator(ctx,kind){
 const t=input(ctx);if(!t)return send(ctx,`Format ${ctx.prefix||'.'}${kind} <angka1> <angka2> atau ekspresi matematika`)
 let formula=t
 if(kind!=='math'){
   const [a,b]=t.replaceAll(',','.').split(/\s+/).map(Number)
   if(!Number.isFinite(a)||!Number.isFinite(b))throw new Error('Masukkan dua angka dipisah spasi')
   formula=`${a}${({tambah:'+',kurang:'-',kali:'*',bagi:'/'})[kind]}${b}`
 }
 const val=expression(formula)
 return send(ctx,`🧮 ${formula}\n= ${val.toLocaleString('id-ID',{maximumFractionDigits:9})}`)
}
