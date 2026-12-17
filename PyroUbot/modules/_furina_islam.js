export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { premiumSend } from './_furina_premium.js'
import { getFurinaData } from './_furina_datasets.js'
let prayers
const norm=s=>String(s||'').trim().toLocaleLowerCase('id').replace(/\s+/g,' ')
export async function doaHarian(ctx){
 if(!prayers)prayers=getFurinaData('doaharian')
 const q=norm(ctx.rawArgs)
 const say=s=>premiumSend(ctx,s,'premium')
 if(!q){
  return say('🤲 DOA HARIAN\n\n'+prayers.slice(0,35).map((x,i)=>`${i+1}. ${x.title}`).join('\n')+`\n\nKetik .${ctx.command||'doaharian'} <nomor/judul>`)
 }
 let item
 if(/^\d+$/.test(q)){item=prayers[Number(q)-1]}
 else item=prayers.find(x=>norm(x.title).includes(q))
 if(!item)return say(`Doa tidak ditemukan. Ketik .${ctx.command||'doaharian'} untuk melihat daftar.`)
 return say(`🤲 ${item.title}\n\n${item.arabic||'-'}\n\nLatin: ${item.latin||'-'}\n\nArti: ${item.translation||'-'}\n\nSumber: dataset FURINA V17`)
}
