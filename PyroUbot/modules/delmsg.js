// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { handleSaved } from './_meymell_simpan.js'
export const meta = {
  title: "Delmsg",
  description: "Hapus pesan teks simpanan milikmu: .delmsg nama.",
  usage: '{prefix}delmsg'+" [opsi]",
  category: "Pesan",
  emoji: "box", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("delmsg")) return
  registry.register("delmsg", async (ctx) => {
    try { return await handleSaved(ctx,"delmsg") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "delmsg", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
