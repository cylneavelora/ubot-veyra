import {guard,say,text,pick,transact,getUser,gain,who} from './_hosh_core.js'
export const meta={hidden:true,emoji:'premium'}
const RECIPE={sword:{iron:3,wood:2},shield:{iron:4,leather:2},helmet:{iron:2,leather:1},armor:{iron:5,leather:3},axe:{iron:2,wood:3},bow:{wood:4,leather:1},potion:{food:2,stone:1}}
const JOBS={work:[10,120,60000],ngojek:[8,140,90000],beg:[2,25,60000],crime:[15,220,180000],woodcut:[9,80,60000],berladang:[10,100,90000],fishing:[8,90,60000],garden:[6,75,60000],expedition:[18,240,180000],treasure:[14,200,180000],meditation:[0,0,30000],hourly:[0,300,3600000],weekly:[0,1800,604800000],daily:[0,550,86400000]}
const info=p=>`Saldo: ${p.coin} koin | Energi: ${p.energy}/100 | EXP: ${p.exp}\nMaterial: ${Object.entries(p.materials).filter(([,n])=>n>0).map(([k,v])=>k+':'+v).join(', ')||'-'}\nItem: ${Object.entries(p.items).filter(([,n])=>n>0).map(([k,v])=>k+':'+v).join(', ')||'-'}`
function requireCount(p,key,n){if((p.materials[key]||0)<n)throw Error('Material '+key+' kurang: butuh '+n)}
export function runRPG(c,k){return guard(c,async()=>{
 const a=text(c).split(/\s+/).filter(Boolean)
 const result=transact(db=>{
 const p=getUser(db,c);let msg=''
 if(k in JOBS){const [cost,reward,cool]=JOBS[k];
  if(k==='meditation'){gain(p,0,0,cool,k);p.energy=Math.min(100,p.energy+30);return 'Meditasi selesai! Energi +30.\n'+info(p)}
  gain(p,cost,reward,cool,k)
  const extras={woodcut:'wood',berladang:'food',fishing:'fish',garden:'food',expedition:'stone',treasure:'gold'}
  if(extras[k])p.materials[extras[k]]=(p.materials[extras[k]]||0)+pick([1,2,3]);
  if(k==='crime'&&Math.random()<0.25){p.coin=Math.max(0,p.coin-120);msg='Kamu tertangkap dalam simulasi game, kena denda 120 koin.\n'}
  return msg+k+' selesai! +'+reward+' koin.\n'+info(p)
 }
 if(k==='stamina'){if(p.coin<120)throw Error('Butuh 120 koin');p.coin-=120;p.energy=Math.min(100,p.energy+25);return info(p)}
 if(k==='blacksmith'||k==='alchemy'||k==='craft'){const name=(a[0]||'').toLowerCase();const recipe=RECIPE[name];if(!recipe)return 'Resep: '+Object.entries(RECIPE).map(([n,mat])=>n+' ('+Object.entries(mat).map(([v,z])=>v+':'+z).join(',')+')').join('\n');for(const [mat,n]of Object.entries(recipe))requireCount(p,mat,n);for(const [mat,n]of Object.entries(recipe))p.materials[mat]-=n;p.items[name]=(p.items[name]||0)+1;p.exp+=50;return 'Berhasil membuat '+name+'.\n'+info(p)}
 if(k==='sellall'){let total=0;const price={wood:20,stone:15,fish:45,food:30,gold:120,iron:60,leather:50};for(const [mat,pr]of Object.entries(price)){const n=p.materials[mat]||0;total+=n*pr;p.materials[mat]=0}p.coin+=total;return 'Material dijual +'+total+' koin.\n'+info(p)}
 if(k==='use'){const name=(a[0]||'').toLowerCase();if(!name)return 'Item dimiliki: '+Object.entries(p.items).map(([n,x])=>n+':'+x).join(', ');if(!p.items[name])throw Error('Item tidak dimiliki');if(name==='potion'){p.items[name]--;p.energy=Math.min(100,p.energy+40);return 'Potion dipakai!\n'+info(p)}return 'Item '+name+' disimpan sebagai perlengkapan game. Item tidak dikonsumsi.'}
 if(k==='merchant'){const n=(a[0]||'').toLowerCase();const price={wood:30,iron:80,stone:25,food:50,leather:65,gold:180};if(!n)return 'Toko material: '+Object.entries(price).map(([k,v])=>k+' '+v+' koin').join(', ')+'\nContoh: .merchant iron 2';const qty=Number(a[1]||1);if(!Number.isSafeInteger(qty)||qty<1||qty>30||!price[n])throw Error('Nama material/jumlah salah');if(p.coin<qty*price[n])throw Error('Saldo kurang');p.coin-=qty*price[n];p.materials[n]=(p.materials[n]||0)+qty;return 'Beli '+qty+' '+n+'.\n'+info(p)}
 if(k==='enchant'){const name=(a[0]||'');if(!p.items[name])throw Error('Perlu item yang dimiliki, contoh .enchant sword');if(p.coin<350||p.energy<12)throw Error('Butuh 350 koin dan 12 energi');p.coin-=350;p.energy-=12;p.items[name+'+1']=(p.items[name+'+1']||0)+1;p.items[name]--;return 'Enchant '+name+' +1 berhasil.\n'+info(p)}
 if(k==='training'){gain(p,12,0,30000,k);p.exp+=100;return 'Latihan +100 EXP.\n'+info(p)}
 if(k==='arena'||k==='boss'||k==='dungeon'||k==='challenge'){const need=k==='boss'?45:k==='dungeon'?25:12;const power=10+Math.floor(p.exp/100)+Object.keys(p.items).length*4;if(p.energy<need)throw Error('Energi kurang, butuh '+need);gain(p,need,0,35000,k);const odds=0.45+Math.min(0.4,power/200);const win=Math.random()<odds;p.stats[win?'wins':'losses']++;const bonus=win?(k==='boss'?600:k==='dungeon'?340:180):20;p.coin+=bonus;p.exp+=win?150:20;return (win?'🏆 MENANG':'⚔️ KALAH')+' dalam '+k+'! +'+bonus+' koin.\n'+info(p)}
 if(k==='coinflip'){const guess=(a[0]||'').toLowerCase();const wager=Number(a[1]||100);if(!['angka','gambar'].includes(guess)||!Number.isSafeInteger(wager)||wager<1||wager>2000)throw Error('Contoh: .coinflip angka 100');if(p.coin<wager)throw Error('Saldo tidak cukup');const outcome=pick(['angka','gambar']);p.coin+=outcome===guess?wager:-wager;return 'Koin: '+outcome+' — '+(guess===outcome?'menang':'kalah')+' '+wager+'. Saldo '+p.coin}
 if(k==='rob'||k==='steal'){throw Error('Aksi mengambil saldo pengguna lain sengaja tidak didukung. Gunakan game .arena atau .challenge.')}
 if(k==='cooking'){if((p.materials.food||0)<2)throw Error('Butuh 2 food. Beli .merchant food 2 atau .berladang');p.materials.food-=2;p.items.meal=(p.items.meal||0)+1;p.energy=Math.min(100,p.energy+15);return 'Masak selesai! Energi +15 dan item meal +1.\n'+info(p)}
 if(k==='leveluprpg'){const level=Math.floor(p.exp/500)+1;return 'Level: '+level+', EXP: '+p.exp+', butuh '+(level*500-p.exp)+' EXP ke level berikutnya.'}
 if(k==='buykoin'){throw Error('Pembelian uang sungguhan tidak tersedia; hanya mata uang game.')}
 if(k==='lottery'){if(p.coin<100)throw Error('Butuh 100 koin');p.coin-=100;const n=pick([0,0,0,50,100,200,300,900]);p.coin+=n;return 'Tiket lotre: hadiah '+n+' koin. Saldo '+p.coin}
 if(k==='idolku'){const name=a.join(' ');if(!name)return 'Idol game kamu: '+(p.idol||'-');p.idol=name.slice(0,40);return 'Idol game disimpan: '+p.idol}
 if(k==='gift'){const it=(a[0]||'');if(!it)return info(p);if(!p.items[it])throw Error('Item tidak tersedia');p.items[it]--;p.exp+=20;return 'Hadiah simbolis '+it+' dikemas untuk teman. Tidak dikirim otomatis.\n'+info(p)}
 if(k==='divorce'){p.idol=null;return 'Status pasangan virtual dipulihkan.'}
 if(k==='breeding'||k==='pet'){const names=['kucing','anjing','kelinci'];if(!p.pet){p.pet=pick(names);return 'Pet virtual baru: '+p.pet+'!'}if(k==='breeding'){if(p.coin<200)throw Error('Butuh 200 koin');p.coin-=200;p.exp+=40;return 'Rawat pet '+p.pet+'. EXP +40'}return 'Pet: '+p.pet+' | '+info(p)}
 throw Error('Belum ada implementasi '+k)
 })
 return say(c,result)
})}
