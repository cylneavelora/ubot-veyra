import { sendPending, clearPending } from '../core/helpers/pending.js'
import { registerMediaAction } from '../core/helpers/media-actions.js'

export const meta = {
  title: 'FAKE DANA',
  description: 'Membuat tampilan saldo DANA palsu dari nominal yang kamu masukkann.',
  usage: '{prefix}fakedana <nominal>',
  category: 'Canvas',
  emoji: 'premium',
  aliases: ['fakedana']
}

const API_BASE = String(
  process.env.FAKE_DANA_API ||
  'http://api.ikyyxd.my.id/canvas/fakedana'
).trim()

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function errText(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220)
}

function normalizeAmount(raw = '') {
  const digits = String(raw ?? '').replace(/\D+/g, '')
  if (!digits) return ''

  const number = Number(digits)
  if (!Number.isFinite(number) || number <= 0) return ''

  return new Intl.NumberFormat('id-ID')
    .format(number)
    .replace(/,/g, '.')
}

function buildImageUrl(amount = '') {
  if (!amount) return ''
  return `${API_BASE}?amount=${encodeURIComponent(amount)}`
}

function usageHtml(rich, prefix = '.') {
  const usageLine = `${prefix}fakedana <nominal>`
  const example = `${prefix}fakedana 100.838`
  return `
<h2>${rich.emoji('rocket')} Cara Pakai .fakedana</h2>
<p>Generate tampilan saldo DANA palsu dari nominal yang kamu kirim.</p>
<pre>${esc(usageLine)}</pre>
<blockquote>${rich.emoji('sparkle')} Contoh: <code>${esc(example)}</code></blockquote>
<table bordered striped>
<tr><th>${rich.emoji('star')} Creator</th><td><b>MEYMELL</b></td></tr>
<tr><th>${rich.emoji('check')} Output</th><td><b>FOTO + RICH TEXT</b></td></tr>
</table>`.trim()
}

function resultHtml(rich, amount, imageUrl) {
  return `
<figure><img src="${esc(imageUrl)}"/><figcaption>${rich.emoji('star')} HASIL FAKE DANA</figcaption></figure>
<h1>${rich.emoji('rocket')} FAKE DANA</h1>
<table bordered striped>
<tr><th>${rich.emoji('tag')} Nominal</th><td><b>Rp ${esc(amount)}</b></td></tr>
<tr><th>${rich.emoji('star')} Creator</th><td><b>MEYMELL</b></td></tr>
<tr><th>${rich.emoji('check')} Status</th><td><b>READY</b></td></tr>
</table>
<p>${rich.emoji('sparkle')} Tekan <b>AMBIL FOTO</b> untuk mengirim foto polos tanpa caption.</p>
<footer>${rich.emoji('check')} FAKE DANA • MEYMELL</footer>`.trim()
}

function errorHtml(rich, prefix, error) {
  return `
<h1>${rich.emoji('cancel')} FAKE DANA</h1>
<table bordered striped>
<tr><th>${rich.emoji('module')} Format</th><td><code>${esc(prefix)}fakedana 100.838</code></td></tr>
<tr><th>${rich.emoji('cancel')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<footer>${rich.emoji('cancel')} FAKE DANA • FAILED</footer>`.trim()
}

export async function run({ self, msg, prefix, rich, rawArgs, client }) {
  const amount = normalizeAmount(rawArgs)

  if (!amount) {
    return rich.reply(usageHtml(rich, prefix), {
      title: 'FAKE DANA',
      description: 'Masukkan nominal untuk membuat fake saldo.'
    })
  }

  const pending = await sendPending(msg, client, 'Memproses Fake Dana…')

  try {
    const imageUrl = buildImageUrl(amount)
    if (!imageUrl) throw new Error('FAKE_DANA_URL_EMPTY')

    const callbackData = registerMediaAction({
      ownerId: self?.id,
      chatId: msg?.chat?.id,
      kind: 'photo',
      url: imageUrl,
      fileName: `fakedana_${String(amount).replace(/\D+/g, '')}.jpg`,
      label: `Fake DANA Rp ${amount}`
    })

    await clearPending(client, pending)
  return rich.reply(resultHtml(rich, amount, imageUrl), {
      title: 'FAKE DANA',
      description: `Fake saldo Rp ${amount}`,
      thumbnailUrl: imageUrl,
      replyMarkup: {
        inline_keyboard: [[
          rich.button('AMBIL FOTO', {
            callbackData,
            style: 'success',
            emoji: 'rocket'
          })
        ]]
      }
    })
  } catch (error) {
    console.error('[FAKE DANA ERROR]', error?.stack || error?.message || error)

    await clearPending(client, pending)
  return rich.reply(errorHtml(rich, prefix, error), {
      title: 'FAKE DANA • Gagal',
      description: 'Tidak bisa membuat fake dana saat ini.'
    })
  }
}

export default function register({ registry }) {
  registry.register(['fakedana'], run, {
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    aliases: meta.aliases
  })
}
