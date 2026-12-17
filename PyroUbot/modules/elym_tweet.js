import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • tweet",
  description: 'Maker • tweet',
  usage: "{prefix}tweet <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["tweet"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "tweet", rawArgs: ctx.rawArgs ?? "" }, "tweet")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
