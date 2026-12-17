import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • img2pdf",
  description: "Fitur Elysia • img2pdf (port tools bot WA Elysia).",
  usage: "{prefix}elyimg2pdf <arg>",
  category: "Elysia • Media",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "img2pdf", rawArgs: ctx.rawArgs ?? "" }, "img2pdf")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
