import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fake-tweet",
  description: 'Maker • fake-tweet',
  usage: "{prefix}fake-tweet <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fake-tweet"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fake-tweet", rawArgs: ctx.rawArgs ?? "" }, "fake-tweet")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
