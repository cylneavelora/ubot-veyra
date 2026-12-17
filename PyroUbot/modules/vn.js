import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'VN',
  description: 'Ubah text Indonesia menjadi voice note seperti fitur /vn pada bot.js.',
  usage: '{prefix}vn <text>',
  category: 'Audio',
  emoji: 'voice'
}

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
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  ).replace(/https?:\/\/\S+/gi, '[PRIVATE]').slice(0, 220)
}

function ttsUrl(text) {
  const q = new URLSearchParams({
    ie: 'UTF-8',
    client: 'tw-ob',
    tl: 'id',
    q: text
  })
  return `https://translate.google.com/translate_tts?${q}`
}

async function fetchAudio(text) {
  const response = await fetch(ttsUrl(text), {
    redirect: 'follow',
    signal: AbortSignal.timeout(30000),
    headers: {
      'User-Agent': 'Mozilla/5.0 CelineUserbot/VN',
      'Accept': 'audio/mpeg,audio/*;q=0.9,*/*;q=0.5'
    }
  })
  if (!response.ok) throw new Error(`TTS_HTTP_${response.status}`)
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('TTS_AUDIO_EMPTY')
  return buffer
}

export async function run({ client, msg, rawArgs, prefix, rich }) {
  const text = String(rawArgs || '').trim()
  if (!text) {
    return rich.reply(`
<h2>${rich.emoji('voice')} VN • TEXT TO VOICE</h2>
<table bordered striped>
<tr><th>${rich.emoji('code')} Format</th><td><code>${esc(prefix)}vn text luu</code></td></tr>
<tr><th>${rich.emoji('info')} Bahasa</th><td><b>INDONESIA</b></td></tr>
</table>`, {
      title: 'VN', description: 'Masukkan text yang ingin dijadikan voice note.'
    })
  }

  if (text.length > 200) {
    return rich.reply(`
<h2>${rich.emoji('warning')} VN • TEXT TERLALU PANJANG</h2>
<table bordered striped>
<tr><th>${rich.emoji('stats')} Panjang</th><td><b>${text.length}</b></td></tr>
<tr><th>${rich.emoji('info')} Maksimal</th><td><b>200 karakter</b></td></tr>
</table>`, { title: 'VN', description: 'Text maksimal 200 karakter.' })
  }

  try {
    const audio = await fetchAudio(text)
    await client.sendMedia(
      msg.chat.id,
      InputMedia.voice(audio, {
        fileName: `meymell_vn_${Date.now()}.mp3`,
        fileMime: 'audio/mpeg'
      }),
      { replyTo: msg.id }
    )
  } catch (error) {
    console.error('[VN ERROR]', errText(error))
    return rich.reply(`
<h2>${rich.emoji('cancel')} VN GAGAL</h2>
<table bordered striped>
<tr><th>${rich.emoji('warning')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>`, { title: 'VN Gagal', description: errText(error) })
  }
}

export default function register({ registry }) {
  registry.register('vn', run, {
    primary: 'vn',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
