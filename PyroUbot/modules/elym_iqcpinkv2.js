import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • iqcpinkv2",
  description: 'Maker • iqcpinkv2',
  usage: "{prefix}iqcpinkv2 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["iqcpinkv2"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "iqcpinkv2", rawArgs: ctx.rawArgs ?? "" }, "iqcpinkv2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
