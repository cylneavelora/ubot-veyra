// Ported from Elysia Quotes → UBOT Veyra Telegram
import { elysiaQuotes } from './_elysia_quotes_core.js'
export const meta = {
  title: "faktadunia",
  description: "Quotes faktadunia dari Elysia (Telegram native).",
  usage: "{prefix}faktadunia",
  category: "Quotes",
  emoji: "speech_balloon",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("faktadunia")) return
  registry.register("faktadunia", async (ctx) => {
    try {
      return await elysiaQuotes({ ...ctx, command: "faktadunia" }, "faktadunia")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "faktadunia", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
