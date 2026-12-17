import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • vos",
  description: 'Maker • vos',
  usage: "{prefix}vos <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["vos"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "vos", rawArgs: ctx.rawArgs ?? "" }, "vos")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
