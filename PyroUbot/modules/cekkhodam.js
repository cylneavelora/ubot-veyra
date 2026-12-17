import { editText, randomChoice } from './_shared.js'

export const meta = {
  title: 'Cek Khodam',
  description: 'Cek khodam random berdasarkan nama.',
  usage: '{prefix}cekkhodam <nama>',
  category: 'Fun',
  emoji: 'star'
}

const KHODAM = [
  '🐉 Naga Emas', '🔥 Macan Putih', '🌊 Siluman Air', '🦅 Garuda Sakti',
  '⚡ Harimau Petir', '🌓 Jin Penjaga', '🌿 Roh Alam', '🪨 Batu Bertuah',
  'Sandal Jepit', 'Jin Coklat Batangan', 'Batu Bata', 'Kancing Baju',
  'Es Krim', 'Ketoprak', 'Soto Madura', 'Remot TV', 'Knalpot Racing',
  'Bihun', 'Kuyang', 'Nyi Blorong', 'Satpam Komplek', 'Tusuk Sate',
  'Tutup Odol', 'Bebek Sumbing', 'Sapi Sumbing', 'Ultraman Pink',
  'Sabun Bolong', 'Tai Ayam', 'Burung Puyuh', 'Roti Aoka'
]

export async function run({ msg, rawArgs, prefix }) {
  const nama = String(rawArgs || '').trim()
  if (!nama) {
    return editText(msg, `⚠️ Format: ${prefix}cekkhodam <nama>`)
  }

  const result = randomChoice(KHODAM)
  return editText(
    msg,
    `🔮 HASIL CEK KHODAM\n\n🧑 Nama: ${nama}\n🪄 Khodam: ${result}`
  )
}
