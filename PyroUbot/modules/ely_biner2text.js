import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • biner2text",
  description: "Fitur Elysia • biner2text (port tools bot WA Elysia).",
  usage: "{prefix}elybiner2text <arg>",
  category: "Elysia • Encode",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "biner2text", rawArgs: ctx.rawArgs ?? "" }, "biner2text")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
