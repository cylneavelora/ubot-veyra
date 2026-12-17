// Ported from Elysia Quotes → UBOT Veyra Telegram
import { elysiaQuotes } from './_elysia_quotes_core.js'
export const meta = {
  title: "gombalan",
  description: "Quotes gombalan dari Elysia (Telegram native).",
  usage: "{prefix}gombalan",
  category: "Quotes",
  emoji: "speech_balloon",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("gombalan")) return
  registry.register("gombalan", async (ctx) => {
    try {
      return await elysiaQuotes({ ...ctx, command: "gombalan" }, "gombalan")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "gombalan", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
