import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • cekbiofile",
  description: "Fitur Elysia • cekbiofile (port tools bot WA Elysia).",
  usage: "{prefix}elycekbiofile <arg>",
  category: "Elysia • Web",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "cekbiofile", rawArgs: ctx.rawArgs ?? "" }, "cekbiofile")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
