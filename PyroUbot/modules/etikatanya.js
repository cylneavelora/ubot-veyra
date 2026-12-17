// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Etika Bertanya",
  description: "Fitur edukasi Etika Bertanya dari Elysia (Telegram native).",
  usage: "{prefix}etikatanya",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("etikatanya")) return
  registry.register("etikatanya", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "etikatanya" }, "etikatanya")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "etikatanya", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
