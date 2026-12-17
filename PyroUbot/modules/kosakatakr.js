// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Kosakata Korea",
  description: "Fitur edukasi Kosakata Korea dari Elysia (Telegram native).",
  usage: "{prefix}kosakatakr",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("kosakatakr")) return
  registry.register("kosakatakr", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "kosakatakr" }, "kosakatakr")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "kosakatakr", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
