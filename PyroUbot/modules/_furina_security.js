export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { premiumSend } from './_furina_premium.js'
import vm from 'node:vm'
const reply=(c,s)=>premiumSend(c,s,'shield')
export async function analyzeUrl(ctx,kind){
 const raw=String(ctx.rawArgs||'').trim()
 if(!raw)return reply(ctx,`Ketik .${ctx.command||kind} <url>`)
 let u;try{u=new URL(raw)}catch{return reply(ctx,'❌ URL tidak valid. Sertakan http:// atau https://')}
 const valid=['http:','https:'].includes(u.protocol)
 if(!valid)return reply(ctx,'❌ Protokol selain HTTP(S) tidak didukung.')
 const warnings=[]
 if(u.protocol==='http:')warnings.push('Tidak menggunakan HTTPS')
 if(u.username||u.password)warnings.push('URL memiliki kredensial sebelum nama domain (@)')
 if(u.hostname.includes('xn--'))warnings.push('Hostname memakai punycode; periksa ejaannya')
 if(/^(\d+\.){3}\d+$/.test(u.hostname))warnings.push('Domain berbentuk alamat IP')
 if(u.hostname.split('.').length>5)warnings.push('Subdomain sangat panjang')
 if(/%[0-9a-f]{2}/i.test(raw))warnings.push('Mengandung karakter URL yang di-encode')
 return reply(ctx,`🔎 URL INSPECTOR\nHost: ${u.hostname}\nProtokol: ${u.protocol}\nRisiko heuristik: ${warnings.length?warnings.map(x=>'⚠️ '+x).join('\n'):'Tidak ada tanda sederhana yang terdeteksi'}\n\nHasil ini bukan jaminan situs aman. Jangan masukkan OTP/password pada tautan yang tidak dipercaya.`)
}
export async function checkSyntax(ctx){
 const input=String(ctx.rawArgs||'');if(!input.trim())return reply(ctx,`Ketik .${ctx.command||'checksyntax'} <kode JavaScript>\nCek sintaks tanpa menjalankan kodenya.`)
 if(input.length>10000)throw new Error('Maksimum 10.000 karakter')
 try{new vm.Script(input,{filename:'snippet.js'});return reply(ctx,'✅ Sintaks JavaScript (script biasa) valid. Kode tidak dieksekusi.')}
 catch(e){return reply(ctx,`❌ Sintaks tidak valid: ${String(e.message).slice(0,280)}\nCatatan: ini bukan pemeriksa ES modules dengan import/export.`)}
}
