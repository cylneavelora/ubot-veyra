import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • text2biner",
  description: "Fitur Elysia • text2biner (port tools bot WA Elysia).",
  usage: "{prefix}elytext2biner <arg>",
  category: "Elysia • Encode",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "text2biner", rawArgs: ctx.rawArgs ?? "" }, "text2biner")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
