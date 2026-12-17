// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Huruf Jepang",
  description: "Fitur edukasi Huruf Jepang dari Elysia (Telegram native).",
  usage: "{prefix}hurufjepang",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("hurufjepang")) return
  registry.register("hurufjepang", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "hurufjepang" }, "hurufjepang")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "hurufjepang", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
