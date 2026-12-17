// Ported from Elysia Quotes → UBOT Veyra Telegram
import { elysiaQuotes } from './_elysia_quotes_core.js'
export const meta = {
  title: "faktatubuh",
  description: "Quotes faktatubuh dari Elysia (Telegram native).",
  usage: "{prefix}faktatubuh",
  category: "Quotes",
  emoji: "speech_balloon",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("faktatubuh")) return
  registry.register("faktatubuh", async (ctx) => {
    try {
      return await elysiaQuotes({ ...ctx, command: "faktatubuh" }, "faktatubuh")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "faktatubuh", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
