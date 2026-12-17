// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { handleSaved } from './_meymell_simpan.js'
export const meta = {
  title: "Getmsg",
  description: "Ambil teks tersimpan: .getmsg nama.",
  usage: '{prefix}getmsg'+" [opsi]",
  category: "Pesan",
  emoji: "box", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("getmsg")) return
  registry.register("getmsg", async (ctx) => {
    try { return await handleSaved(ctx,"getmsg") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "getmsg", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
