import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • codesnap",
  description: 'Screenshot kode (Carbon)',
  usage: "{prefix}codesnap <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["codesnap"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "codesnap", rawArgs: ctx.rawArgs ?? "" }, "codesnap")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
