import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • galaxywallpaper",
  description: 'Maker • galaxywallpaper',
  usage: "{prefix}galaxywallpaper <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["galaxywallpaper"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "galaxywallpaper", rawArgs: ctx.rawArgs ?? "" }, "galaxywallpaper")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
