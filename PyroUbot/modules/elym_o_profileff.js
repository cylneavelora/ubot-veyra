import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • o-profileff",
  description: 'Maker • o-profileff',
  usage: "{prefix}o-profileff <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["o-profileff"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "o-profileff", rawArgs: ctx.rawArgs ?? "" }, "o-profileff")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
