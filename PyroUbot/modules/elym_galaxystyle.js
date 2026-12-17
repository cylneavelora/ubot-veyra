import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • galaxystyle",
  description: 'Maker • galaxystyle',
  usage: "{prefix}galaxystyle <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["galaxystyle"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "galaxystyle", rawArgs: ctx.rawArgs ?? "" }, "galaxystyle")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
