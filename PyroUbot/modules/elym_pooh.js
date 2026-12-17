import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • pooh",
  description: 'Meme Pooh: teks1|teks2',
  usage: "{prefix}pooh <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["pooh"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "pooh", rawArgs: ctx.rawArgs ?? "" }, "pooh")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
