import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • iqcmerah",
  description: 'Maker • iqcmerah',
  usage: "{prefix}iqcmerah <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["iqcmerah"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "iqcmerah", rawArgs: ctx.rawArgs ?? "" }, "iqcmerah")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
