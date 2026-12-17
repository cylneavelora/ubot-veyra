import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • timothy",
  description: "Canvas kata Timothy",
  usage: "{prefix}timothy judul|deskripsi",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["timothy"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "timothy", rawArgs: ctx.rawArgs ?? "" }, "timothy")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
