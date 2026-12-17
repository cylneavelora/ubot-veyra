import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • auralys",
  description: "Poster lagu Auralys (4 track)",
  usage: "{prefix}auralys lagu1|lagu2|lagu3|lagu4",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["auralys"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "auralys", rawArgs: ctx.rawArgs ?? "" }, "auralys")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
