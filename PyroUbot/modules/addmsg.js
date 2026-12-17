// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { handleSaved } from './_meymell_simpan.js'
export const meta = {
  title: "Addmsg",
  description: "Simpan teks: .addmsg nama | pesan.",
  usage: '{prefix}addmsg'+" [opsi]",
  category: "Pesan",
  emoji: "box", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("addmsg")) return
  registry.register("addmsg", async (ctx) => {
    try { return await handleSaved(ctx,"addmsg") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "addmsg", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
