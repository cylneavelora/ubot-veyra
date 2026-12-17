export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
// Integrasi dengan renderer custom emoji Telegram bawaan Userbot Celine.
// Bila renderer premium tidak tersedia, selalu kirim teks biasa sebagai fallback.
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export async function premiumSend(ctx,content,icon='premium'){
 const raw=String(content ?? '').slice(0,3700)
 if(ctx.rich?.reply && typeof ctx.rich.emoji==='function'){
  try{
   const title=raw.split('\n')[0].slice(0,90)
   const rest=raw.slice(title.length).trim()
   const html=`<h2>${ctx.rich.emoji(icon)} ${esc(title)}</h2>${rest?`<blockquote>${esc(rest)}</blockquote>`:''}`
   return await ctx.rich.reply(html,{title,description:title})
  }catch{}
 }
 return ctx.client.sendText(ctx.msg.chat.id,raw,{replyTo:ctx.msg.id})
}
