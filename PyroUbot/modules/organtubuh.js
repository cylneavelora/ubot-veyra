// Ported from Elysia Assistant edukasi → UBOT Veyra Telegram
import { elysiaEdukasi } from './_elysia_edukasi_core.js'
export const meta = {
  title: "Organ Tubuh",
  description: "Fitur edukasi Organ Tubuh dari Elysia (Telegram native).",
  usage: "{prefix}organtubuh",
  category: "Edukasi",
  emoji: "books",
  aliases: []
}
export default function register({ registry }) {
  if (registry.get("organtubuh")) return
  registry.register("organtubuh", async (ctx) => {
    try {
      return await elysiaEdukasi({ ...ctx, command: "organtubuh" }, "organtubuh")
    } catch (e) {
      return ctx.client.sendText(ctx.msg.chat.id, "❌ " + String(e?.message || e).slice(0, 150), { replyTo: ctx.msg.id })
    }
  }, { primary: "organtubuh", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
