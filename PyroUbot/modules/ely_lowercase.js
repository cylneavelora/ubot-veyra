import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • lowercase",
  description: "Fitur Elysia • lowercase (port tools bot WA Elysia).",
  usage: "{prefix}elylowercase <arg>",
  category: "Elysia • Teks",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "lowercase", rawArgs: ctx.rawArgs ?? "" }, "lowercase")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
