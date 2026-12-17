// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Kosakata Inggris",
  description: "Fitur edukasi Kosakata Inggris dari Elysia (Telegram native).",
  usage: "{prefix}kosakataen",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("kosakataen")) return
  registry.register("kosakataen", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "kosakataen" }, "kosakataen")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "kosakataen", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
