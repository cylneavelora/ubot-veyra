import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • neonlight",
  description: 'Maker • neonlight',
  usage: "{prefix}neonlight <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["neonlight"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "neonlight", rawArgs: ctx.rawArgs ?? "" }, "neonlight")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
