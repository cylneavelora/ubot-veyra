// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { rulesTelegram } from './_meymell_tools.js'
export const meta = {
  title: "Rules",
  description: "Tampilkan panduan penggunaan Telegram Userbot Celine.",
  usage: '{prefix}rules'+" [opsi]",
  category: "Tools",
  emoji: "info", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("rules")) return
  registry.register("rules", async (ctx) => {
    try { return await rulesTelegram(ctx,"rules") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "rules", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
