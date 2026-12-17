import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • base64decode",
  description: "Fitur Elysia • base64decode (port tools bot WA Elysia).",
  usage: "{prefix}elybase64decode <arg>",
  category: "Elysia • Encode",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "base64decode", rawArgs: ctx.rawArgs ?? "" }, "base64decode")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
