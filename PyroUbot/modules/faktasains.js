// Ported from Elysia Quotes → UBOT Veyra Telegram
import { elysiaQuotes } from './_elysia_quotes_core.js'
export const meta = {
  title: "faktasains",
  description: "Quotes faktasains dari Elysia (Telegram native).",
  usage: "{prefix}faktasains",
  category: "Quotes",
  emoji: "speech_balloon",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("faktasains")) return
  registry.register("faktasains", async (ctx) => {
    try {
      return await elysiaQuotes({ ...ctx, command: "faktasains" }, "faktasains")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "faktasains", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
