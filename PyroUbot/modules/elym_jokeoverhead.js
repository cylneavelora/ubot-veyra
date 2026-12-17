import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • jokeoverhead",
  description: 'Maker • jokeoverhead',
  usage: "{prefix}jokeoverhead <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["jokeoverhead"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "jokeoverhead", rawArgs: ctx.rawArgs ?? "" }, "jokeoverhead")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
