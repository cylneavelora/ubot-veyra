import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • flag3dtext",
  description: 'Maker • flag3dtext',
  usage: "{prefix}flag3dtext <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["flag3dtext"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "flag3dtext", rawArgs: ctx.rawArgs ?? "" }, "flag3dtext")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
