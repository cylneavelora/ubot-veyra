import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • ke-kapital",
  description: "Fitur Elysia • ke-kapital (port tools bot WA Elysia).",
  usage: "{prefix}elykekapital <arg>",
  category: "Elysia • Teks",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "ke-kapital", rawArgs: ctx.rawArgs ?? "" }, "ke-kapital")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
