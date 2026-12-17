// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Irregular Verb",
  description: "Fitur edukasi Irregular Verb dari Elysia (Telegram native).",
  usage: "{prefix}irregularverb",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("irregularverb")) return
  registry.register("irregularverb", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "irregularverb" }, "irregularverb")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "irregularverb", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
