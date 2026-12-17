import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • hitungkata",
  description: "Fitur Elysia • hitungkata (port tools bot WA Elysia).",
  usage: "{prefix}elyhitungkata <arg>",
  category: "Elysia • Hitung",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "hitungkata", rawArgs: ctx.rawArgs ?? "" }, "hitungkata")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
