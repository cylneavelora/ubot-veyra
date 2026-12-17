import { runConvertedHandler } from './_meymell_bridge.js';

let handler = async (m, { text }) => {
  if (!text) return m.reply('Masukkan kata kunci')

  let url = 'https://api-faa.my.id/faa/Wikipedia-search?q=' + encodeURIComponent(text)

  let res = await fetch(url)
  if (!res.ok) return m.reply('Gagal mengambil data')

  let data = await res.json()
  if (!data?.result?.status) return m.reply('Tidak ditemukan')

  let r = data.result

  let hasil = `📚 *WIKIPEDIA*\n\n`
  hasil += `📌 *Judul:* ${r.title}\n`
  hasil += `🔗 *Link:* ${r.url}\n\n`
  hasil += `📝 *Ringkasan:*\n${r.summary.trim()}`

  if (r.search_results?.length) {
    hasil += `\n\n🔍 *Hasil Terkait:*`
    r.search_results.slice(0, 3).forEach((v, i) => {
      hasil += `\n${i + 1}. ${v.title}\n   ${v.snippet}`
    })
  }

  m.reply(hasil)
}

handler.help = ['wiki', 'wikipedia']
handler.tags = ['internet']
handler.command = /^(wiki|wikipedia|wikiid)$/i

export const meta = {
  "title": "Wiki",
  "description": "Fitur wiki/wikipedia/wikiid",
  "category": "Fitur - internet",
  "usage": "{prefix}wiki [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["wiki", "wikipedia", "wikiid"].some(name => registry.get(name))) return;
 registry.register(["wiki", "wikipedia", "wikiid"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "wiki", source: "internet/internet-wikipedia.js", groupOnly: false, originalCommands: ["wiki","wikipedia","wikiid"] });
 }, { primary:"wiki", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
