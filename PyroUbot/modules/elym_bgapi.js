import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • bgapi",
  description: 'Maker • bgapi',
  usage: "{prefix}bgapi <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["bgapi"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "bgapi", rawArgs: ctx.rawArgs ?? "" }, "bgapi")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
