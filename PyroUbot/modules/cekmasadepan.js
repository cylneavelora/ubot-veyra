import {
  editText,
  getTargetUser,
  displayUser,
  randomChoice,
  progressBar
} from './_shared.js'

export const meta = {
  title: 'Cek Masa Depan',
  description: 'Deteksi masa depan random untuk user reply/username.',
  usage: '{prefix}cmasadepan [@username] atau reply user',
  category: 'Fun',
  emoji: 'star'
}

const PASANGAN = ['1 Setia', '2', '3', '4', '5']
const ANAK = ['2 Anak', '3 Anak', '4 Anak', '5 Anak', '6 Anak', '7 Anak', '8 Anak']

function percent() {
  return Math.floor(Math.random() * 91) + 10
}

export async function run({ client, msg, args }) {
  const user = await getTargetUser(client, msg, args?.[0] || '')
  if (!user) return editText(msg, '❌ Gagal mendeteksi pengguna.')

  const jodoh = percent()
  const karir = percent()
  const warisan = percent()

  return editText(
    msg,
    `🃏 HASIL DETEKSI MASA DEPAN\n\n` +
    `👊 Subjek: ${displayUser(user)}\n` +
    `😘 Jodoh: [${jodoh}%] ${progressBar(jodoh)}\n` +
    `☀️ Karir: [${karir}%] ${progressBar(karir)}\n` +
    `💸 Warisan: [${warisan}%] ${progressBar(warisan)}\n\n` +
    `🫶 Jumlah Pasangan: ${randomChoice(PASANGAN)}\n` +
    `🍑 Jumlah Anak: ${randomChoice(ANAK)}`
  )
}
