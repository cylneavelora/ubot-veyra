import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakespotify",
  description: 'Maker • fakespotify',
  usage: "{prefix}fakespotify <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fakespotify"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakespotify", rawArgs: ctx.rawArgs ?? "" }, "fakespotify")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
