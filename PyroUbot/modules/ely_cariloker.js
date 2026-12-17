import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • cariloker",
  description: "Fitur Elysia • cariloker (port tools bot WA Elysia).",
  usage: "{prefix}elycariloker <arg>",
  category: "Elysia • Web",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "cariloker", rawArgs: ctx.rawArgs ?? "" }, "cariloker")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
