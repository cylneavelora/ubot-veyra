// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Ibu Kota Dunia",
  description: "Fitur edukasi Ibu Kota Dunia dari Elysia (Telegram native).",
  usage: "{prefix}ibukotadunia",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("ibukotadunia")) return
  registry.register("ibukotadunia", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "ibukotadunia" }, "ibukotadunia")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "ibukotadunia", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
