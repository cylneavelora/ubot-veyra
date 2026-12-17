import {
  animate,
  editText,
  replyText,
  randomChoice
} from './_shared.js'

export const meta = {
  title: 'Animasi',
  description: 'Kumpulan animasi dan ASCII dari module Python lama.',
  usage: '{prefix}dino • {prefix}loveyou • {prefix}kocok • dll',
  category: 'Animasi',
  emoji: 'rocket'
}

const NOBLE = [
  "╲╲╲┏┓╭╮╱╱╱\n╲╲╲┗┓┏┛┃╭╮┃╱╱╱\n╲╲╲╲┃┃┏┫┃╭┻┻┓╱╱\n╱╱╱┏╯╰╯┃╰┫┏╯╱╱\n╱╱┏┻┳┳┻┫┗┓╱╱╱\n╱╱╰┓┃┃╲┏┫┏┛╲╲╲\n╱╱╱╱┃╰╯╲┃┃┗╮╲╲\n╱╱╱╱╰╯╰┛╲╲",
  "┏╮\n┃▔┃▂▂┏┓┏┳┓\n┃▂┣┻╮┃┃▂┃▂┏╯\n┃▔┃▔╭╮▔┃┃┃▔┃▔┗┓\n┃▂┃▂╰╯▂┃┗╯▂┃▂▂▂┃\n┃▔┗╮┃▔▔▔┃▔┏╯\n┃▂▂▂▂▂┣╯▂▂▂┃▂┗╮\n┗┻┻┛",
  "┏┓┏┳┳┳┓\n┃┗┫╋┣┓┃┏┫┻┫\n┗┻┛┗┛┗┛\n­­­­­­­­­YOU",
  "╦╔╗╗╔╔ \n║║║║║╠ \n╚═╚╝╚╝╚ \n╦╦╔╗╦╦   \n╚╦╝║║║║ \n╩╚╝╚╝",
  "╔══╗....<3 \n╚╗╔╝..('\\../') \n╔╝╚╗..( . ) \n╚══╝..(,,)(,,) \n╔╗╔═╦╦╦═╗ ╔╗╔╗ \n║╚╣║║║║╩╣ ║╚╝║ \n╚═╩═╩═╩═╝ ╚══╝",
  "░I░L░O░V░E░Y░O░U░",
  "┈┈╭╱▔▔▔▔╲╮┈┈┈\n┈┈╰╱╭▅╮╭▅╮╲╯┈┈┈\n╳┈┈▏╰┈▅▅┈╯▕┈┈┈┈\n┈┈┈╲┈╰╯┈╱┈┈╳┈\n┈┈┈╱╱▔╲╱▔╲╲┈┈┈┈\n┈╭╮▔▏┊┊▕▔╭╮┈╳\n┈┃┊┣▔╲┊┊╱▔┫┊┃┈┈\n┈╰╲╱╯┈╳",
  "╔ღ═╗╔╗\n╚╗╔╝║║ღ═╦╦╦═ღ\n╔╝╚╗ღ╚╣║║║║╠╣\n╚═ღ╝╚═╩═╩ღ╩═╝",
  "╔══╗ \n╚╗╔╝ \n╔╝(¯'v'¯) \n╚══'.¸./\n╔╗╔═╦╦╦═╗ ╔╗╔╗ \n║╚╣║║║║╩╣ ║╚╝║ \n╚═╩═╩═╩═╝ ╚══╝",
  "╔╗ \n║║╔═╦═╦═╦═╗ ╔╦╗ \n║╚╣╬╠╗║╔╣╩╣ ║║║ \n╚═╩═╝╚═╝╚═╝ ╚═╝ \n╔═╗ \n║═╬═╦╦╦═╦═╦═╦═╦═╗ \n║╔╣╬║╔╣╩╬╗║╔╣╩╣╔╝ \n╚╝╚═╩╝╚═╝╚═╝╚═╩╝",
  "╔══╗ \n╚╗╔╝ \n╔╝╚╗ \n╚══╝ \n╔╗ \n║║╔═╦╦╦═╗ \n║╚╣║║║║╚╣ \n╚═╩═╩═╩═╝ \n╔╗╔╗ ♥️ \n║╚╝╠═╦╦╗ \n╚╗╔╣║║║║ \n═╚╝╚═╩═╝",
  "╔══╗╔╗  ♡ \n╚╗╔╝║║╔═╦╦╦╔╗ \n╔╝╚╗║╚╣║║║║╔╣ \n╚══╝╚═╩═╩═╩═╝\n­­­­­­­­­­­­YOU",
  "╭╮╭╮╮╭╮╮╭╮╮╭╮╮ \n┃┃╰╮╯╰╮╯╰╮╯╰╮╯ \n┃┃╭┳┳╮╭┳╮ \n┃┃┃┃╭╮┣╮┃┃╭┫╭╮┃ \n┃╰╯┃╰╯┃┃╰╯┃┃╰┻┻╮ \n╰┻╯╰╯╰╯",
  "┊┊╭╮┊┊┊┊┊┊┊┊┊┊┊ \n╋╯┊┊┊┊┊┊┊┊┊┊┊ \n┊┊┃┊╭┳╮╭┓┊╭╮╭╮ \n╭╋╋╯┣╯┃┊┃╰╋╯ \n╰╯┊╰╯┊╰┛┊╰"
]

