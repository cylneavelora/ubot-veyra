import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • styleteks",
  description: "Fitur Elysia • styleteks (port tools bot WA Elysia).",
  usage: "{prefix}elystyleteks <arg>",
  category: "Elysia • Font",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "styleteks", rawArgs: ctx.rawArgs ?? "" }, "styleteks")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
