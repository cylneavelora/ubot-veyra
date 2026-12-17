import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • iqc2",
  description: 'iOS Quote Card v2 (gambar)',
  usage: "{prefix}iqc2 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["iqc2"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "iqc2", rawArgs: ctx.rawArgs ?? "" }, "iqc2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
