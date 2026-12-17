// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Ibu Kota Provinsi",
  description: "Fitur edukasi Ibu Kota Provinsi dari Elysia (Telegram native).",
  usage: "{prefix}ibukotaprov",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("ibukotaprov")) return
  registry.register("ibukotaprov", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "ibukotaprov" }, "ibukotaprov")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "ibukotaprov", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
