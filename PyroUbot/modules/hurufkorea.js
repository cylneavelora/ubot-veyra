// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Huruf Korea",
  description: "Fitur edukasi Huruf Korea dari Elysia (Telegram native).",
  usage: "{prefix}hurufkorea",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("hurufkorea")) return
  registry.register("hurufkorea", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "hurufkorea" }, "hurufkorea")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "hurufkorea", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
