// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Kode Negara",
  description: "Fitur edukasi Kode Negara dari Elysia (Telegram native).",
  usage: "{prefix}kodenegara",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("kodenegara")) return
  registry.register("kodenegara", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "kodenegara" }, "kodenegara")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "kodenegara", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
