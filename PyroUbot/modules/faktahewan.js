// Ported from Elysia Quotes → UBOT Veyra Telegram
import { elysiaQuotes } from './_elysia_quotes_core.js'
export const meta = {
  title: "faktahewan",
  description: "Quotes faktahewan dari Elysia (Telegram native).",
  usage: "{prefix}faktahewan",
  category: "Quotes",
  emoji: "speech_balloon",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("faktahewan")) return
  registry.register("faktahewan", async (ctx) => {
    try {
      return await elysiaQuotes({ ...ctx, command: "faktahewan" }, "faktahewan")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "faktahewan", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
