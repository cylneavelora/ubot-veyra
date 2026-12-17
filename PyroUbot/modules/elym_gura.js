import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • gura",
  description: 'Canvas Gura (URL gambar opsional)',
  usage: "{prefix}gura <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["gura"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "gura", rawArgs: ctx.rawArgs ?? "" }, "gura")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
