export const meta={hidden:true}
import {runDB,getUser,args,pick,rand,money,reward,cooldown,requireEnergy,uid,say} from './_furina_v2_core.js'
const choices=['Petarung','Penyihir','Pemanah','Penjelajah']
const stamp = () => Date.now()
const tidy = x => String(x??'').trim().slice(0,55)
const sum = u => Math.max(0,Math.floor(Number(u.cash||0)))+Math.max(0,Math.floor(Number(u.bank||0)))
const rank = db => Object.entries(db.users||{}).filter(([,u])=>u && typeof u==='object').map(([id,u])=>({id,amount:sum(u)})).sort((a,b)=>b.amount-a.amount).slice(0,10)
const body = (u) => {u.duel ||= null; return u}
export async function rpgPlus(ctx,action){
 const q=args(ctx),input=tidy(q).toLowerCase()
 const out=await runDB(db=>{
  const u=body(getUser(db,ctx));u.last||={};u.inventory||={};u.duelPower=Number(u.duelPower||1)
  const energy=(n)=>requireEnergy(u,n)
  const delay=(key,ms)=>cooldown(u,key,ms)
  const duel=u.duel&&typeof u.duel==='object'?u.duel:null
  const gain=(cash,exp=0)=>{reward(u,cash,exp);return `${money(cash)} koin dan ${exp} EXP`}
  switch(action){
   case 'topkekayaan':case 'top10':{
    const rows=rank(db),mine=rank(db).findIndex(x=>x.id===uid(ctx))+1
    return '🏆 TOP KEKAYAAN FURINA (game virtual)\n'+rows.map((x,i)=>`${i+1}. ${x.id===uid(ctx)?'Kamu':`Pemain ${x.id.slice(-4)}`} — ${money(x.amount)}`).join('\n')+`\nPeringkatmu: ${mine||'di luar 10 besar'}`
   }
   case 'cekkekayaan':return `💰 KEKAYAAN RPG\nTunai: ${money(u.cash)}\nBank: ${money(u.bank)}\nTotal: ${money(sum(u))}\nLevel: ${u.level||1}`
   case 'pilihclass':{
    if(!input)return `🧭 Pilih kelas: ${choices.join(', ')}\nContoh: .pilihclass Petarung`
    const name=choices.find(x=>x.toLowerCase()===input)
    if(!name)return `Kelas tidak dikenal. Pilih: ${choices.join(', ')}`
    if(u.level>5 && u.class!==name){if(u.cash<1000)return 'Ubah kelas setelah level 5 memerlukan 1.000 koin.';u.cash-=1000}
    u.class=name;return `✅ Kelasmu sekarang ${name}.`
   }
   case 'tantang':{
    if(duel?.hp>0)return '⚔️ Masih ada duel aktif. Gunakan .lawan, .skill, .defend, atau .ult.'
    const wait=delay('tantangFurina',12000);if(wait)return `Tantangan berikutnya dalam ${wait} detik.`
    const foe=pick(['Ksatria Bayangan','Golem Batu','Pendekar Awan','Prajurit Es','Serigala Api'])
    u.duel={enemy:foe,hp:Math.min(120,50+Number(u.level||1)*4),guard:false,turn:0}
    return `⚔️ Duel melawan ${foe}! HP musuh ${u.duel.hp}.\n.lawan — serang, .skill — jurus, .defend — bertahan, .ult — serangan akhir (butuh energi)`
   }
   case 'upgradeduel':{
    const lv=Math.max(1,Math.floor(u.duelPower)),cost=lv*300
    if(lv>=15)return '⚔️ Level duel sudah maksimal (15).'
    if(u.cash<cost)return `Perlu ${money(cost)} koin untuk upgrade dari level ${lv}.`
    u.cash-=cost;u.duelPower=lv+1;return `⚔️ Kekuatan duel menjadi ${u.duelPower}/15. Saldo ${money(u.cash)}.`
   }
   case 'lawan':case 'skill':case 'defend':case 'ult':{
    if(!duel || duel.hp<=0)return 'Belum ada duel. Mulai dengan .tantang'
    if(action==='ult' && u.energy<24)return 'Energi minimal 24 diperlukan untuk .ult'
    if(action==='skill' && u.energy<8)return 'Energi minimal 8 diperlukan untuk .skill'
    if(action==='ult')u.energy-=24; else if(action==='skill')u.energy-=8
    if(action==='defend')u.duel.guard=true
    const base=action==='defend'?0:action==='ult'?rand(35,45):action==='skill'?rand(18,28):rand(7,18)
    const hit=base+(action==='defend'?0:u.duelPower*2)
    u.duel.hp=Math.max(0,u.duel.hp-hit);u.duel.turn++
    if(!u.duel.hp){u.duel=null;return `🏆 Kamu mengalahkan ${duel.enemy} setelah ${duel.turn} giliran! Mendapat ${gain(rand(120,320),30)}.`}
    const incoming=rand(8,23);const loss=action==='defend'?Math.ceil(incoming/3):incoming
    u.hp=Math.max(0,u.hp-loss)
    if(u.hp===0){u.duel=null;u.hp=20;return `💀 Kamu kalah dari ${duel.enemy}. HP dipulihkan ke 20. Coba lagi.`}
    return `${action==='defend'?'🛡️ Bertahan':`⚔️ Serangan ${hit}`}. Musuh ${duel.enemy}: ${duel.hp} HP.\nKamu terkena ${loss} damage. HP ${u.hp}/100, energi ${u.energy}/100.`
   }
   case 'perangnaga':case 'perangcentaur':{
    const wait=delay(action,180000);if(wait)return `⏳ Boss ${action} tersedia dalam ${wait} detik.`
    const e=energy(22);if(e){delete u.last[action];return e}
    const boss=action==='perangnaga'?'Naga Gunung':'Centaur Hutan'
    const power=Math.max(1,Number(u.attack||12))+u.duelPower*5+rand(1,35),need=action==='perangnaga'?37:27
    if(power>=need)return `🐉 ${boss} dikalahkan! Mendapat ${gain(rand(300,550),40)}.`
    u.hp=Math.max(10,u.hp-rand(8,24));return `⚔️ ${boss} terlalu kuat. Kamu berhasil kabur dengan HP ${u.hp}. Latih kekuatan dengan .upgradeduel.`
   }
   case 'balapan':{
    const w=delay('balapanFurina',60_000);if(w)return `Balapan berikutnya dalam ${w} detik.`
    const e=energy(7);if(e){delete u.last.balapanFurina;return e}
    const pos=rand(1,6);return pos===1?`🏁 Juara 1! Mendapat ${gain(170,15)}.`:pos<=3?`🏁 Posisi ${pos}. Mendapat ${gain(65,5)}.`:`🏁 Posisi ${pos}, belum menang. Coba lagi nanti.`
   }
   case 'lotre':{
    const w=delay('lotreFurina',900_000);if(w)return `Tiket lotre gratis berikutnya dalam ${w} detik.`
    const n=rand(0,99),t=rand(0,99)
    return n===t?`🎟️ Angka ${n} cocok! Hadiah virtual ${gain(700,20)}.`:`🎟️ Nomor tiket ${n}, nomor undian ${t}. Belum menang. Tanpa taruhan uang nyata.`
   }
   case 'ojek':{
    const w=delay('ojekFurina',5*60_000);if(w)return `⏳ Tunggu ${w} detik sebelum menerima penumpang.`
    const e=energy(10);if(e){delete u.last.ojekFurina;return e}
    return `🛵 Antar penumpang sukses! Upah ${gain(rand(90,220),12)}.`
   }
   case 'collect':{
    const w=delay('collectFurina',30*60_000);if(w)return `⏳ Klaim kiriman berikutnya dalam ${w} detik.`
    const item=pick(['kayu','batu','ikan']);u.inventory[item]=(Number(u.inventory[item]||0))+rand(1,3)
    return `🎁 Kiriman hadiah harian: ${item}. Inventaris ${item} = ${u.inventory[item]}.`
   }
   default: return `Aksi ${action} tidak tersedia.`
  }
 })
 return say(ctx,out)
}
