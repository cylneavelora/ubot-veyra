import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • afinitasml2",
  description: 'Maker • afinitasml2',
  usage: "{prefix}afinitasml2 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["afinitasml2"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "afinitasml2", rawArgs: ctx.rawArgs ?? "" }, "afinitasml2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
