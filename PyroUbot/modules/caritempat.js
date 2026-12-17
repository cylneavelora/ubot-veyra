// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { searchPlace } from './_meymell_tools.js'
export const meta = {
  title: "Caritempat",
  description: "Cari lokasi menggunakan geocoding OpenStreetMap.",
  usage: '{prefix}caritempat'+" [opsi]",
  category: "Tools",
  emoji: "info", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("caritempat")) return
  registry.register("caritempat", async (ctx) => {
    try { return await searchPlace(ctx,"caritempat") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "caritempat", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
