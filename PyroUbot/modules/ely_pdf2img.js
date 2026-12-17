import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • pdf2img",
  description: "Fitur Elysia • pdf2img (port tools bot WA Elysia).",
  usage: "{prefix}elypdf2img <arg>",
  category: "Elysia • Media",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "pdf2img", rawArgs: ctx.rawArgs ?? "" }, "pdf2img")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
