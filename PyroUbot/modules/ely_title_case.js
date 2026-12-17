import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • title-case",
  description: "Fitur Elysia • title-case (port tools bot WA Elysia).",
  usage: "{prefix}elytitlecase <arg>",
  category: "Elysia • Teks",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "title-case", rawArgs: ctx.rawArgs ?? "" }, "title-case")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
