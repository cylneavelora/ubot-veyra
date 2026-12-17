// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Majas Sastra",
  description: "Fitur edukasi Majas Sastra dari Elysia (Telegram native).",
  usage: "{prefix}majassastra",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("majassastra")) return
  registry.register("majassastra", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "majassastra" }, "majassastra")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "majassastra", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
