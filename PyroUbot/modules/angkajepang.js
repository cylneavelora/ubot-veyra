// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Angka Jepang",
  description: "Fitur edukasi Angka Jepang dari Elysia (Telegram native).",
  usage: "{prefix}angkajepang",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("angkajepang")) return
  registry.register("angkajepang", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "angkajepang" }, "angkajepang")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "angkajepang", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
