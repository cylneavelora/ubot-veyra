import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • tv1",
  description: "Fitur Elysia • tv1 (port tools bot WA Elysia).",
  usage: "{prefix}elytv1 <arg>",
  category: "Elysia • Media",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "tv1", rawArgs: ctx.rawArgs ?? "" }, "tv1")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