export default function register({ registry }) {

  registry.register('loveyou', async ({ msg }) => {
    await replyText(msg, randomChoice(NOBLE) || 'I LOVE YOU 💞')
  }, {
    description: 'ASCII I Love You random.',
    usage: '{prefix}loveyou'
  })

  registry.register('ktl', async ({ msg, rawArgs }) => {
    const e = String(rawArgs || '⡀').slice(0, 4)
    await replyText(msg,
      `⡀⡀⡀${e}${e}${e}\n` +
      `⡀⡀${e}⠀⠀${e}\n` +
      `⡀${e}⠀⠀⠀⠀${e}\n` +
      `⡀${e}⠀⠀⠀⠀${e}\n` +
      `⡀⡀${e}⠀⠀${e}\n` +
      `⡀⡀⡀${e}${e}`
    )
  }, {
    description: 'ASCII meme, bisa diberi emoji pengganti.',
    usage: '{prefix}ktl [emoji]'
  })

  registry.register('penis', async ({ msg, rawArgs }) => {
    const e = String(rawArgs || '😋').slice(0, 4)
    await replyText(msg,
      `⠀⠀${e}${e}\n` +
      `⠀⠀${e}${e}\n` +
      `⠀⠀${e}${e}\n` +
      `⠀${e}${e}${e}${e}\n` +
      `${e}${e}${e}${e}${e}${e}`
    )
  }, {
    description: 'ASCII meme, bisa diberi emoji pengganti.',
    usage: '{prefix}penis [emoji]'
  })

  registry.register('hmm', async ({ msg }) => {
    await replyText(msg, "┈┈╱▔▔▔▔▔╲┈┈┈HM┈HM\n┈╱┈┈╱▔╲╲╲▏┈┈┈HMMM\n╱┈┈╱╱▔▔▔▔▔╲╮┈┈\n▏┈▕┃▕╱▔╲╱▔╲▕╮┃┈┈\n▏┈▕╰▏▊▕▕▋▕▕╯┈┈\n╲┈┈╲╱▔╭╮▔▔┳╲╲┈┈┈\n┈╲┈┈▏╭╯▕▕┈┈┈\n┈┈╲┈╲▂▂▂▂▂▂╱╱┈┈┈\n┈┈┈┈▏┊┈┈┈┈┊┈┈┈╲\n┈┈┈┈▏┊┈┈┈┈┊▕╲┈┈╲\n┈╱▔╲▏┊┈┈┈┈┊▕╱▔╲▕\n┈▏┈┈┈╰┈┈┈┈╯┈┈┈▕▕\n┈╲┈┈┈╲┈┈┈┈╱┈┈┈╱┈╲\n┈┈╲┈┈▕▔▔▔▔▏┈┈╱╲╲╲▏\n┈╱▔┈┈▕┈┈┈┈▏┈┈▔╲▔▔\n┈╲▂▂▂╱┈┈┈┈╲▂▂▂╱┈ ")
  }, {
    description: "Animasi hmm.",
    usage: '{prefix}hmm'
  })

  registry.register('heli', async ({ msg }) => {
    await replyText(msg, "▬▬▬.◙.▬▬▬ \n═▂▄▄▓▄▄▂ \n◢◤ █▀▀████▄▄▄▄◢◤ \n█▄ █ █▄ ███▀▀▀▀▀▀▀╬ \n◥█████◤ \n══╩══╩══ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ Hallo Semuanya :) \n╬═╬☻/ \n╬═╬/▌ \n╬═╬/ \\ \n")
  }, {
    description: "Animasi heli.",
    usage: '{prefix}heli'
  })

  registry.register('tembak', async ({ msg }) => {
    await replyText(msg, "_/﹋\\_\n(҂`_´)\n<,︻╦╤ ҉\n_/﹋\\_\nMau Jadi Pacarku Gak?!")
  }, {
    description: "Animasi tembak.",
    usage: '{prefix}tembak'
  })

  registry.register('bundir', async ({ msg }) => {
    await replyText(msg, "`Dadah Semuanya...`          \n　　　　　|\n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　／￣￣＼| \n＜ ´･ 　　 |＼ \n　|　３　 | 丶＼ \n＜ 、･　　|　　＼ \n　＼＿＿／∪ _ ∪) \n　　　　　 Ｕ Ｕ\n")
  }, {
    description: "Animasi bundir.",
    usage: '{prefix}bundir'
  })

  registry.register('awk', async ({ msg }) => {
    await replyText(msg, "██▀▀▀██\n▄▀█▄▄▄▄▀█▄▄▄\n▄▀█▄▄██▄▄\n▄▄▄▀▀▄▄▄▄▀▀▄\n▀▀▀▀▀▀\n`Awkwokwokwok..`")
  }, {
    description: "Animasi awk.",
    usage: '{prefix}awk'
  })

  registry.register('ya', async ({ msg }) => {
    await replyText(msg, "‡‡‡‡‡‡‡‡‡‡‡‡▄▄▄▄\n‡‡‡‡‡‡‡‡‡‡‡█‡‡‡‡█\n‡‡‡‡‡‡‡‡‡‡‡█‡‡‡‡█\n‡‡‡‡‡‡‡‡‡‡█‡‡‡‡‡█\n‡‡‡‡‡‡‡‡‡█‡‡‡‡‡‡█\n██████▄▄█‡‡‡‡‡‡████████▄\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█████‡‡‡‡‡‡‡‡‡‡‡‡██\n█████‡‡‡‡‡‡‡██████████\n")
  }, {
    description: "Animasi ya.",
    usage: '{prefix}ya'
  })

  registry.register('bot', async ({ msg }) => {
    await replyText(msg, "╔╗╔╦══╦═╦═╦══╦═╦══╗\n║║║║══╣╦╣╬║╔╗║║╠╗╔╝\n║╚╝╠══║╩╣╗╣╔╗║║║║║\n╚══╩══╩═╩╩╩══╩═╝╚╝\n")
  }, {
    description: "Animasi bot.",
    usage: '{prefix}bot'
  })

  registry.register('tank', async ({ msg }) => {
    await replyText(msg, "█۞███████]▄▄▄▄▄▄▄▄▄▄▃ \n▂▄▅█████████▅▄▃▂…\n[███████████████████]\n◥⊙▲⊙▲⊙▲⊙▲⊙▲⊙▲⊙◤\n")
  }, {
    description: "Animasi tank.",
    usage: '{prefix}tank'
  })

  registry.register('babi', async ({ msg }) => {
    await replyText(msg, "┈┈┏╮╭┓┈╭╮\n┈┈┃┏┗┛┓┃╭┫Ngok ┃\n┈┈╰┓▋▋┏╯╯╰╯\n┈╭┻╮╲┗╮╭╮┈\n┈┃▎▎┃╲╲╲╲╲╲┣╯┈\n┈╰┳┻▅╯╲╲╲╲┃┈┈┈\n┈┈┈╰┳┓┏┳┓┏╯┈┈┈\n┈┈┈┈┈┗┻┛┗┻┛┈┈┈┈\n")
  }, {
    description: "Animasi babi.",
    usage: '{prefix}babi'
  })

  registry.register('ange', async ({ msg }) => {
    await animate(msg, [
  "Ayanggg 😖",
  "Aku Ange 😫",
  "Ayuukk Picies Yang 🤤"
], 2000, { repeat: 1 })
  }, {
    description: "Animasi ange.",
    usage: '{prefix}ange'
  })

  registry.register('lipkol', async ({ msg }) => {
    await animate(msg, [
  "Ayanggg 😖",
  "Kangeeen 👉👈",
  "Pingiinn Slipkool Yaaang 🥺👉👈"
], 2000, { repeat: 1 })
  }, {
    description: "Animasi lipkol.",
    usage: '{prefix}lipkol'
  })

  registry.register('nakal', async ({ msg }) => {
    await animate(msg, [
  "Ayanggg ih🥺",
  "Nakal Banget Dah Ayang 🥺",
  "Aku Gak Like Ayang 😠",
  "Pokoknya Aku Gak Like Ih 😠"
], 2000, { repeat: 1 })
  }, {
    description: "Animasi nakal.",
    usage: '{prefix}nakal'
  })

  registry.register('piss', async ({ msg }) => {
    await replyText(msg, "┈┈┈┈PEACE MAN┈┈┈┈\n┈┈┈┈┈┈╭╮╭╮┈┈┈┈┈┈\n┈┈┈┈┈┈┃┃┃┃┈┈┈┈┈┈\n┈┈┈┈┈┈┃┃┃┃┈┈┈┈┈┈\n┈┈┈┈┈┈┃┗┛┣┳╮┈┈┈┈\n┈┈┈┈┈╭┻┓┃┃┈┈┈┈\n┈┈┈┈┈┃╲┏╯┻┫┈┈┈┈\n┈┈┈┈┈╰╮╯┊┊╭╯┈┈┈┈\n")
  }, {
    description: "Animasi piss.",
    usage: '{prefix}piss'
  })

  registry.register('spongebob', async ({ msg }) => {
    await replyText(msg, "╲┏┳┓╲╲\n╲┃◯┃╭┻┻╮╭┻┻╮┃╲╲\n╲┃╮┃┃╭╮┃┃╭╮┃┃╲╲\n╲┃╯┃┗┻┻┛┗┻┻┻┻╮╲\n╲┃◯┃╭╮╰╯┏┳╯╲\n╲┃╭┃╰┏┳┳┳┳┓◯┃╲╲\n╲┃╰┃◯╰┗┛┗┛╯╭┃╲╲\n")
  }, {
    description: "Animasi spongebob.",
    usage: '{prefix}spongebob'
  })

  registry.register('kocok', async ({ msg }) => {
    await animate(msg, [
  "KOCOKINNNN DONG SAYANKKKKK🤤🤤🥵🥵",
  "8✊====D",
  "8=✊===D",
  "8==✊==D",
  "8===✊=D",
  "8====✊D",
  "8===✊=D",
  "8==✊==D",
  "8=✊===D",
  "8✊====D",
  "8=✊===D",
  "8==✊==D",
  "8===✊=D",
  "8====✊D",
  "8===✊=D",
  "8==✊==D",
  "8=✊===D",
  "8✊====D",
  "8=✊===D",
  "8==✊==D",
  "8===✊=D",
  "8====✊D💦",
  "8===✊=D💦💦",
  "8==✊==D💦💦💦",
  "8=✊===D💦💦💦💦",
  "8✊====D💦💦💦💦💦",
  "8=✊====D💦💦💦💦💦💦",
  "8==✊==D💦💦💦💦💦💦💦",
  "8===✊=D💦💦💦💦💦💦💦💦",
  "8====✊D💦💦💦💦💦💦💦💦",
  "**CROOTTTT**",
  "**CROOTTTT AAAHHH BASAHH.....**",
  "**AHHH ENAKKKKK SAYANGGGG🤤🤤🥵🥵**"
], 220, { repeat: 1 })
  }, {
    description: "Animasi kocok.",
    usage: '{prefix}kocok'
  })

  registry.register('dino', async ({ msg }) => {
    await animate(msg, [
  "`DIN DINNN.....`",
  "`DINOOOOSAURUSSSSS!!`",
  "`🏃                        🦖`",
  "`🏃                       🦖`",
  "`🏃                      🦖`",
  "`🏃                     🦖`",
  "`🏃   `LARII`          🦖`",
  "`🏃                   🦖`",
  "`🏃                  🦖`",
  "`🏃                 🦖`",
  "`🏃                🦖`",
  "`🏃               🦖`",
  "`🏃              🦖`",
  "`🏃             🦖`",
  "`🏃            🦖`",
  "`🏃           🦖`",
  "`🏃WOARGH!   🦖`",
  "`🏃           🦖`",
  "`🏃            🦖`",
  "`🏃             🦖`",
  "`🏃              🦖`",
  "`🏃               🦖`",
  "`🏃                🦖`",
  "`🏃                 🦖`",
  "`🏃                  🦖`",
  "`🏃                   🦖`",
  "`🏃                    🦖`",
  "`🏃                     🦖`",
  "`🏃  Huh-Huh           🦖`",
  "`🏃                   🦖`",
  "`🏃                  🦖`",
  "`🏃                 🦖`",
  "`🏃                🦖`",
  "`🏃               🦖`",
  "`🏃              🦖`",
  "`🏃             🦖`",
  "`🏃            🦖`",
  "`🏃           🦖`",
  "`🏃          🦖`",
  "`🏃         🦖`",
  "`DIA SEMAKIN MENDEKAT!!!`",
  "`🏃       🦖`",
  "`🏃      🦖`",
  "`🏃     🦖`",
  "`🏃    🦖`",
  "`Dahlah Pasrah Aja`",
  "`🧎🦖`",
  "`-TAMAT-`"
], 140, { repeat: 1 })
  }, {
    description: "Animasi dino.",
    usage: '{prefix}dino'
  })

  registry.register('ajg', async ({ msg }) => {
    await replyText(msg, "╥╭╮┳\n╢╭╮╭┫┃▋▋▅┣\n╢┃╰┫┈┈┈┈┈┃┃┈┈╰┫┣\n╢╰┫┈┈┈┈┈╰╯╰┳╯┣\n╢┊┊┃┏┳┳┓┏┳┫┊┊┣\n╨┗┛┗┛┗┛┗┛┻\n")
  }, {
    description: "Animasi ajg.",
    usage: '{prefix}ajg'
  })

  registry.register('nah', async ({ msg }) => {
    await animate(msg, [
  "`\n(\\_/)``\n(●_●)``\n />💖 *Ini Buat Kamu`",
  "`\n(\\_/)``\n(●_●)``\n💖<\\  *Tapi Bo'ong`"
], 2000, { repeat: 1 })
  }, {
    description: "Animasi nah.",
    usage: '{prefix}nah'
  })

}
