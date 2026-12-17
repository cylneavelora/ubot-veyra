import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • fontdouble",
  description: "Fitur Elysia • fontdouble (port tools bot WA Elysia).",
  usage: "{prefix}elyfontdouble <arg>",
  category: "Elysia • Font",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "fontdouble", rawArgs: ctx.rawArgs ?? "" }, "fontdouble")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
