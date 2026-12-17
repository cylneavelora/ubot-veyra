import { guard,say,text,valueRequired } from './_hosh_core.js'
import { isIP } from 'node:net'
import { createHash,randomBytes } from 'node:crypto'
export const meta={hidden:true,emoji:'premium'}
function out(k,s){if(s.length>3200)throw Error('Input terlalu panjang, maksimal 3200 karakter');return s}
const timing=(u)=>AbortSignal.timeout(13000)
async function fetchJson(url){const r=await fetch(url,{signal:timing(),headers:{'Accept':'application/json','User-Agent':'CelineUserbot/1.0 (personal utility)'}});if(!r.ok)throw Error('HTTP '+r.status);const s=await r.text();if(s.length>1e6)throw Error('Respons terlalu besar');return JSON.parse(s)}
export function runTool(c,k){return guard(c,async()=>{
 const v=text(c),s=v.trim()
 if(k==='ipwho'){if(!isIP(s))throw Error('Contoh: .ipwho 8.8.8.8');const a=await fetchJson('https://ipwho.is/'+encodeURIComponent(s));if(!a.success)throw Error(a.message||'IP tidak ditemukan');return say(c,['🌐 IP: '+a.ip,'Negara: '+a.country,'Wilayah: '+a.region,'Kota: '+a.city,'ISP: '+(a.connection?.isp||'-'),'Zona: '+a.timezone?.id].join('\n'))}
 if(k==='mcuuid'){if(!/^[A-Za-z0-9_]{3,16}$/.test(s))throw Error('Contoh: .mcuuid Notch');const a=await fetchJson('https://api.minecraftservices.com/minecraft/profile/lookup/name/'+encodeURIComponent(s));if(!a.id)throw Error('Pemain tidak ditemukan');return say(c,'Minecraft Java: '+a.name+'\nUUID: '+a.id)}
 if(k==='carbon'){const val=valueRequired(c,'carbon console.log("hello")');return say(c,'```js\n'+val.replaceAll('```','')+'\n```\nTeks kode; untuk gambar carbon diperlukan renderer grafis.')}
 if(k==='invoicemaker'){const [shop,no,date,status,items,total]=s.split('|').map(x=>x.trim());if(!shop||!no||!date||!items||!total||isNaN(Number(total)))throw Error('Contoh: .invoicemaker Toko|INV1|2026-10-13|UNPAID|Buku:1x:20000|20000');const lines=['🧾 INVOICE '+no,'Toko: '+shop,'Tanggal: '+date,'Status: '+(status||'UNPAID'),'Item: '+items,'Total: Rp'+Number(total).toLocaleString('id-ID'),'Status pembayaran BELUM diverifikasi.'];return say(c,lines.join('\n'))}
 if(k==='cleanslash'){return say(c,out(k,valueRequired(c,'cleanslash /halo/').replace(/[\\/]{2,}/g,'/')))}
 if(k==='cjstoesm'){let code=valueRequired(c,'cjstoesm const a = require("fs")');return say(c,out(k,code.replace(/const\s+(\w+)\s*=\s*require\(['\"]([^'\"]+)['\"]\);?/g,"import $1 from '$2'").replace(/module\.exports\s*=/g,'export default '))+'\nCatatan: konversi sintaks sederhana, periksa manual hasilnya.')}
 if(k==='esmtocjs'){let code=valueRequired(c,'esmtocjs import fs from "fs"');return say(c,out(k,code.replace(/import\s+(\w+)\s+from\s+['\"]([^'\"]+)['\"];?/g,"const $1 = require('$2')").replace(/export\s+default\s+/g,'module.exports = '))+'\nKonversi sederhana, periksa manual.')}
 if(k==='htmltoeksekusi'){return say(c,'⚠️ Eksekusi HTML arbitrer dinonaktifkan. Contoh aman untuk mempelajari HTML: '+(s||'<h1>Halo</h1>').slice(0,300))}
 if(k==='lookup'){if(!s||s.length>100)throw Error('Contoh: .lookup kata');const a=await fetchJson('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(s));return say(c,`${s}: ${a[0]?.meanings?.slice(0,2).flatMap(x=>x.definitions.slice(0,2).map(v=>v.definition)).join('; ')||'Tidak ditemukan'}`)}
 if(k==='textidentify'){const v=valueRequired(c,'textidentify halo');const scripts=[['Latin',/[A-Za-z]/],['Arabic',/[\u0600-\u06FF]/],['Cyrillic',/[\u0400-\u04FF]/],['Han',/[\u4E00-\u9FFF]/],['Hiragana',/[\u3040-\u309F]/]];return say(c,'Aksara terdeteksi: '+scripts.filter(([_,re])=>re.test(v)).map(x=>x[0]).join(', ')+'\nKarakter: '+[...v].length)}
 if(k==='cekidch')return say(c,'Telegram ID chat ini: '+c.msg.chat.id+'.\nChannel hanya bisa diperiksa jika akun userbot punya akses.')
 if(k==='cekusername'){if(!/^@?[a-z0-9_]{5,32}$/i.test(s))throw Error('Contoh: .cekusername @username');return say(c,'Link Telegram: https://t.me/'+s.replace(/^@/,'')+'\nKetersediaan username tidak dapat dibuktikan tanpa pemeriksaan API.')}
 if(k==='getpaste'){if(!/^https:\/\/pastebin\.com\/[a-z0-9]{5,15}$/i.test(s))throw Error('Contoh: .getpaste https://pastebin.com/abcdef');const url=s.replace('https://pastebin.com/','https://pastebin.com/raw/');const r=await fetch(url,{signal:timing()});if(!r.ok)throw Error('HTTP '+r.status);return say(c,(await r.text()).slice(0,3000))}
 if(k==='mcuuidlocal'){const name=valueRequired(c,'mcuuidlocal Nama');return say(c,'Player: '+name.slice(0,50)+'\nOffline UUID: '+createHash('md5').update('OfflinePlayer:'+name).digest('hex'))}
 if(k==='checksum'){const s=valueRequired(c,'checksum pesan');return say(c,'SHA-256: '+createHash('sha256').update(s).digest('hex'))}
 throw Error('Fitur belum dipindahkan')
})}
