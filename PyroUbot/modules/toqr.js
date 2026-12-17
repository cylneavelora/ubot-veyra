// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { qrImage } from './_meymell_tools.js'
export const meta = {
  title: "Toqr",
  description: "Buat kode QR gambar dari teks.",
  usage: '{prefix}toqr'+" [opsi]",
  category: "Tools",
  emoji: "info", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("toqr")) return
  registry.register("toqr", async (ctx) => {
    try { return await qrImage(ctx,"toqr") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "toqr", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
