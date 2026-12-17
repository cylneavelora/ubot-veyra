import { editText, formatError } from './_shared.js'

export const meta = {
  title: 'User Dana',
  description: 'Mengecek data akun DANA dari nomor melalui API sumber.',
  usage: '{prefix}checkdana <nomor>',
  category: 'Tools',
  emoji: 'info'
}

function pretty(value) {
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export async function run({ msg, args, prefix }) {
  const number = String(args?.[0] || '').trim()

  if (!number) {
    return editText(
      msg,
      `❌ Gunakan format:\n${prefix}checkdana 085xxxxxxxx`
    )
  }

  await editText(msg, '🔍 Processing data DANA...')

  try {
    const response = await fetch(
      `https://api.siputzx.my.id/api/check/dana?account_number=${encodeURIComponent(number)}`,
      { signal: AbortSignal.timeout(20000) }
    )

    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    const json = await response.json()
    if (!('data' in json)) {
      return editText(msg, '❌ Data tidak ditemukan pada response API.')
    }

    const result = pretty(json.data)
    return editText(
      msg,
      `💳 DATA PAYMENT DANA\n\n${result.slice(0, 3500)}`
    )
  } catch (error) {
    return editText(msg, `❌ Gagal cek DANA.\n${formatError(error)}`)
  }
}
