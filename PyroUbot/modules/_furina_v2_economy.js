export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { runDB,getUser,rand,pick,args,numberArg,uid,money,reward,cooldown,requireEnergy,say } from './_furina_v2_core.js'
const MONSTERS={fightnaga:{name:'Naga',hp:70,atk:26,reward:500},fightkyubi:{name:'Kyubi',hp:85,atk:31,reward:600},fightphonix:{name:'Phoenix',hp:60,atk:25,reward:450},fightkucing:{name:'Kucing Raja',hp:40,atk:14,reward:230},fightgriffin:{name:'Griffin',hp:75,atk:28,reward:550},fightcentaur:{name:'Centaur',hp:55,atk:24,reward:400}}
const jobs={kerja:['Kasir','Penjual','Kurir','Pelayan'],taxy:['Supir taksi'],mulung:['Pemulung'],nyawit:['Petani sawit'],dapurmbg:['Koki dapur'],ngepet:['Penjelajah malam'],berdagang:['Pedagang'],bansos:['Petugas bantuan'],berkebon:['Pekebun'],polisi:['Polisi virtual']}
export async function economy(ctx,action){
 const out=await runDB(db=>{
 const u=getUser(db,ctx),q=args(ctx),amount=numberArg(ctx),today=Date.now()
 if(MONSTERS[action]){
  const m=MONSTERS[action];const e=requireEnergy(u,18);if(e)return e
  const damage=rand(u.attack,u.attack+30)+Math.floor(u.level/2);const dealt=Math.max(0,m.atk-u.defense)+rand(0,12)
  if(damage>=m.hp){reward(u,m.reward,40);return `🐉 Menang melawan ${m.name}! Serangan ${damage}, hadiah ${money(m.reward)} koin +40 EXP.`}
  u.hp=Math.max(0,u.hp-dealt);reward(u,rand(20,80),8);return `⚔️ Melawan ${m.name}. Damage kamu ${damage}/${m.hp}, dibalas ${dealt}. HP ${u.hp}/100. Hadiah hiburan kecil.`
 }
 if(jobs[action]){
  const cost=action==='polisi'?16:12;const e=requireEnergy(u,cost);if(e)return e
  const w=cooldown(u,action,5*60*1000);if(w){u.energy+=cost;return `⏳ Cooldown ${w} detik.`}
  let low=120,high=400
  if(action==='ngepet'){low=50;high=500}
  if(action==='polisi'){low=200;high=600}
  const earned=rand(low,high);reward(u,earned,16);u.job=pick(jobs[action]);return `🧰 ${u.job}: mendapatkan ${money(earned)} koin dan 16 EXP. Saldo ${money(u.cash)}, energi ${u.energy}.`
 }
 switch(action){
 case 'pinjol':{if(q.toLowerCase().startsWith('bayar')){if(!u.loan)return '✅ Pinjaman virtual sudah lunas.';const requested=Number(q.split(/\s+/)[1]||u.loan);if(!Number.isFinite(requested)||requested<=0)return 'Gunakan .pinjol bayar <jumlah>.';const n=Math.min(Math.floor(requested),u.loan,u.cash);if(n<=0)return 'Saldo kosong.';u.cash-=n;u.loan-=n;return `💳 Membayar pinjaman GAME ${money(n)} koin. Sisa ${money(u.loan)}.`}if(u.loan>0)return `📃 Pinjaman simulasi masih ${money(u.loan)} koin. Bayar dengan .pinjol bayar <nominal>.`;const n=amount||1000;if(n<100||n>5000)return 'Nominal pinjaman 100–5000 koin virtual.';u.loan=n;reward(u,n);return `💳 Pinjaman GAME ${money(n)} koin diterima. Bukan pinjaman uang nyata.`}
 case 'bayarpinjol':{if(!u.loan)return '✅ Tidak ada pinjaman.';const n=Math.min(u.loan,u.cash,amount||u.loan);if(n<=0)return 'Saldo kosong.';u.cash-=n;u.loan-=n;return `💳 Bayar ${money(n)}. Sisa utang ${money(u.loan)}.`}
 case 'istirahat':{const w=cooldown(u,'istirahat',60*1000);if(w)return `⏳ Istirahat berikutnya dalam ${w} detik.`;u.energy=Math.min(100,u.energy+40);return `🛏️ Istirahat selesai. Energi ${u.energy}/100.`}
 case 'rumahsakit':{const heal=Math.min(100-u.hp,60),cost=heal*3;if(!heal)return '💚 HP sudah penuh.';if(u.cash<cost)return `🏥 Butuh ${money(cost)} koin untuk pengobatan.`;u.cash-=cost;u.hp+=heal;return `🏥 HP pulih +${heal}, sekarang ${u.hp}/100. Biaya ${money(cost)}.`}
 case 'makan':{if(u.cash<80)return '🍽️ Butuh 80 koin.';u.cash-=80;u.energy=Math.min(100,u.energy+25);u.hp=Math.min(100,u.hp+8);return `🍛 Kenyang! HP ${u.hp}, energi ${u.energy}, saldo ${money(u.cash)}.`}
 case 'dailykerja':{const w=cooldown(u,'dailykerja',24*3600*1000);if(w)return `⏳ Klaim ulang dalam ${w} detik.`;reward(u,650,40);return `🎉 Bonus kerja harian +650 koin, +40 EXP.`}
 case 'rankkerja':{const rows=Object.entries(db.users).map(([id,x])=>({id,exp:x.level*1000+(x.exp||0)})).sort((a,b)=>b.exp-a.exp).slice(0,10);return `🏆 Peringkat kerja virtual:\n${rows.map((x,i)=>`${i+1}. ${x.id}: ${x.exp} poin`).join('\n')}`}
 case 'bankcek':return `🏦 Saldo tunai: ${money(u.cash)}\nTabungan: ${money(u.bank)}\nPinjaman virtual: ${money(u.loan)}\nInvestasi game: ${money(u.invest)}`
 case 'nabung':case 'banknabung':{const n=amount||u.cash;if(n<=0||u.cash<n)return '💸 Jumlah tabungan tidak valid atau uang kurang.';u.cash-=n;u.bank+=n;return `🏦 Menabung ${money(n)}. Bank ${money(u.bank)}; tunai ${money(u.cash)}.`}
 case 'tarik':case 'banktarik':{const n=amount||u.bank;if(n<=0||u.bank<n)return '💸 Tabungan tidak cukup.';u.bank-=n;u.cash+=n;return `🏧 Tarik ${money(n)}. Tunai ${money(u.cash)}.`}
 case 'invest':{const n=amount;if(n<=0||u.cash<n)return 'Gunakan .invest <nominal> (saldo virtual).';u.cash-=n;u.invest+=n;return `📈 Modal investasi game ${money(n)} koin. Total ${money(u.invest)}. (Bukan investasi nyata.)`}
 case 'richest':{const rows=Object.entries(db.users).map(([id,x])=>({id,amt:(x.cash||0)+(x.bank||0)})).sort((a,b)=>b.amt-a.amt).slice(0,10);return `💰 Top saldo virtual:\n${rows.map((x,i)=>`${i+1}. ${x.id}: ${money(x.amt)}`).join('\n')}`}
 case 'dungeon':{const e=requireEnergy(u,20);if(e)return e;const mob=pick(['Slime','Goblin','Golem','Troll']);const roll=rand(1,100)+u.attack-u.defense;if(roll<40){const n=rand(10,30);u.hp=Math.max(0,u.hp-n);return `🏰 ${mob} menyerang! −${n} HP. HP ${u.hp}.`};const n=rand(150,350);reward(u,n,35);u.inventory.crystal=(u.inventory.crystal||0)+1;return `🏰 Dungeon: kalahkan ${mob}, +${n} koin, +35 EXP, +1 crystal.`}
 case 'heal':{if(u.inventory.herb>0){u.inventory.herb--;u.hp=Math.min(100,u.hp+35);return `🌿 Ramuan dipakai. HP ${u.hp}.`};return `🌿 Kamu tak punya herb. Beli herb dari .blackshop.`}
 case 'blackshop':{const name=(q||'').toLowerCase();const goods={herb:150,armor:600,sword:700};if(!name)return `🏪 Toko game: ${Object.entries(goods).map(([n,c])=>`${n} ${c}`).join(' | ')}. Contoh .blackshop herb`;if(!goods[name])return 'Barang tidak dikenal.';if(u.cash<goods[name])return 'Uang kurang.';u.cash-=goods[name];if(name==='herb')u.inventory.herb=(u.inventory.herb||0)+1;else if(name==='armor')u.defense+=3;else u.attack+=3;return `🛒 Beli ${name}. ATK ${u.attack}, DEF ${u.defense}.`}
 case 'suapsipir':{if(u.criminal<1)return 'Kamu tidak sedang dalam tahanan simulasi.';if(u.cash<200)return 'Butuh 200 koin.';u.cash-=200;u.criminal=0;return '🚔 Kamu bebas dari tahanan simulasi.'}
 case 'kabur':{if(!u.criminal)return 'Kamu tidak sedang ditahan.';const win=rand(0,1);if(win){u.criminal=0;return '🏃 Berhasil kabur dalam mini-game.'};u.criminal+=1;return '🚨 Gagal kabur, masa tahanan virtual bertambah.'}
 case 'kriminal':return `🚓 Catatan kriminal RPG: ${u.criminal||0}\nKoin: ${money(u.cash)}\nSemua ini hanya simulasi game.`
 case 'setclass':{const types=['Petualang','Ksatria','Pemanah','Penyihir'];const c=q.toLowerCase();if(!c)return `🎭 Pilih kelas: ${types.join(', ')}`;const match=types.find(x=>x.toLowerCase()===c);if(!match)return 'Kelas tidak dikenal.';u.class=match;return `🎭 Kelas RPG dipilih: ${u.class}.`}
 case 'upgradestats':{const stat=q.toLowerCase()||'attack';if(!['attack','defense'].includes(stat))return 'Gunakan .upgradestats attack atau defense';const cost=500;if(u.cash<cost)return 'Butuh 500 koin.';u.cash-=cost;u[stat]+=2;return `⬆️ ${stat} +2. ATK ${u.attack}, DEF ${u.defense}`}
 case 'mystats':return `📊 Stats RPG\nLv: ${u.level} (${u.exp} EXP)\nClass: ${u.class}\nHP: ${u.hp}/100\nEnergi: ${u.energy}/100\nATK ${u.attack}, DEF ${u.defense}\nTunai ${money(u.cash)}, Bank ${money(u.bank)}`
 case 'klaimdagang':{const due=u.last.berdagang||0;if(!due)return 'Jalankan .berdagang terlebih dahulu.';if(Date.now()-due<60*1000)return 'Tunggu minimal 1 menit setelah berdagang.';const n=rand(80,260);reward(u,n,10);u.last.berdagang=0;return `🏪 Klaim penjualan +${money(n)} koin.`}
 case 'heist':case 'begal':case 'rampok2':{const w=cooldown(u,action,15*60*1000);if(w)return `⏳ Cooldown ${w} detik.`;if(rand(1,100)<=45){const n=rand(150,500);reward(u,n,10);return `🎮 Misi ${action} virtual berhasil +${n} koin.`};u.criminal=(u.criminal||0)+1;const fine=Math.min(u.cash,rand(50,200));u.cash-=fine;return `🚨 Misi simulasi gagal! Denda game ${fine} koin. Status kriminal ${u.criminal}.`}
 case 'raffle':{const w=cooldown(u,'raffle',60*60*1000);if(w)return `⏳ Undian virtual berikutnya dalam ${w} detik.`;const n=rand(10,200);reward(u,n,5);return `🎟️ Undian bonus gratis, hadiah ${n} koin virtual.`}
 case 'duel':{const e=requireEnergy(u,15);if(e)return e;const win=rand(0,1);if(win){reward(u,rand(120,260),30);return '⚔️ Duel latihan menang! +30 EXP dan koin.'};u.hp=Math.max(0,u.hp-15);return `⚔️ Duel latihan kalah, HP ${u.hp}/100.`}
 case 'petualang':{const e=requireEnergy(u,15);if(e)return e;const item=pick(['herb','crystal','wood']);u.inventory[item]=(u.inventory[item]||0)+1;reward(u,rand(40,180),15);return `🌲 Jelajah hutan mendapatkan ${item} dan uang.`}
 case 'inventory':return `🎒 Inventaris Furina:\n${Object.entries(u.inventory).filter(([,v])=>v>0).map(([k,v])=>`${k}: ${v}`).join('\n')||'Kosong'}`
 default:return `Aksi ${action} tidak ditemukan.`
 }
 })
 return say(ctx,out)
}
