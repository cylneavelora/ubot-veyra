import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • supreme",
  description: 'Maker • supreme',
  usage: "{prefix}supreme <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["supreme"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "supreme", rawArgs: ctx.rawArgs ?? "" }, "supreme")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
