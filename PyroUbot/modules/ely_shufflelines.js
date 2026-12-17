import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • shufflelines",
  description: "Fitur Elysia • shufflelines (port tools bot WA Elysia).",
  usage: "{prefix}elyshufflelines <arg>",
  category: "Elysia • Acak",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "shufflelines", rawArgs: ctx.rawArgs ?? "" }, "shufflelines")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
