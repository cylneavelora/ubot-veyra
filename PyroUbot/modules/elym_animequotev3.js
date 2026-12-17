import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • animequotev3",
  description: 'Maker • animequotev3',
  usage: "{prefix}animequotev3 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["animequotev3"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "animequotev3", rawArgs: ctx.rawArgs ?? "" }, "animequotev3")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
