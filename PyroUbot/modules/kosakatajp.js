// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Kosakata Jepang",
  description: "Fitur edukasi Kosakata Jepang dari Elysia (Telegram native).",
  usage: "{prefix}kosakatajp",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("kosakatajp")) return
  registry.register("kosakatajp", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "kosakatajp" }, "kosakatajp")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "kosakatajp", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
