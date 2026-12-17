export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
const up=Date.now()
export async function basicTool(ctx,type){
 const info=type==='totalcmd'?`📦 Total command: ${ctx.registry?.list?.().length??'tidak tersedia'}`:type==='runtime'?`⏱️ Waktu aktif helper: ${Math.floor((Date.now()-up)/1000)} detik`:`🏓 Pong!\nNode ${process.version}\n⚡ Modul Telegram aktif.`
 return ctx.client.sendText(ctx.msg.chat.id,info,{replyTo:ctx.msg.id})
}
