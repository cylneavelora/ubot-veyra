import { InputMedia } from '@mtcute/node'
import { editText, formatError } from './_shared.js'

export const meta = {
  title: 'Anime',
  description: 'Mengirim gambar anime berdasarkan query.',
  usage: '{prefix}anime <query>',
  category: 'Fun',
  emoji: 'star'
}

const URLS = {
  keneki: 'https://api.botcahx.eu.org/api/anime/keneki?apikey=_@moire_mor',
  megumin: 'https://api.botcahx.eu.org/api/anime/megumin?apikey=_@moire_mor',
  yotsuba: 'https://api.botcahx.eu.org/api/anime/yotsuba?apikey=_@moire_mor',
  shinomiya: 'https://api.botcahx.eu.org/api/anime/shinomiya?apikey=_@moire_mor',
  yumeko: 'https://api.botcahx.eu.org/api/anime/yumeko?apikey=_@moire_mor',
  tsunade: 'https://api.botcahx.eu.org/api/anime/tsunade?apikey=_@moire_mor',
  kagura: 'https://api.botcahx.eu.org/api/anime/kagura?apikey=_@moire_mor',
  madara: 'https://api.botcahx.eu.org/api/anime/madara?apikey=_@moire_mor',
  itachi: 'https://api.botcahx.eu.org/api/anime/itachi?apikey=_@moire_mor',
  akira: 'https://api.botcahx.eu.org/api/anime/akira?apikey=_@moire_mor',
  toukachan: 'https://api.botcahx.eu.org/api/anime/toukachan?apikey=_@moire_mor',
  cicho: 'https://api.botcahx.eu.org/api/anime/chiho?apikey=_@moire_mor',
  sasuke: 'https://api.botcahx.eu.org/api/anime/sasuke?apikey=_@moire_mor'
}

export async function run({ client, msg, args, prefix }) {
  const query = String(args?.[0] || '').toLowerCase()

  if (!URLS[query]) {
    return editText(
      msg,
      `Query tidak valid.\n\nGunakan:\n${Object.keys(URLS).join(', ')}\n\nContoh: ${prefix}anime itachi`
    )
  }

  await editText(msg, `🔎 Mencari anime: ${query}...`)

  try {
    const response = await fetch(URLS[query], {
      signal: AbortSignal.timeout(20000)
    })

    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    await client.sendMedia(
      msg.chat.id,
      InputMedia.photo(response),
      {
        caption: `✨ Anime: ${query}`,
        replyTo: msg.id
      }
    )

    await editText(msg, `✅ Anime ${query} berhasil dikirim.`)
  } catch (error) {
    await editText(msg, `❌ Gagal mengambil anime.\n${formatError(error)}`)
  }
}
