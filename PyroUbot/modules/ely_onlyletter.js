import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • onlyletter",
  description: "Fitur Elysia • onlyletter (port tools bot WA Elysia).",
  usage: "{prefix}elyonlyletter <arg>",
  category: "Elysia • Teks",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "onlyletter", rawArgs: ctx.rawArgs ?? "" }, "onlyletter")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
