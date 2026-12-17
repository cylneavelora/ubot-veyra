import { esc, randomChoice, richNotice } from './_richkit.js'

export const meta = {
  title: 'Animasi Rich',
  description: 'Konversi animasi source lama menjadi Full Rich tanpa emoji biasa.',
  usage: '{prefix}loveyou • {prefix}dino • {prefix}kocok • dll',
  category: 'Animasi',
  emoji: 'sparkle'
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
  "╔══╗ \n╚╗╔╝ \n╔╝╚╗ \n╚══╝ \n╔╗ \n║║╔═╦╦╦═╗ \n║╚╣║║║║╚╣ \n╚═╩═╩═╩═╝ \n╔╗╔╗  \n║╚╝╠═╦╦╗ \n╚╗╔╣║║║║ \n═╚╝╚═╩═╝",
  "╔══╗╔╗   \n╚╗╔╝║║╔═╦╦╦╔╗ \n╔╝╚╗║╚╣║║║║╔╣ \n╚══╝╚═╩═╩═╩═╝\n­­­­­­­­­­­­YOU",
  "╭╮╭╮╮╭╮╮╭╮╮╭╮╮ \n┃┃╰╮╯╰╮╯╰╮╯╰╮╯ \n┃┃╭┳┳╮╭┳╮ \n┃┃┃┃╭╮┣╮┃┃╭┫╭╮┃ \n┃╰╯┃╰╯┃┃╰╯┃┃╰┻┻╮ \n╰┻╯╰╯╰╯",
  "┊┊╭╮┊┊┊┊┊┊┊┊┊┊┊ \n╋╯┊┊┊┊┊┊┊┊┊┊┊ \n┊┊┃┊╭┳╮╭┓┊╭╮╭╮ \n╭╋╋╯┣╯┃┊┃╰╋╯ \n╰╯┊╰╯┊╰┛┊╰"
]
const ART = {
  "hmm": "┈┈╱▔▔▔▔▔╲┈┈┈HM┈HM\n┈╱┈┈╱▔╲╲╲▏┈┈┈HMMM\n╱┈┈╱╱▔▔▔▔▔╲╮┈┈\n▏┈▕┃▕╱▔╲╱▔╲▕╮┃┈┈\n▏┈▕╰▏▊▕▕▋▕▕╯┈┈\n╲┈┈╲╱▔╭╮▔▔┳╲╲┈┈┈\n┈╲┈┈▏╭╯▕▕┈┈┈\n┈┈╲┈╲▂▂▂▂▂▂╱╱┈┈┈\n┈┈┈┈▏┊┈┈┈┈┊┈┈┈╲\n┈┈┈┈▏┊┈┈┈┈┊▕╲┈┈╲\n┈╱▔╲▏┊┈┈┈┈┊▕╱▔╲▕\n┈▏┈┈┈╰┈┈┈┈╯┈┈┈▕▕\n┈╲┈┈┈╲┈┈┈┈╱┈┈┈╱┈╲\n┈┈╲┈┈▕▔▔▔▔▏┈┈╱╲╲╲▏\n┈╱▔┈┈▕┈┈┈┈▏┈┈▔╲▔▔\n┈╲▂▂▂╱┈┈┈┈╲▂▂▂╱┈ ",
  "heli": "▬▬▬.◙.▬▬▬ \n═▂▄▄▓▄▄▂ \n◢◤ █▀▀████▄▄▄▄◢◤ \n█▄ █ █▄ ███▀▀▀▀▀▀▀╬ \n◥█████◤ \n══╩══╩══ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ \n╬═╬ Hallo Semuanya :) \n╬═╬/ \n╬═╬/▌ \n╬═╬/ \\ \n",
  "tembak": "_/﹋\\_\n(҂`_´)\n<,︻╦╤ ҉\n_/﹋\\_\nMau Jadi Pacarku Gak?!",
  "bundir": "`Dadah Semuanya...`          \n　　　　　|\n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　　　　　| \n　／￣￣＼| \n＜ ´･ 　　 |＼ \n　|　３　 | 丶＼ \n＜ 、･　　|　　＼ \n　＼＿＿／∪ _ ∪) \n　　　　　 Ｕ Ｕ\n",
  "awk": "██▀▀▀██\n▄▀█▄▄▄▄▀█▄▄▄\n▄▀█▄▄██▄▄\n▄▄▄▀▀▄▄▄▄▀▀▄\n▀▀▀▀▀▀\n`Awkwokwokwok..`",
  "ya": "‡‡‡‡‡‡‡‡‡‡‡‡▄▄▄▄\n‡‡‡‡‡‡‡‡‡‡‡█‡‡‡‡█\n‡‡‡‡‡‡‡‡‡‡‡█‡‡‡‡█\n‡‡‡‡‡‡‡‡‡‡█‡‡‡‡‡█\n‡‡‡‡‡‡‡‡‡█‡‡‡‡‡‡█\n██████▄▄█‡‡‡‡‡‡████████▄\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡‡█\n▓▓▓▓▓▓█████‡‡‡‡‡‡‡‡‡‡‡‡██\n█████‡‡‡‡‡‡‡██████████\n",
  "bot": "╔╗╔╦══╦═╦═╦══╦═╦══╗\n║║║║══╣╦╣╬║╔╗║║╠╗╔╝\n║╚╝╠══║╩╣╗╣╔╗║║║║║\n╚══╩══╩═╩╩╩══╩═╝╚╝\n",
  "tank": "█۞███████]▄▄▄▄▄▄▄▄▄▄▃ \n▂▄▅█████████▅▄▃▂…\n[███████████████████]\n◥⊙▲⊙▲⊙▲⊙▲⊙▲⊙▲⊙◤\n",
  "babi": "┈┈┏╮╭┓┈╭╮\n┈┈┃┏┗┛┓┃╭┫Ngok ┃\n┈┈╰┓▋▋┏╯╯╰╯\n┈╭┻╮╲┗╮╭╮┈\n┈┃▎▎┃╲╲╲╲╲╲┣╯┈\n┈╰┳┻▅╯╲╲╲╲┃┈┈┈\n┈┈┈╰┳┓┏┳┓┏╯┈┈┈\n┈┈┈┈┈┗┻┛┗┻┛┈┈┈┈\n",
  "piss": "┈┈┈┈PEACE MAN┈┈┈┈\n┈┈┈┈┈┈╭╮╭╮┈┈┈┈┈┈\n┈┈┈┈┈┈┃┃┃┃┈┈┈┈┈┈\n┈┈┈┈┈┈┃┃┃┃┈┈┈┈┈┈\n┈┈┈┈┈┈┃┗┛┣┳╮┈┈┈┈\n┈┈┈┈┈╭┻┓┃┃┈┈┈┈\n┈┈┈┈┈┃╲┏╯┻┫┈┈┈┈\n┈┈┈┈┈╰╮╯┊┊╭╯┈┈┈┈\n",
  "spongebob": "╲┏┳┓╲╲\n╲┃◯┃╭┻┻╮╭┻┻╮┃╲╲\n╲┃╮┃┃╭╮┃┃╭╮┃┃╲╲\n╲┃╯┃┗┻┻┛┗┻┻┻┻╮╲\n╲┃◯┃╭╮╰╯┏┳╯╲\n╲┃╭┃╰┏┳┳┳┳┓◯┃╲╲\n╲┃╰┃◯╰┗┛┗┛╯╭┃╲╲\n",
  "ajg": "╥╭╮┳\n╢╭╮╭┫┃▋▋▅┣\n╢┃╰┫┈┈┈┈┈┃┃┈┈╰┫┣\n╢╰┫┈┈┈┈┈╰╯╰┳╯┣\n╢┊┊┃┏┳┳┓┏┳┫┊┊┣\n╨┗┛┗┛┗┛┗┛┻\n"
}

