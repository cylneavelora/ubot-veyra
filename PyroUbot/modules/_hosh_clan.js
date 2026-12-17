import {guard,say,text,transact,getUser,who} from './_hosh_core.js'
export const meta={hidden:true,emoji:'premium'}
export function runClan(c,k){return guard(c,async()=>{
 const arg=text(c)
 const out=transact(db=>{
 const p=getUser(db,c),me=who(c);const cl=p.clan?db.clans[p.clan]:null
 if(k==='clancreate'){if(cl)throw Error('Keluar dari clan lama dulu');if(!/^[a-z0-9 _-]{3,24}$/i.test(arg))throw Error('Contoh: .clancreate Naga Biru');if(Object.values(db.clans).some(v=>v.name.toLowerCase()===arg.toLowerCase()))throw Error('Nama clan sudah digunakan');if(p.coin<500)throw Error('Butuh 500 koin game');p.coin-=500;const id='C'+Date.now().toString(36)+Math.floor(Math.random()*1000);db.clans[id]={name:arg,leader:me,members:[me],score:0,created:Date.now(),invites:[]};p.clan=id;return 'Clan '+arg+' dibuat. ID: '+id}
 if(k==='clanjoin'){if(cl)throw Error('Sudah tergabung dalam clan');const id=arg.trim();const v=db.clans[id];if(!v)throw Error('Clan tidak ditemukan. Pakai ID dari .claninfo');if(v.members.length>=30)throw Error('Clan penuh');if(!v.invites.includes(me))throw Error('Belum diundang. Minta leader jalankan .claninvite '+me);v.members.push(me);p.clan=id;v.invites=v.invites.filter(x=>x!==me);return 'Bergabung dengan '+v.name}
 if(k==='clanleaderboard'){return Object.entries(db.clans).sort((a,b)=>b[1].score-a[1].score).slice(0,10).map(([id,v],i)=>`${i+1}. ${v.name} (${id}) ${v.score} poin`).join('\n')||'Belum ada clan'}
 if(!cl)throw Error('Belum punya clan. .clancreate NamaClan')
 if(k==='claninfo')return `${cl.name}\nID ${p.clan}\nLeader: ${cl.leader}\nMember ${cl.members.length}/30\nSkor: ${cl.score}`
 if(k==='clanmembers')return `Anggota ${cl.name}:\n`+cl.members.map((x,i)=>(i+1)+'. '+x+(x===cl.leader?' (leader)':'')).join('\n')
 if(k==='claninvite'){if(cl.leader!==me)throw Error('Hanya leader');if(!/^\d{5,20}$/.test(arg))throw Error('Contoh: .claninvite 123456789 (ID Telegram)');if(!cl.invites.includes(arg))cl.invites.push(arg);return 'Undangan disimpan untuk ID '+arg+' (bukan DM otomatis).'}
 if(k==='clanleave'){if(cl.leader===me&&cl.members.length>1)throw Error('Transfer kepemimpinan dahulu atau keluarkan semua anggota');cl.members=cl.members.filter(x=>x!==me);p.clan=null;if(!cl.members.length)delete db.clans[Object.keys(db.clans).find(x=>db.clans[x]===cl)];return 'Kamu keluar dari clan.'}
 if(k==='clankick'){if(cl.leader!==me)throw Error('Hanya leader');if(!/^\d{5,20}$/.test(arg)||arg===me)throw Error('Contoh: .clankick 123456789');if(!cl.members.includes(arg))throw Error('ID bukan anggota');cl.members=cl.members.filter(x=>x!==arg);if(db.users[arg])db.users[arg].clan=null;return arg+' dikeluarkan dari clan'}
 if(k==='clanwar'){const wait=Number(cl.lastWar||0)+300000-Date.now();if(wait>0)throw Error('Cooldown '+Math.ceil(wait/1000)+' detik');cl.lastWar=Date.now();const win=Math.random()>0.42;cl.score+=win?Math.floor(10+Math.random()*25):3;return (win?'Menang!':'Kalah!')+' Clan '+cl.name+' | skor '+cl.score}
 throw Error('Subperintah clan tidak didukung')
 });return say(c,out)
})}
