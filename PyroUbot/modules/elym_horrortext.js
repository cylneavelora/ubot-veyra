import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • horrortext",
  description: 'Maker • horrortext',
  usage: "{prefix}horrortext <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["horrortext"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "horrortext", rawArgs: ctx.rawArgs ?? "" }, "horrortext")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
