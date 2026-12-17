import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • lighteffects",
  description: 'Maker • lighteffects',
  usage: "{prefix}lighteffects <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["lighteffects"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "lighteffects", rawArgs: ctx.rawArgs ?? "" }, "lighteffects")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
