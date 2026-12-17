// Ported from Elysia Quotes → UBOT Veyra Telegram
import { elysiaQuotes } from './_elysia_quotes_core.js'
export const meta = {
  title: "faktaunikv3",
  description: "Quotes faktaunikv3 dari Elysia (Telegram native).",
  usage: "{prefix}faktaunikv3",
  category: "Quotes",
  emoji: "speech_balloon",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("faktaunikv3")) return
  registry.register("faktaunikv3", async (ctx) => {
    try {
      return await elysiaQuotes({ ...ctx, command: "faktaunikv3" }, "faktaunikv3")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "faktaunikv3", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
