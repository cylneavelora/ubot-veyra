import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • d7eppeli-exploration",
  description: "Fitur Elysia • d7eppeli-exploration (port tools bot WA Elysia).",
  usage: "{prefix}elyd7eppeliexploration <arg>",
  category: "Elysia • Web",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "d7eppeli-exploration", rawArgs: ctx.rawArgs ?? "" }, "d7eppeli-exploration")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
