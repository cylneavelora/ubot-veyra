import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • iqc5",
  description: 'Maker • iqc5',
  usage: "{prefix}iqc5 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["iqc5"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "iqc5", rawArgs: ctx.rawArgs ?? "" }, "iqc5")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
