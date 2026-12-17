import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • icecard",
  description: 'Maker • icecard',
  usage: "{prefix}icecard <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["icecard"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "icecard", rawArgs: ctx.rawArgs ?? "" }, "icecard")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
