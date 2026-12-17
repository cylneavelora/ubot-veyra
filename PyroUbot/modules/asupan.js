import { editText, randomChoice, formatError } from './_shared.js'

export const meta = {
  title: 'Asupan',
  description: 'Mengirim video/foto random dari channel sumber.',
  usage: '{prefix}asupan • {prefix}cewek • {prefix}cowok',
  category: 'Media',
  emoji: 'media'
}

async function randomFromChannel({ client, msg, channel, mediaType, label }) {
  await editText(msg, `🔎 Mencari ${label}...`)

  try {
    const found = await client.searchMessages({
      chatId: channel,
      limit: 80
    })

    const candidates = [...found].filter((row) => {
      const type = String(row?.media?.type || '').toLowerCase()
      return type === mediaType
    })

    const chosen = randomChoice(candidates)
    if (!chosen) {
      return editText(msg, `❌ Tidak menemukan ${label} di ${channel}.`)
    }

    await client.sendCopy({
      message: chosen,
      toChatId: msg.chat.id,
      replyTo: msg.id
    })

    await msg.delete({ revoke: true }).catch(() => {})
  } catch (error) {
    await editText(msg, `❌ Gagal mencari ${label}.\n${formatError(error)}`)
  }
}

export default function register({ registry }) {
  registry.register('asupan', (ctx) => randomFromChannel({
    ...ctx,
    channel: '@AsupanNyaSaiki',
    mediaType: 'video',
    label: 'video asupan'
  }), {
    description: 'Video asupan random.',
    usage: '{prefix}asupan'
  })

  registry.register('cewek', (ctx) => randomFromChannel({
    ...ctx,
    channel: '@AyangSaiki',
    mediaType: 'photo',
    label: 'foto cewek'
  }), {
    description: 'Foto cewek random.',
    usage: '{prefix}cewek'
  })

  registry.register('cowok', (ctx) => randomFromChannel({
    ...ctx,
    channel: '@ayang2Saiki',
    mediaType: 'photo',
    label: 'foto cowok'
  }), {
    description: 'Foto cowok random.',
    usage: '{prefix}cowok'
  })
}
