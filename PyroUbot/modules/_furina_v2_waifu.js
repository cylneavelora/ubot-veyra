export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import {runDB, getUser, args, pick, rand, money, reward, cooldown, requireEnergy, uid, say, clean} from './_furina_v2_core.js'
const options=['Furina','Raiden Shogun','Hu Tao','Nahida','Yae Miko','Keqing','Ganyu','Kokomi','Ayaka','Shinobu','Asuna','Mikasa','Zero Two','Marin Kitagawa','Rem','Emilia']
const gifts={bunga:250, cokelat:450, boneka:800, cincin:2500}
export async function romance(ctx, action){
 const out=await runDB(db=>{
 const u=getUser(db,ctx), name=u.waifu||'belum ada',p=args(ctx)
 const married=()=>u.marriage?null:'💔 Kamu belum menikah. Coba .gachawaifu, .buycincin, lalu .marry.'
 switch(action){
 case 'gachawaifu':{const cost=300;if(u.cash<cost)return '💸 Uang kurang, perlu 300 koin.';u.cash-=cost;u.waifu=pick(options);if(u.marriage)u.marriage=null;u.affection=0;return `🎴 Gacha waifu: ${u.waifu}! (−300 koin)\nCincin: ${u.ring}, saldo ${money(u.cash)}`}
 case 'buycincin':if(u.cash<gifts.cincin)return '💍 Butuh 2.500 koin untuk cincin.';u.cash-=gifts.cincin;u.ring++;return `💍 Berhasil membeli cincin. Total ${u.ring}, saldo ${money(u.cash)}`
 case 'marry':if(!u.waifu)return 'Coba .gachawaifu terlebih dahulu.';if(u.marriage)return `Kamu sudah menikah dengan ${u.marriage}.`;if(!u.ring)return '💍 Beli cincin dulu (.buycincin).';u.ring--;u.marriage=u.waifu;u.affection=30;return `💒 Kamu menikah dengan ${u.marriage}! (simulasi RPG)`
 case 'mywaifu':return `💞 Waifu: ${name}\nPasangan: ${u.marriage||'belum menikah'}\n💗 Kasih sayang: ${u.affection}\n💰 Saldo: ${money(u.cash)}\n💍 Cincin: ${u.ring}`
 case 'waifujob':{if(married())return married();const w=cooldown(u,'waifujob',60*60*1000);if(w)return `⏳ Pekerjaan pasangan tersedia lagi ${w} detik.`;let n=rand(100,450);reward(u,n,15);return `💼 ${u.marriage} bekerja dan membawa ${n} koin. Saldo ${money(u.cash)}`}
 case 'uangsaku':{if(married())return married();const w=cooldown(u,'uangsaku',24*60*60*1000);if(w)return `⏳ Klaim berikutnya dalam ${w} detik.`;const n=rand(75,200);reward(u,n,5);return `💝 Uang saku ${n} koin dari ${u.marriage}.`}
 case 'cerai':if(married())return married();u.marriage=null;u.affection=0;return `💔 Hubungan selesai dalam simulasi. Waifu pilihanmu tetap ${name}.`
 case 'kencan':{if(married())return married();if(u.cash<250)return '💸 Butuh 250 koin untuk kencan.';const w=cooldown(u,'kencan',30*60*1000);if(w)return `⏳ Tunggu ${w} detik.`;u.cash-=250;u.affection+=rand(3,9);u.dating++;return `🌸 Kencan bersama ${u.marriage} berhasil! Cinta ${u.affection}, total kencan ${u.dating}.`}
 case 'belihadiah':{const item=p.toLowerCase()||'bunga';if(!gifts[item])return `🎁 Pilih: ${Object.entries(gifts).map(([k,v])=>`${k} (${v})`).join(', ')}`;if(u.cash<gifts[item])return '💸 Uang tidak cukup.';u.cash-=gifts[item];u.inventory[item]=(u.inventory[item]||0)+1;return `🎁 Beli ${item}! Sisa ${money(u.cash)} koin.`}
 case 'kasihhadiah':{if(married())return married();const item=p.toLowerCase()||'bunga';if(!u.inventory[item])return '🎁 Item tidak ada. Beli dengan .belihadiah.';u.inventory[item]--;const gain=gifts[item]?Math.ceil(gifts[item]/60):5;u.affection+=gain;return `💝 ${u.marriage} menerima ${item}. +${gain} cinta.`}
 case 'interaksi':{if(married())return married();const e=requireEnergy(u,4);if(e)return e;u.affection+=rand(1,3);return `🥰 ${pick(['Jalan-jalan','Ngobrol','Main game','Makan bersama'])} dengan ${u.marriage}. Cinta ${u.affection}.`}
 case 'lindungistri':{if(married())return married();if(u.cash<200)return '🛡️ Biaya penjagaan 200 koin.';u.cash-=200;u.affection+=4;return `🛡️ ${u.marriage} merasa aman. +4 cinta.`}
 case 'setpanggilan':if(!p)return '✍️ Contoh: .setpanggilan Beb';u.nickname=clean(p);return `💌 Panggilan pasangan: ${u.nickname}`
 case 'advcouple':{if(married())return married();const e=requireEnergy(u,20);if(e)return e;const loot=pick(['permata','kristal','bunga_langka','koin_kuno']);u.loot[loot]=(u.loot[loot]||0)+1;reward(u,rand(30,110),30);return `🧭 Petualangan bersama ${u.marriage} menemukan ${loot}. Tas: .tascouple`}
 case 'tascouple':return `🎒 Barang pasangan:\n${Object.entries(u.loot).filter(x=>x[1]>0).map(([k,v])=>`${k}: ${v}`).join('\n')||'Kosong'}\nHadiah: ${Object.entries(u.inventory).filter(x=>x[1]>0).map(([k,v])=>`${k}: ${v}`).join(', ')||'Kosong'}`
 case 'jualadv':{const item=p||Object.keys(u.loot).find(k=>u.loot[k]>0);if(!item||!u.loot[item])return '📦 Tidak ada barang yang dapat dijual. Cek .tascouple';u.loot[item]--;reward(u,rand(100,300));return `💰 Menjual ${item}. Saldo sekarang ${money(u.cash)}.`}
 case 'usepotion':{if(u.cash<180)return '🧪 Butuh 180 koin membeli potion.';u.cash-=180;u.energy=Math.min(100,u.energy+50);return `🧪 Energi menjadi ${u.energy}/100.`}
 case 'coupleduel':{if(married())return married();const e=requireEnergy(u,15);if(e)return e;const win=rand(0,1);if(win){reward(u,rand(100,250),20);return `⚔️ ${u.marriage} memenangkan duel simulasi! +uang & EXP.`}return `⚔️ ${u.marriage} kalah duel latihan. Coba lagi.`}
 default:return `Aksi ${action} belum didukung` }
 })
 return say(ctx,out)
}