function artCard(rich, title, art, icon = 'sparkle') {
  return rich.reply(`
<h2>${rich.emoji(icon)} ${esc(title)}</h2>
<blockquote><code>${esc(art)}</code></blockquote>
<table bordered striped>
<tr><th>${rich.emoji('premium')} Mode</th><td><b>FULL RICH</b></td></tr>
<tr><th>${rich.emoji('check')} Emoji</th><td><b>PREMIUM CUSTOM</b></td></tr>
</table>`, {
    title,
    description: 'Rich Animation'
  })
}

export default function register({ registry }) {
  registry.register('loveyou', ({ rich }) =>
    artCard(rich, 'LOVE YOU', randomChoice(NOBLE) || 'I LOVE YOU', 'heart'),
  { description: 'ASCII love Rich.', usage: '{prefix}loveyou', emoji: 'heart' })

  for (const [command, title, icon] of [
    ['hmm','HMM','info'],
    ['heli','HELICOPTER','rocket'],
    ['tembak','TEMBAK','warning'],
    ['bundir','SCENE','cancel'],
    ['awk','AWK','sparkle'],
    ['ya','YA','check'],
    ['bot','BOT','premium'],
    ['tank','TANK','shield'],
    ['babi','ASCII BABI','info'],
    ['piss','PEACE','success'],
    ['spongebob','SPONGEBOB','star'],
    ['ajg','ASCII AJG','warning']
  ]) {
    registry.register(command, ({ rich }) =>
      artCard(rich, title, ART[command] || title, icon),
    { description: `${title} versi Full Rich.`, usage: `{prefix}${command}`, emoji: icon })
  }

  registry.register('ktl', ({ rich, rawArgs }) =>
    artCard(
      rich,
      'ASCII KTL',
      `⠀⠀${String(rawArgs || '*').slice(0, 3)}⠀⠀\n████████\n██    ██\n████████`,
      'warning'
    ),
  { description: 'ASCII KTL Rich.', usage: '{prefix}ktl [karakter]', emoji: 'warning' })

  registry.register('penis', ({ rich, rawArgs }) =>
    artCard(
      rich,
      'ASCII PENIS',
      `  ${String(rawArgs || '*').slice(0, 3)}${String(rawArgs || '*').slice(0, 3)}\n  ||\n  ||\n /  \\`,
      'warning'
    ),
  { description: 'ASCII meme Rich.', usage: '{prefix}penis [karakter]', emoji: 'warning' })

  registry.register('ange', ({ rich }) => richNotice(rich, {
    title: 'ANGE SEQUENCE',
    icon: 'fire',
    rows: [
      ['heart','Scene 1','<b>Ayang</b>'],
      ['fire','Scene 2','<b>Aku Ange</b>'],
      ['premium','Scene 3','<b>Ajak Picies</b>']
    ]
  }), { description: 'Sequence ange versi Rich.', usage: '{prefix}ange', emoji: 'fire' })

  registry.register('lipkol', ({ rich }) => richNotice(rich, {
    title: 'LIPKOL SEQUENCE',
    icon: 'heart',
    rows: [
      ['heart','Scene 1','<b>Ayang</b>'],
      ['sparkle','Scene 2','<b>Kangen</b>'],
      ['premium','Scene 3','<b>Pengen Slipkol</b>']
    ]
  }), { description: 'Sequence lipkol versi Rich.', usage: '{prefix}lipkol', emoji: 'heart' })

  registry.register('nakal', ({ rich }) => richNotice(rich, {
    title: 'NAKAL SEQUENCE',
    icon: 'warning',
    rows: [
      ['premium','Scene 1','<b>Ayang</b>'],
      ['warning','Scene 2','<b>Nakal Banget</b>'],
      ['cancel','Scene 3','<b>Aku Gak Like</b>'],
      ['cancel','Scene 4','<b>Pokoknya Gak Like</b>']
    ]
  }), { description: 'Sequence nakal versi Rich.', usage: '{prefix}nakal', emoji: 'warning' })

  registry.register('kocok', ({ rich }) => artCard(
    rich,
    'KOCOK SEQUENCE',
    '8====D\n8===D\n8==D\n8=D\n8====D\nCROOT',
    'fire'
  ), { description: 'Animasi source lama diringkas ke Rich card.', usage: '{prefix}kocok', emoji: 'fire' })

  registry.register('dino', ({ rich }) => artCard(
    rich,
    'DINO CHASE',
    'RUNNER                         DINO\nRUNNER                    DINO\nRUNNER               DINO\nRUNNER          DINO\nRUNNER     DINO\nEND',
    'rocket'
  ), { description: 'Dino chase versi Rich.', usage: '{prefix}dino', emoji: 'rocket' })

  registry.register('nah', ({ rich }) => richNotice(rich, {
    title: 'NAH',
    icon: 'heart',
    rows: [
      ['heart','Scene 1','<b>Ini Buat Kamu</b>'],
      ['cancel','Scene 2','<b>Tapi Bohong</b>']
    ]
  }), { description: 'Nah love sequence versi Rich.', usage: '{prefix}nah', emoji: 'heart' })
}
