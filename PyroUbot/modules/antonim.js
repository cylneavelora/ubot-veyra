// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Antonim",
  description: "Fitur edukasi Antonim dari Elysia (Telegram native).",
  usage: "{prefix}antonim",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("antonim")) return
  registry.register("antonim", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "antonim" }, "antonim")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "antonim", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
