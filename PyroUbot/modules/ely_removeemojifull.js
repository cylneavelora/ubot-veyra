import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • removeemojifull",
  description: "Fitur Elysia • removeemojifull (port tools bot WA Elysia).",
  usage: "{prefix}elyremoveemojifull <arg>",
  category: "Elysia • Teks",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "removeemojifull", rawArgs: ctx.rawArgs ?? "" }, "removeemojifull")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
