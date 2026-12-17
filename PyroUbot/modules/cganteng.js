import { editText, randomChoice } from './_shared.js'

export const meta = {
  title: 'Cek Ganteng',
  description: 'Cek tingkat kegantengan nama secara random.',
  usage: '{prefix}cekganteng <nama>',
  category: 'Fun',
  emoji: 'star'
}

const LEVEL = [
  'kaya ktl', 'dikit', 'banyak', 'setengah', 'seperapat', 'se tete'
]

export async function run({ msg, rawArgs, prefix }) {
  const nama = String(rawArgs || '').trim()

  if (!nama) {
    return editText(msg, `⚠️ Namanya mana?\nContoh: ${prefix}cekganteng Raraa`)
  }

  return editText(
    msg,
    `𖤐 HASIL CEK GANTENG\n` +
    `╭───────────────────────\n` +
    `├ • Nama : ${nama}\n` +
    `├ • Ganteng : ${randomChoice(LEVEL)}\n` +
    `├ • Ngeri bet jir\n` +
    `╰───────────────────────\n` +
    `Next cek ganteng siapa lagi?`
  )
}
