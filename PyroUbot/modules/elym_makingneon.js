import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • makingneon",
  description: 'Maker • makingneon',
  usage: "{prefix}makingneon <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["makingneon"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "makingneon", rawArgs: ctx.rawArgs ?? "" }, "makingneon")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
