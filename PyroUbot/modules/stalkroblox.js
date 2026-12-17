export const meta = { title: "Stalkroblox", description: "Cari profil Roblox publik melalui API resmi Roblox.", category: 'Informasi', emoji: 'premium', usage: '{prefix}stalkroblox [argumen]', aliases: [] }
export default function register({registry}) {
 if(registry.get("stalkroblox"))return
 registry.register("stalkroblox",async ctx=>{
  try{ const username=String(ctx.rawArgs||'').trim();if(!/^[a-zA-Z0-9_]{3,20}$/.test(username))throw new Error('Contoh: .stalkroblox Builderman')
const r=await fetch('https://users.roblox.com/v1/usernames/users',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({usernames:[username],excludeBannedUsers:false}),signal:AbortSignal.timeout(14000)})
if(!r.ok)throw new Error('Roblox API HTTP '+r.status)
const profile=(await r.json()).data?.[0];if(!profile?.id)throw new Error('Username tidak ditemukan')
const p=await fetch('https://users.roblox.com/v1/users/'+profile.id,{signal:AbortSignal.timeout(14000)});if(!p.ok)throw new Error('Detail Roblox tidak tersedia')
const j=await p.json();return ctx.client.sendText(ctx.msg.chat.id,['🎮 PROFIL ROBLOX','Username: '+String(j.name||username),'Display: '+String(j.displayName||'-'),'ID: '+String(j.id||'-'),'Dibuat: '+String(j.created||'-'),'Banned: '+(j.isBanned?'Ya':'Tidak'),'Bio: '+String(j.description||'-').slice(0,350),'https://www.roblox.com/users/'+j.id+'/profile'].join('\n'),{replyTo:ctx.msg.id}) }
  catch(e){return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(e?.message||e).slice(0,170),{replyTo:ctx.msg.id})}
 },{primary:"stalkroblox",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
