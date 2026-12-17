export const meta = { hidden: true, title: 'Internal', emoji: 'code' }
import fs from 'node:fs/promises'
import path from 'node:path'
const DATA_PATH=path.join(process.cwd(),'data','celine-rpg.json')
let cache=null, queue=Promise.resolve()
const initial=()=>({version:1,users:{}})
const rnd=(a,b)=>Math.floor(Math.random()*(b-a+1))+a
const number=n=>Number(n||0).toLocaleString('id-ID')
const defaultUser=()=>({money:1500,bank:0,exp:0,stamina:100,hp:100,level:1,wood:0,fish:0,stone:0,iron:0,fruit:0,meat:0,food:0,trash:0,diamond:0,pickaxe:1,bankLevel:1,quests:0,last:{},name:''})
async function load(){ if(cache)return cache;try{const raw=JSON.parse(await fs.readFile(DATA_PATH,'utf8'));cache=raw?.users ? raw : initial()}catch{cache=initial()}return cache}
async function save(){await fs.mkdir(path.dirname(DATA_PATH),{recursive:true}); const temp=DATA_PATH+'.tmp';await fs.writeFile(temp,JSON.stringify(cache,null,2),{mode:0o600});await fs.rename(temp,DATA_PATH)}
function fmtTime(ms){const s=Math.max(1,Math.ceil(ms/1000));return s<60?`${s} detik`:`${Math.ceil(s/60)} menit`}
function success(user,key,delay){const now=Date.now(),remain=Number(user.last[key]||0)+delay-now;if(remain>0) return `⏳ Tunggu ${fmtTime(remain)} untuk ${key} lagi.`;user.last[key]=now;return null}
function progress(user,xp){user.exp+=xp;user.level=1+Math.floor(user.exp/1500)}
function reward(user,items,exp){for(const [k,v] of Object.entries(items))user[k]=(user[k]||0)+v;progress(user,exp);return Object.entries(items).map(([k,v])=>`${k} +${number(v)}`).join(', ')+`, EXP +${number(exp)}`}
function canWork(user,energy){if(user.stamina<energy)return '😴 Stamina kurang. Coba .heal atau .eat.';user.stamina-=energy;return null}
const labor={work:{energy:15,delay:60000,cash:[100,400],xp:[20,70]},fish:{energy:12,delay:60000,items:{fish:[1,4]},xp:[15,50]},mine:{energy:20,delay:90000,items:{stone:[2,7],iron:[0,2]},xp:[30,90]},wood:{energy:12,delay:60000,items:{wood:[2,6]},xp:[20,55]},garden:{energy:10,delay:60000,items:{fruit:[1,5]},xp:[15,50]},hunt:{energy:20,delay:120000,items:{meat:[1,4]},xp:[40,90]},scavenge:{energy:10,delay:40000,items:{trash:[2,9]},xp:[10,30]},trade:{energy:12,delay:90000,cash:[180,500],xp:[25,65]},adventure:{energy:25,delay:120000,cash:[250,650],items:{diamond:[0,1]},xp:[50,100]},dungeon:{energy:35,delay:180000,cash:[350,1000],items:{diamond:[0,2]},xp:[90,150]},liveyt:{energy:8,delay:60000,cash:[80,400],xp:[15,40]},liveig:{energy:8,delay:60000,cash:[80,400],xp:[15,40]},livetiktok:{energy:8,delay:60000,cash:[80,400],xp:[15,40]},warnet:{energy:8,delay:60000,cash:[60,300],xp:[15,35]},play:{energy:6,delay:30000,cash:[20,150],xp:[10,25]}}
const prices={food:120,fruit:90,wood:60,stone:50,fish:125,meat:190,pickaxe:800,iron:210,diamond:1600}
export async function perform(ctx,action,label){
 const op=async()=>{
  const db=await load();const id=String(ctx.self?.id||ctx.msg?.sender?.id||'')
  if(!id || ctx.msg?.chat?.id==null)throw Error('Akun atau chat Telegram tidak ditemukan')
  const user=db.users[id] ||= defaultUser()
  user.last ||= {}; const arg=String(ctx.rawArgs||'').trim(),parts=arg.split(/\s+/).filter(Boolean)
  const give=async text=>ctx.client.sendText(ctx.msg.chat.id,text,{replyTo:ctx.msg.id})
  let output=''
  if(action==='profile'||action==='inventory'||action==='bank'||action==='rank'||action==='rpgstatus'){
   output=`🎮 RPG ${action.toUpperCase()}\nAkun: ${ctx.self?.username||id}\nLevel: ${user.level}\nEXP: ${number(user.exp)}\nUang: ${number(user.money)}\nBank: ${number(user.bank)}\nHP: ${user.hp}/100\nStamina: ${user.stamina}/100\n🎒 Kayu ${user.wood}, Ikan ${user.fish}, Batu ${user.stone}, Besi ${user.iron}, Buah ${user.fruit}, Daging ${user.meat}, Makanan ${user.food}, Berlian ${user.diamond}`
  }else if(action==='cooldown'){
   const open=Object.entries(user.last||{}).filter(([k,v])=>Number(v)+60000>Date.now()).map(([k,v])=>`${k}: ${fmtTime(Number(v)+60000-Date.now())}`)
   output=open.length?`Cooldown:\n${open.join('\n')}`:'Semua aktivitas siap.'
  }else if(action==='leaderboard'){
   const rows=Object.entries(db.users).sort((a,b)=>Number(b[1].exp||0)-Number(a[1].exp||0)).slice(0,10)
   output='🏆 Top pemain RPG\n'+rows.map(([a,u],i)=>`${i+1}. ${a===id?(ctx.self.username||a):a} · Lv ${u.level||1} · EXP ${number(u.exp)}`).join('\n')
  }else if(action==='shop'){
   output='🛒 Toko RPG (uang game)\n'+Object.entries(prices).map(([k,v])=>`${k}: ${number(v)}`).join('\n')+'\nGunakan .buy <item> <jumlah> dan .sell <item> <jumlah>'
  }else if(['buy','sell'].includes(action)){
   const item=(parts[0]||'').toLowerCase(),count=Number(parts[1]||1)
   if(!Object.hasOwn(prices,item))output='Item tidak ada. Cek .shop.'
   else if(!Number.isSafeInteger(count)||count<1||count>1000)output='Jumlah harus bilangan 1–1000.'
   else{const total=prices[item]*count;if(action==='buy'){
     if(user.money<total)output='Uang belum cukup.';else{user.money-=total;user[item]=(user[item]||0)+count;output=`✅ Beli ${count} ${item} seharga ${number(total)}`}
    }else{if((user[item]||0)<count)output='Stok item tidak cukup.';else{user[item]-=count;user.money+=Math.floor(total*.65);output=`✅ Jual ${count} ${item} seharga ${number(Math.floor(total*.65))}`}}}
  }else if(['deposit','withdraw'].includes(action)){
   const count=parts[0]==='all'?(action==='deposit'?user.money:user.bank):Number(parts[0]);
   if(!Number.isSafeInteger(count)||count<1)output=`Contoh: .${label} 500 atau .${label} all`;
   else if(action==='deposit') {if(count>user.money)output='Uang tidak cukup.';else{user.money-=count;user.bank+=count;output=`🏦 Deposit ${number(count)} berhasil.`}}
   else{if(count>user.bank)output='Saldo bank tidak cukup.';else{user.bank-=count;user.money+=count;output=`🏦 Tarik ${number(count)} berhasil.`}}
  }else if(action==='claim'||action==='reward'||action==='bansos'){
   const delay=action==='claim'?86400000:action==='reward'?21600000:43200000
   const err=success(user,action,delay)
   if(err)output=err;else{const coin=rnd(250,850),xp=rnd(70,180);output='🎁 '+label+' berhasil. '+reward(user,{money:coin},xp)}
  }else if(action==='heal'||action==='eat'||action==='warteg'){
   if(action==='heal'){const wait=success(user,'heal',30000);if(wait)output=wait;else{user.stamina=Math.min(100,user.stamina+50);user.hp=Math.min(100,user.hp+40);output='❤️ Dipulihkan: +40 HP, +50 stamina.'}}
   else if(user.food>0){user.food--;user.stamina=Math.min(100,user.stamina+30);output='🍲 Makan satu porsi. Stamina +30.'}
   else if(user.money>=150){user.money-=150;user.stamina=Math.min(100,user.stamina+30);output='🍽️ Makan di warteg. Bayar 150 uang game, stamina +30.'}
   else output='Belum punya makanan atau uang. Beli makanan di .shop.'
  }else if(action==='upgradeatm'){
   const price=user.bankLevel*3000;if(user.money<price)output=`Upgrade ATM perlu ${number(price)} uang game.`;else{user.money-=price;user.bankLevel++;output=`ATM naik ke level ${user.bankLevel}.`}
  }else if(action==='craft'){
   if(user.wood<3||user.iron<2)output='Perlu 3 kayu + 2 besi untuk craft 1 pickaxe.';else{user.wood-=3;user.iron-=2;user.pickaxe++;output='🔧 Berhasil craft pickaxe.'}
  }else if(action==='cook'){
   if(user.meat<1||user.wood<1)output='Perlu 1 daging + 1 kayu untuk memasak.';else{user.meat--;user.wood--;user.food+=2;output='🍜 Memasak menghasilkan 2 makanan.'}
  }else if(action==='quest'){
   const goal=50+(user.quests||0)*25;if(user.exp<goal)output=`Quest berikut butuh EXP ${goal}. EXP kamu ${user.exp}.`;
   else{user.quests++;output='✅ Quest selesai! '+reward(user,{money:150+(user.quests*50)},80)}
  }else if(action==='fruit'){
   if(user.fruit<1)output='Belum ada buah. Gunakan .berkebon.';else{user.fruit--;user.stamina=Math.min(100,user.stamina+12);output='🍎 Makan buah. Stamina +12.'}
  }else if(action==='open'){
   if(user.diamond<1)output='Butuh 1 berlian (hasil mining/adventure/dungeon).';else{user.diamond--;output='💎 Peti terbuka! '+reward(user,{money:rnd(200,800)},rnd(40,120))}
  }else if(action==='kandang'){
   output=`🐾 Kandangmu belum punya hewan. Petualangan/hunt menghasilkan item berburu untuk crafting.\nDaging: ${user.meat}`
  }else if(action==='guild'){
   output='🛡️ Guild Telegram: main bersama di grup dan bandingkan EXP melalui .leaderboard. Tidak ada guild WhatsApp yang dipindahkan otomatis.'
  }else if(action==='transfer'){
   output='Transfer uang game antar akun belum diaktifkan agar tidak salah tujuan. Gunakan .deposit untuk menyimpan saldo sendiri.'
  }else if(labor[action]){
   const opt=labor[action]
   if(action==='mine' && user.pickaxe<1)output='Butuh pickaxe. Beli di .shop.'
   else if(user.stamina<opt.energy)output=`Stamina kurang (perlu ${opt.energy}). Pakai .heal atau .eat.`
   else {const cooldown=success(user,label,opt.delay);if(cooldown)output=cooldown;else{
    user.stamina-=opt.energy;const items={};if(opt.cash)items.money=rnd(...opt.cash)
    for(const [key,rng] of Object.entries(opt.items||{}))items[key]=rnd(...rng)
    output=`🎯 ${label} berhasil!\n${reward(user,items,rnd(...opt.xp))}\nStamina -${opt.energy}`
   }}
  } else output=`Fitur ${label} belum memiliki aksi RPG tersendiri.`
  await save()
  return give(output)
 }
 const job=queue.then(op,op);queue=job.then(()=>{},()=>{});return job
}
