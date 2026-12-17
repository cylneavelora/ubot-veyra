// Ported from Elysia Quotes → UBOT Veyra Telegram
import { elysiaQuotes } from './_elysia_quotes_core.js'
export const meta = {
  title: "faktaangkasa",
  description: "Quotes faktaangkasa dari Elysia (Telegram native).",
  usage: "{prefix}faktaangkasa",
  category: "Quotes",
  emoji: "speech_balloon",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("faktaangkasa")) return
  registry.register("faktaangkasa", async (ctx) => {
    try {
      return await elysiaQuotes({ ...ctx, command: "faktaangkasa" }, "faktaangkasa")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "faktaangkasa", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
