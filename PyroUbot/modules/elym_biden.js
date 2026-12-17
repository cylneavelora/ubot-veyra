import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • biden",
  description: 'Maker • biden',
  usage: "{prefix}biden <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["biden"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "biden", rawArgs: ctx.rawArgs ?? "" }, "biden")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
