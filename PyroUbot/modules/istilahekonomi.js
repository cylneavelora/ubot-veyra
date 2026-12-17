// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Istilah Ekonomi",
  description: "Fitur edukasi Istilah Ekonomi dari Elysia (Telegram native).",
  usage: "{prefix}istilahekonomi",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("istilahekonomi")) return
  registry.register("istilahekonomi", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "istilahekonomi" }, "istilahekonomi")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "istilahekonomi", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
