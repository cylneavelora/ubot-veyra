import { elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  title: "Elysia • hitunghuruf-konsonan",
  description: "Fitur Elysia • hitunghuruf-konsonan (port tools bot WA Elysia).",
  usage: "{prefix}elyhitunghurufkonsonan <arg>",
  category: "Elysia • Hitung",
  emoji: "tools",
  aliases: [],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaTool({ ...ctx, command: "hitunghuruf-konsonan", rawArgs: ctx.rawArgs ?? "" }, "hitunghuruf-konsonan")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
