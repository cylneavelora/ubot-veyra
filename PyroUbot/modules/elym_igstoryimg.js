import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • igstoryimg",
  description: 'Maker • igstoryimg',
  usage: "{prefix}igstoryimg <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["igstoryimg"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "igstoryimg", rawArgs: ctx.rawArgs ?? "" }, "igstoryimg")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
