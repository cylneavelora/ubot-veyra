import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • dice20",
  description: "Fitur Elysia • dice20 (port tools bot WA Elysia).",
  usage: "{prefix}elydice20 <arg>",
  category: "Elysia • Acak",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "dice20", rawArgs: ctx.rawArgs ?? "" }, "dice20")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
