import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • coinflip2",
  description: "Fitur Elysia • coinflip2 (port tools bot WA Elysia).",
  usage: "{prefix}elycoinflip2 <arg>",
  category: "Elysia • Acak",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "coinflip2", rawArgs: ctx.rawArgs ?? "" }, "coinflip2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
