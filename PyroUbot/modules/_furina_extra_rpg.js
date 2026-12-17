export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
// Telegram-native FURINA expansions. Virtual game ONLY; shares the FURINA v2 save file.
import {runDB,getUser,rand,pick,args,money,cooldown,requireEnergy,reward} from './_furina_v2_core.js'
import { premiumSend } from './_furina_premium.js'
const PRICE={batu:12,besi:45,emas:120,ikan:35,sampah:5,kayu:18,ramuan:75}
const names=Object.keys(PRICE)
const n=x=>Number.isSafeInteger(Number(x))&&Number(x)>0?Math.min(1000,Number(x)):0
const owned=(u,item)=>Math.max(0,Math.floor(Number(u.inventory[item]||0)))
const give=(u,item,count)=>{u.inventory[item]=owned(u,item)+count}
const take=(u,item,count)=>{if(owned(u,item)<count)return false;u.inventory[item]-=count;return true}
const formatInv=u=>names.filter(k=>owned(u,k)).map(k=>`• ${k}: ${owned(u,k)}`).join('\n') || '(kosong)'
export async function extraRpg(ctx,action){
 const v=args(ctx).toLowerCase().trim(), [item='',qtyRaw='1']=v.split(/\s+/),qty=n(qtyRaw)
 const out=await runDB(db=>{
 const u=getUser(db,ctx),inv=u.inventory;u.last||={};u.energy=Number(u.energy??100);u.hp=Number(u.hp??100);
 u.cash=Number(u.cash??0);u.bank=Number(u.bank??0);
 switch(action){
 case 'gali': {
  const wait=cooldown(u,'gali_furina',25_000);if(wait)return `⏳ Tunggu ${wait} detik untuk menggali lagi.`
  const cost=requireEnergy(u,8);if(cost){delete u.last.gali_furina;return cost}
  const material=pick(['batu','batu','batu','besi','emas']);const amount=rand(1,3)+Math.floor(Number(u.pickaxeLevel||0)/2)
  give(u,material,amount);reward(u,0,rand(2,7));return `⛏️ Kamu menggali dan mendapatkan ${amount} ${material}.\nEnergi tersisa ${u.energy}.`
 }
 case 'pickaxe':case 'fishingrod':case 'sword':case 'armor': {
  const config={pickaxe:['pickaxeLevel','Beliung'],fishingrod:['rodLevel','Pancing'],sword:['swordLevel','Pedang'],armor:['armorLevel','Armor']}[action]
  const [field,title]=config,level=Math.max(0,Number(u[field]||0)),price=400*(level+1)
  if(v!=='upgrade'&&v!=='beli')return `🛠️ ${title} level ${level}/5.\nUpgrade: .${ctx.command} upgrade (${money(price)} koin)`
  if(level>=5)return 'Peralatan sudah di level maksimal (5).'
  if(u.cash<price)return `Koin kurang, butuh ${money(price)}.`
  u.cash-=price;u[field]=level+1
  if(action==='sword')u.attack=Number(u.attack||12)+3
  if(action==='armor')u.defense=Number(u.defense||5)+3
  return `✅ ${title} naik ke level ${u[field]}! Saldo ${money(u.cash)} koin.`
 }
 case 'levelinfo':return `📊 Level ${u.level||1} | EXP ${u.exp||0}/${(u.level||1)*100}\n❤️ HP ${u.hp} | ⚡ Energi ${u.energy}\n⚔️ Serang ${u.attack||12} | 🛡️ Tahan ${u.defense||5}\n💰 ${money(u.cash)} koin\n🎒 ${formatInv(u)}`
 case 'crafting':{
  if(!v||v==='list')return '🔧 Crafting: ramuan = 2 kayu + 1 besi.\nGunakan .'+ctx.command+' ramuan'
  if(v!=='ramuan')return 'Barang yang bisa dibuat saat ini: ramuan.'
  if(owned(u,'kayu')<2||owned(u,'besi')<1)return 'Butuh 2 kayu dan 1 besi.'
  take(u,'kayu',2);take(u,'besi',1);give(u,'ramuan',1)
  return '🧪 Berhasil membuat satu ramuan. Gunakan .usepotion pada paket FURINA.'
 }
 case 'pasar':return '🏪 PASAR FURINA (koin virtual)\n'+Object.entries(PRICE).map(([k,p])=>`${k}: ${money(p)} koin`).join('\n')+'\n\nBeli: .belibarang <nama> <jumlah>\nJual: .jual <nama> <jumlah>'
 case 'jual':case 'belibarang':{
  if(!names.includes(item)||!qty)return `Contoh: .${ctx.command} batu 2\nDaftar harga: .pasar`
  const amount=PRICE[item]*qty
  if(action==='jual'){
   if(!take(u,item,qty))return `${item} milikmu tidak cukup (${owned(u,item)}).`
   u.cash+=amount;return `✅ ${qty} ${item} terjual +${money(amount)} koin. Saldo ${money(u.cash)}.`
  }
  if(u.cash<amount)return 'Koin tidak cukup.'
  u.cash-=amount;give(u,item,qty);return `✅ Membeli ${qty} ${item}. Saldo ${money(u.cash)}.`
 }
 case 'sampah':{
  const t=cooldown(u,'sampahFurina',15000);if(t)return `⏳ Tunggu ${t} detik.`
  const missing=requireEnergy(u,4);if(missing){delete u.last.sampahFurina;return missing}
  const item=pick(['sampah','sampah','kayu','besi']);const count=rand(1,3);give(u,item,count)
  return `♻️ Menemukan ${count} ${item}. Bisa dijual di .pasar!`
 }
 case 'bonus':{
  const t=cooldown(u,'bonusFurina',24*3600*1000);if(t)return `🎁 Bonus berikutnya dalam ${Math.ceil(t/3600)} jam.`
  const amount=rand(300,900);reward(u,amount,10);return `🎁 Bonus harian ${money(amount)} koin!`
 }
 case 'gajian':{
  const t=cooldown(u,'gajianFurina',6*3600*1000);if(t)return `⏳ Gajian lagi dalam ${Math.ceil(t/60)} menit.`
  const base=(u.job?1200:500)+rand(0,500);reward(u,base,20);return `💼 Gajian virtual +${money(base)} koin. ${u.job?'Pekerjaan: '+u.job:'Belum punya pekerjaan.'}`
 }
 case 'hero':return `🦸 HERO FURINA\nNama: ${u.nickname||'Petualang'}\nKelas: ${u.class||'Petualang'}\nLevel ${u.level||1}\nSerang ${u.attack||12} · Tahan ${u.defense||5} · HP ${u.hp}`
 case 'attack':{
  const t=cooldown(u,'attackFurina',12000);if(t)return `⏳ Serang lagi setelah ${t} detik.`
  const missing=requireEnergy(u,12);if(missing){delete u.last.attackFurina;return missing}
  if(u.hp<=5)return '❤️ HP terlalu rendah. Gunakan .rumahsakit atau .heal dari fitur FURINA.'
  const mob=pick(['Slime','Serigala Hutan','Goblin','Orc']);const dmg=rand(5,25)+Math.floor((u.attack||12)/4),hurt=rand(1,13)
  u.hp=Math.max(1,u.hp-hurt);const prize=rand(50,140)+dmg*2;reward(u,prize,rand(4,12))
  return `⚔️ Melawan ${mob}!\nDamage ${dmg} · Terkena ${hurt}\n+${money(prize)} koin\nHP sekarang ${u.hp}`
 }
 case 'upgrade':{
  const stat=item||'attack';if(!['attack','defense'].includes(stat))return 'Gunakan .'+ctx.command+' attack/defense'
  const current=Number(u[stat]||0),price=250+current*35
  if(u.cash<price)return `Perlu ${money(price)} koin untuk menaikkan ${stat}.`
  u.cash-=price;u[stat]=current+1;return `✅ ${stat} naik menjadi ${u[stat]}. Saldo ${money(u.cash)}`
 }
 case 'kolam':return `🎣 Kolam ikan virtual\nIkan tersimpan: ${owned(u,'ikan')}\nPancing level: ${u.rodLevel||0}\nGunakan .mancing lalu .jual ikan <jumlah>.`
 case 'maling':{
  const t=cooldown(u,'malingFurina',60_000);if(t)return `⏳ Aksi game berikutnya dalam ${t} detik.`
  const need=requireEnergy(u,15);if(need){delete u.last.malingFurina;return need}
  if(rand(0,2)===0){const fine=Math.min(u.cash,rand(200,450));u.cash-=fine;return `🚨 Dalam cerita RPG kamu tertangkap. Denda virtual ${money(fine)} koin.`}
  const rewardCash=rand(80,350);reward(u,rewardCash,7);return `🕵️ Misi stealth RPG berhasil. +${money(rewardCash)} koin virtual.`
 }
 case 'deposit': {
  const amount=n(item)
  if(!amount)return 'Contoh: .'+ctx.command+' 100 (simpan koin virtual ke bank FURINA)'
  if(u.cash<amount)return 'Koin tunai tidak cukup.'
  u.cash-=amount;u.bank+=amount;return `🏦 Disimpan ${money(amount)} koin. Bank: ${money(u.bank)}.`
 }
 case 'hutang':{
  u.debt=Math.max(0,Number(u.debt||0))
  if(!v)return `💳 Hutang RPG: ${money(u.debt)} koin.\n.${ctx.command} pinjam 100 / bayar 100 (maks 3000)`
  const [act,quantity]=v.split(/\s+/),amount=n(quantity)
  if(!amount)return 'Isi nominal antara 1–1000.'
  if(act==='pinjam'){
   if(u.debt+amount>3000)return 'Batas hutang virtual 3000 koin.'
   u.debt+=amount;u.cash+=amount;return `💳 Pinjam ${money(amount)} koin virtual. Total hutang ${money(u.debt)}.`
  }
  if(act==='bayar'){
   if(u.cash<amount||u.debt<amount)return 'Saldo atau nominal hutang tidak mencukupi.'
   u.cash-=amount;u.debt-=amount;return `✅ Bayar ${money(amount)}. Sisa hutang ${money(u.debt)}.`
  }
  return 'Gunakan pinjam / bayar.'
 }
 default:throw new Error('Aksi RPG belum terimplementasi')
 }
 });return premiumSend(ctx,out,'shop')
}
