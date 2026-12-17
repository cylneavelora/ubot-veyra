// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Golongan Darah",
  description: "Fitur edukasi Golongan Darah dari Elysia (Telegram native).",
  usage: "{prefix}golongandarah",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("golongandarah")) return
  registry.register("golongandarah", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "golongandarah" }, "golongandarah")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "golongandarah", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
