import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • rainytext",
  description: 'Maker • rainytext',
  usage: "{prefix}rainytext <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["rainytext"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "rainytext", rawArgs: ctx.rawArgs ?? "" }, "rainytext")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
