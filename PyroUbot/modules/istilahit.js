// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Istilah IT",
  description: "Fitur edukasi Istilah IT dari Elysia (Telegram native).",
  usage: "{prefix}istilahit",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("istilahit")) return
  registry.register("istilahit", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "istilahit" }, "istilahit")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "istilahit", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
