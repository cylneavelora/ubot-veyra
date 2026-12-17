import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • img2ios",
  description: 'Maker • img2ios',
  usage: "{prefix}img2ios <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["img2ios"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "img2ios", rawArgs: ctx.rawArgs ?? "" }, "img2ios")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
