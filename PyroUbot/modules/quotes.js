// Ported from Elysia Quotes → UBOT Veyra
import { elysiaQuotes } from './_elysia_quotes_core.js'
export const meta = {
  title: "Quotes Menu",
  description: "Menu quotes & pantun & tips dari Elysia.",
  usage: "{prefix}quotes",
  category: "Quotes",
  emoji: "speech_balloon",
  aliases: ["quotesmenu", "quote"]
}
export default function register({ registry }) {
  if (registry.get("quotes")) return
  registry.register(["quotes", "quotesmenu"], async (ctx) => {
    try { return await elysiaQuotes({ ...ctx, command: "quotes" }, "quotes") }
    catch (e) { return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id }) }
  }, { primary: "quotes", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
