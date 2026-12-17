// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { movieSearch } from './_meymell_tools.js'
export const meta = {
  title: "Imdb",
  description: "Cari judul film/serial di katalog TVMaze (khusus serial).",
  usage: '{prefix}imdb'+" [opsi]",
  category: "Tools",
  emoji: "info", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("imdb")) return
  registry.register("imdb", async (ctx) => {
    try { return await movieSearch(ctx,"imdb") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "imdb", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
