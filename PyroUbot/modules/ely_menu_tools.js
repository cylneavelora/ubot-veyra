import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • Menu Tools",
  description: "Menu daftar tools Elysia (Rich + panduan).",
  usage: "{prefix}elymenu",
  category: "Elysia • Info",
  emoji: "tools",
  aliases: ["elytools", "elysiatools", "etools"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "elytools", rawArgs: ctx.rawArgs ?? "" }, "elytools")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
