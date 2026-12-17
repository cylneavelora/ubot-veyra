import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • koversi-celcius",
  description: "Fitur Elysia • koversi-celcius (port tools bot WA Elysia).",
  usage: "{prefix}elykoversicelcius <arg>",
  category: "Elysia • Hitung",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "koversi-celcius", rawArgs: ctx.rawArgs ?? "" }, "koversi-celcius")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
