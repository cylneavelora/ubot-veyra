import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakecall",
  description: 'Fake call Android: Nama|durasi',
  usage: "{prefix}fakecall <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fakecall"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakecall", rawArgs: ctx.rawArgs ?? "" }, "fakecall")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
