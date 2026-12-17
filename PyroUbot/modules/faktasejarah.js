// Ported from Elysia Quotes → UBOT Veyra Telegram
import { elysiaQuotes } from './_elysia_quotes_core.js'
export const meta = {
  title: "faktasejarah",
  description: "Quotes faktasejarah dari Elysia (Telegram native).",
  usage: "{prefix}faktasejarah",
  category: "Quotes",
  emoji: "speech_balloon",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("faktasejarah")) return
  registry.register("faktasejarah", async (ctx) => {
    try {
      return await elysiaQuotes({ ...ctx, command: "faktasejarah" }, "faktasejarah")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "faktasejarah", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
