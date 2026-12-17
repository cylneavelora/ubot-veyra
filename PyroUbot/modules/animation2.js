import { animate, editText } from './_shared.js'

export const meta = {
  title: 'Animation 2',
  description: 'Animasi gombal, helicopter, tembak, bundir, awk, ular dan y.',
  usage: '{prefix}gombal • {prefix}helicopter • {prefix}tembak • {prefix}bundir • {prefix}awk • {prefix}ular • {prefix}y',
  category: 'Animasi',
  emoji: 'rocket'
}

export default function register({ registry }) {

  registry.register('gombal', async ({ msg }) => {
    await animate(msg, [
  "`Hai, I LOVE YOU 💞`",
  "`I LOVE YOU SO MUCH!`",
  "`I NEED YOU!`",
  "`I WANT TO BE YOUR BOYFRIEND!`",
  "`I LOVEE YOUUUU💕💗`",
  "`I LOVEE YOUUUU💗💞`",
  "`I LOVEE YOUUUU💝💗`",
  "`I LOVEE YOUUUU💟💖`",
  "`I LOVEE YOUUUU💘💓`",
  "`Tapi Bo'ong`"
], 1000, { repeat: 1 })
  }, {
    description: "Animasi gombal.",
    usage: '{prefix}gombal'
  })

  registry.register('helicopter', async ({ msg }) => {
    await editText(msg, "▬▬▬.◙.▬▬▬ \n═▂▄▄▓▄▄▂ \n◢◤ █▀▀████▄▄▄▄◢◤ \n█▄ █ █▄ ███▀▀▀▀▀▀▀╬ \n◥█████◤ \n══╩══╩══ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ Hallo Semuanya :) \n╬═╬☻/ \n╬═╬/▌ \n╬═╬/ \\ \n")
  }, {
    description: "Animasi helicopter.",
    usage: '{prefix}helicopter'
  })

  registry.register('tembak', async ({ msg }) => {
    await editText(msg, "_/﹋\\_\n(҂`_´)\n<,︻╦╤─ ҉\n_/﹋\\_\n**Mau Jadi Pacarku Gak?!**")
  }, {
    description: "Animasi tembak.",
    usage: '{prefix}tembak'
  })

  registry.register('bundir', async ({ msg }) => {
    await editText(msg, "`Dadah Semuanya...`          \n　　　　　|\n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　／￣￣＼| \n＜ ´･ 　　 |＼ \n　|　３　 | 丶＼ \n＜ 、･　　|　　＼ \n　＼＿＿／∪ _ ∪) \n　　　　　 Ｕ Ｕ\n")
  }, {
    description: "Animasi bundir.",
    usage: '{prefix}bundir'
  })

  registry.register('awk', async ({ msg }) => {
    await editText(msg, "────██──────▀▀▀██\n──▄▀█▄▄▄─────▄▀█▄▄▄\n▄▀──█▄▄──────█─█▄▄\n─▄▄▄▀──▀▄───▄▄▄▀──▀▄\n─▀───────▀▀─▀───────▀▀\n`Awkwokwokwok..`")
  }, {
    description: "Animasi awk.",
    usage: '{prefix}awk'
  })

  registry.register('ular', async ({ msg }) => {
    await editText(msg, "░░░░▓\n░░░▓▓\n░░█▓▓█\n░██▓▓██\n░░██▓▓██\n░░░██▓▓██\n░░░░██▓▓██\n░░░░░██▓▓██\n░░░░██▓▓██\n░░░██▓▓██\n░░██▓▓██\n░██▓▓██\n░░██▓▓██\n░░░██▓▓██\n░░░░██▓▓██\n░░░░░██▓▓██\n░░░░██▓▓██\n░░░██▓▓██\n░░██▓▓██\n░██▓▓██\n░░██▓▓██\n░░░██▓▓██\n░░░░██▓▓██\n░░░░░██▓▓██\n░░░░██▓▓██\n░░░██▓▓██\n░░██▓▓██\n░██▓▓██\n░░██▓▓██\n░░░██▓▓██\n░░░░██▓▓██\n░░░░░██▓▓██\n░░░░██▓▓██\n░░░██▓▓██\n░░██▓▓██\n░██▓▓██\n░░██▓▓██\n░░░██▓▓██\n░░░░██▓▓██\n░░░░░██▓▓██\n░░░░██▓▓██\n░░░██▓▓██\n░░██▓▓██\n░██▓▓██\n░░██▓▓██\n░░░██▓▓██\n░░░░██▓▓██\n░░░░░██▓▓██\n░░░░██▓▓██\n░░░██▓▓██\n░░██▓▓██\n░██▓▓██\n░░██▓▓██\n░░░██▓▓██\n░░░░██▓▓██\n░░░░░██▓▓██\n░░░░██▓▓██\n░░░██▓▓██\n░░██▓▓██\n░██▓▓██\n░░██▓▓██\n░░░██▓▓██\n░░░░██▓▓██\n░░░░░██▓▓██\n░░░░██▓▓██\n░░░██▓▓██\n░░██▓▓██\n░░██▓▓██\n░░██▓▓██\n░░██▓▓██\n░░██▓▓██\n░░██▓▓██\n░░░██▓▓███\n░░░░██▓▓████\n░░░░░██▓▓█████\n░░░░░░██▓▓██████\n░░░░░░███▓▓███████\n░░░░░████▓▓████████\n░░░░█████▓▓█████████\n░░░█████░░░█████●███\n░░████░░░░░░░███████\n░░███░░░░░░░░░██████\n░░██░░░░░░░░░░░████\n░░░░░░░░░░░░░░░░███\n░░░░░░░░░░░░░░░░░░░\n")
  }, {
    description: "Animasi ular.",
    usage: '{prefix}ular'
  })

  registry.register('y', async ({ msg }) => {
    await editText(msg, "‡‡‡‡‡‡‡‡‡‡‡‡▄▄▄▄\n‡‡‡‡‡‡‡‡‡‡‡█‡‡‡‡█\n‡‡‡‡‡‡‡‡‡‡‡█‡‡‡‡█\n‡‡‡‡‡‡‡‡‡‡█‡‡‡‡‡█\n‡‡‡‡‡‡‡‡‡█‡‡‡‡‡‡█\n██████▄▄█‡‡‡‡‡‡████████▄\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█████‡‡‡‡‡‡‡‡‡‡‡‡██\n█████‡‡‡‡‡‡‡██████████\n")
  }, {
    description: "Animasi y.",
    usage: '{prefix}y'
  })

}
