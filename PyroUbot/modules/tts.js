import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'TTS LENGKAP',
  description: 'Ubah teks menjadi beberapa suara TTS dan kirim hanya audio yang berhasil.',
  usage: '{prefix}tts <text>',
  category: 'AI Audio',
  emoji: 'premium',
  aliases: ['ttslegkap', 'tts-lengkap']
}

const API_URL = 'https://api-faa.my.id/faa/tts-legkap'

const API_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.TTS_LENGKAP_TIMEOUT_MS || 90000)
)

const AUDIO_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.TTS_LENGKAP_AUDIO_TIMEOUT_MS || 60000)
)

const MAX_TEXT_LENGTH = Math.max(
  100,
  Math.min(
    1500,
    Number(process.env.TTS_LENGKAP_MAX_TEXT || 1200)
  )
)

const RICH_EMOJI = {
  stats: "5231200819986047254",
  fire: "5424972470023104089",
  check: "5206607081334906820",
  urgent: "5224607267797606837",
  news: "5456140674028019486",
  admin: "6269097065976961361",
  support: "6120933257044300971",
  sender: "5334998226636390258",
  red: "6122945749870187150",
  green: "5861665979968262792",
  bughdr: "6309739615649538026",
  proses: "5316698440434989602",
  effn: "6104969812792842196",
  effx: "5411590687663608498",
  cd: "6084396322444544568",
  dtk: "6044024639179460298",
  stusr: "5330237710655306682",
  pux: "6125115309650089324",
  fray: "6255963721705719771",
  ausr: "6120541225314426828",
  anam: "6012525821477000612",
  atps: "5857472077547703742",
  aver: "6282641460093260838",
  amode: "6266851803103499415",
  adev: "5830294593945475468",
  multi: "6064617293671831675"
}

const RICH_EMOJI_FALLBACK = {
  stats: "📊",
  fire: "🔥",
  check: "✅",
  urgent: "⚠️",
  news: "📰",
  admin: "🛡️",
  support: "💬",
  sender: "👤",
  red: "🔴",
  green: "🟢",
  bughdr: "🐞",
  proses: "⚙️",
  effn: "✨",
  effx: "💫",
  cd: "⏳",
  dtk: "⏱️",
  stusr: "👥",
  pux: "💎",
  fray: "⚡",
  ausr: "🙋",
  anam: "🏷️",
  atps: "📌",
  aver: "✅",
  amode: "🔧",
  adev: "🧑‍💻",
  multi: "🎯"
}

const CORE_EMOJI_POOL = [
  'premium',
  'sparkle',
  'star',
  'check',
  'folder',
  'pay',
  'time',
  'status',
  'info',
  'rocket',
  'shield',
  'chart',
  'user',
  'image',
  'calendar',
  'location',
  'success',
  'warning',
  'database',
  'code'
]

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

function customPremiumEmoji(key) {
  const id = RICH_EMOJI[key]
  if (!id) return ''

  return `<tg-emoji emoji-id="${id}">${RICH_EMOJI_FALLBACK[key] || '✨'}</tg-emoji>`
}

function shuffleArray(input = []) {
  const rows = [...input]

  for (
    let index = rows.length - 1;
    index > 0;
    index--
  ) {
    const randomIndex =
      Math.floor(
        Math.random() *
        (index + 1)
      )

    ;[
      rows[index],
      rows[randomIndex]
    ] = [
      rows[randomIndex],
      rows[index]
    ]
  }

  return rows
}

function createPremiumEmojiDeck(rich) {
  const custom =
    Object.keys(RICH_EMOJI)
      .map(
        (key) => ({
          type: 'custom',
          key
        })
      )

  const core =
    CORE_EMOJI_POOL
      .map(
        (key) => ({
          type: 'core',
          key
        })
      )

  let deck =
    shuffleArray([
      ...custom,
      ...core
    ])

  return function emoji() {
    if (!deck.length) {
      deck =
        shuffleArray([
          ...custom,
          ...core
        ])
    }

    const item =
      deck.shift()

    if (item?.type === 'custom') {
      return customPremiumEmoji(
        item.key
      )
    }

    try {
      return rich.emoji(
        item?.key ||
        'sparkle'
      )
    } catch {
      return '✨'
    }
  }
}

function safeFileName(value = '') {
  const clean =
    String(value || 'tts')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 70)

  return clean || 'tts'
}

async function getReplyText(
  client,
  msg
) {
  try {
    const replied =
      await client.getReplyTo(
        msg
      )

    return String(
      replied?.text ||
      replied?.caption ||
      replied?.message ||
      replied?.raw?.message ||
      ''
    ).trim()
  } catch {
    return ''
  }
}

async function resolveText({
  client,
  msg,
  rawArgs
}) {
  const args =
    String(rawArgs || '')
      .trim()

  if (args) {
    return args
  }

  return getReplyText(
    client,
    msg
  )
}

async function fetchTts(text) {
  const url =
    new URL(API_URL)

  url.searchParams.set(
    'text',
    text
  )

  const response =
    await fetch(
      url,
      {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal:
          AbortSignal.timeout(
            API_TIMEOUT_MS
          ),
        headers: {
          'Accept':
            'application/json',
          'Cache-Control':
            'no-cache',
          'User-Agent':
            'Mozilla/5.0 CelineUserbot/TTSLengkap'
        }
      }
    )

  const json =
    await response.json()
      .catch(() => null)

  if (!response.ok) {
    throw new Error(
      `TTS_HTTP_${response.status}`
    )
  }

  if (
    json?.status !== true ||
    !Array.isArray(
      json?.result
    )
  ) {
    throw new Error(
      String(
        json?.message ||
        json?.error ||
        'TTS_RESULT_INVALID'
      )
    )
  }

  // PENTING:
  // item gagal tidak dimasukkan sama sekali.
  // Hanya yang benar-benar punya URL audio.
  const success =
    json.result
      .filter(
        (item) =>
          item &&
          !item.error &&
          /^https?:\/\//i.test(
            String(
              item.url ||
              ''
            ).trim()
          )
      )
      .map(
        (item) => ({
          model:
            String(
              item.model ||
              'unknown'
            ).trim(),
          voiceName:
            String(
              item.voice_name ||
              item.voiceName ||
              item.model ||
              'TTS Voice'
            ).trim(),
          voiceId:
            String(
              item.voice_id ||
              ''
            ).trim(),
          channelId:
            Number(
              item.channel_id ||
              0
            ),
          url:
            String(
              item.url ||
              ''
            ).trim()
        })
      )

  if (!success.length) {
    throw new Error(
      'TIDAK_ADA_AUDIO_YANG_BERHASIL'
    )
  }

  return {
    text:
      String(
        json?.text ||
        text
      ),
    voices:
      success
  }
}

async function downloadAudio(
  url
) {
  const response =
    await fetch(
      url,
      {
        method: 'GET',
        redirect: 'follow',
        signal:
          AbortSignal.timeout(
            AUDIO_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 CelineUserbot/TTSLengkap'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `AUDIO_HTTP_${response.status}`
    )
  }

  const buffer =
    Buffer.from(
      await response.arrayBuffer()
    )

  if (!buffer.length) {
    throw new Error(
      'AUDIO_EMPTY'
    )
  }

  const contentType =
    String(
      response.headers.get(
        'content-type'
      ) ||
      'audio/wav'
    )
      .split(';')[0]
      .trim()

  return {
    buffer,
    contentType:
      contentType.startsWith('audio/')
        ? contentType
        : 'audio/wav'
  }
}

async function sendOneAudio({
  client,
  msg,
  voice,
  text,
  isFirst
}) {
  const fileName =
    `${safeFileName(voice.model)}.wav`

  const title =
    voice.voiceName ||
    voice.model ||
    'TTS Voice'

  // Jalur tercepat: Telegram ambil audio langsung dari URL.
  try {
    await client.sendMedia(
      msg.chat.id,
      InputMedia.audio(
        voice.url,
        {
          title,
          performer:
            `TTS • ${voice.model}`,
          fileName
        }
      ),
      isFirst
        ? {
            replyTo:
              msg.id
          }
        : {}
    )

    return true
  } catch {}

  // Fallback: download dulu, lalu upload dari buffer.
  const audio =
    await downloadAudio(
      voice.url
    )

  await client.sendMedia(
    msg.chat.id,
    InputMedia.audio(
      audio.buffer,
      {
        title,
        performer:
          `TTS • ${voice.model}`,
        fileName,
        fileMime:
          audio.contentType
      }
    ),
    isFirst
      ? {
          replyTo:
            msg.id
        }
      : {}
  )

  return true
}

async function sendSuccessfulAudios({
  client,
  msg,
  voices,
  text
}) {
  const sent = []

  for (
    let index = 0;
    index < voices.length;
    index++
  ) {
    const voice =
      voices[index]

    try {
      await sendOneAudio({
        client,
        msg,
        voice,
        text,
        isFirst:
          index === 0
      })

      sent.push(voice)

      // Delay kecil supaya Telegram tidak flood saat banyak voice sukses.
      if (
        index <
        voices.length - 1
      ) {
        await new Promise(
          (resolve) =>
            setTimeout(
              resolve,
              450
            )
        )
      }
    } catch (error) {
      // Jika URL yang sebelumnya dianggap berhasil ternyata gagal dikirim,
      // abaikan saja. User minta yang gagal tidak perlu ditampilkan.
      console.warn(
        `[TTS LENGKAP AUDIO SKIP] model=${voice.model}: ${errText(error)}`
      )
    }
  }

  if (!sent.length) {
    throw new Error(
      'SEMUA_AUDIO_GAGAL_DIKIRIM'
    )
  }

  return sent
}

function helpHtml(
  rich,
  prefix
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  return `
<h2>${emoji()} TTS LENGKAP ${emoji()}</h2>

<table bordered striped>
<tr>
  <th>${emoji()} Command</th>
  <td><code>${esc(prefix)}tts textnya</code></td>
</tr>
<tr>
  <th>${emoji()} Contoh</th>
  <td><code>${esc(prefix)}tts woy halo</code></td>
</tr>
<tr>
  <th>${emoji()} Reply Text</th>
  <td><b>SUPPORT</b></td>
</tr>
<tr>
  <th>${emoji()} Output</th>
  <td><b>HANYA AUDIO YANG BERHASIL</b></td>
</tr>
</table>

<p>${emoji()} Model yang gagal generate otomatis dilewati dan tidak ditampilkan.</p>

<footer>${emoji()} TTS LENGKAP • ${emoji()} MULTI VOICE</footer>`
}

function resultHtml(
  rich,
  text,
  voices
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  const rows =
    voices
      .map(
        (voice, index) => `
<tr>
  <th>${emoji()} ${index + 1}</th>
  <td><b>${esc(voice.voiceName)}</b></td>
  <td><code>${esc(voice.model)}</code></td>
</tr>`
      )
      .join('')

  const preview =
    String(text || '')
      .trim()
      .slice(0, 800)

  return `
<h2>${emoji()} 「 TTS LENGKAP 」 ${emoji()}</h2>

<table bordered striped>
<tr>
  <th>${emoji()} Text</th>
  <td><b>${esc(preview)}</b></td>
</tr>
<tr>
  <th>${emoji()} Audio Berhasil</th>
  <td><b>${voices.length}</b></td>
</tr>
<tr>
  <th>${emoji()} Status</th>
  <td><b>READY • SENT</b></td>
</tr>
</table>

<p>${emoji()} <b>VOICE YANG BERHASIL</b></p>

<table bordered striped>
<tr>
  <th>#</th>
  <th>Voice</th>
  <th>Model</th>
</tr>
${rows}
</table>

<footer>${emoji()} ${voices.length} AUDIO • ${emoji()} SUCCESS ONLY • ${emoji()} TTS LENGKAP</footer>`
}

function errorHtml(
  rich,
  prefix,
  error
) {
  const emoji =
    createPremiumEmojiDeck(rich)

  return `
<h2>${emoji()} TTS LENGKAP GAGAL</h2>

<table bordered striped>
<tr>
  <th>${emoji()} Format</th>
  <td><code>${esc(prefix)}tts textnya</code></td>
</tr>
<tr>
  <th>${emoji()} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
</table>

<p>${emoji()} Masukkan text atau reply pesan text yang ingin diubah menjadi suara.</p>

<footer>${emoji()} TTS LENGKAP • FAILED</footer>`
}

export async function run({
  client,
  msg,
  rawArgs,
  prefix,
  rich
}) {
  const text =
    await resolveText({
      client,
      msg,
      rawArgs
    })

  if (!text) {
    return rich.reply(
      helpHtml(
        rich,
        prefix
      ),
      {
        title:
          'TTS LENGKAP',
        description:
          'Ubah text menjadi multi voice'
      }
    )
  }

  if (
    text.length >
    MAX_TEXT_LENGTH
  ) {
    return rich.reply(
      errorHtml(
        rich,
        prefix,
        new Error(
          `TEXT_TERLALU_PANJANG_MAX_${MAX_TEXT_LENGTH}`
        )
      ),
      {
        title:
          'TTS LENGKAP',
        description:
          `Maksimal ${MAX_TEXT_LENGTH} karakter`
      }
    )
  }

  try {
    const result =
      await fetchTts(
        text
      )

    // Kirim hanya audio yang benar-benar berhasil.
    // Tidak ada pesan/error untuk model gagal.
    const sentVoices =
      await sendSuccessfulAudios({
        client,
        msg,
        voices:
          result.voices,
        text:
          result.text
      })

    // Rich summary hanya menampilkan voice yang sukses terkirim.
    return rich.reply(
      resultHtml(
        rich,
        result.text,
        sentVoices
      ),
      {
        title:
          'TTS LENGKAP',
        description:
          `${sentVoices.length} audio berhasil`
      }
    )
  } catch (error) {
    console.error(
      '[TTS LENGKAP ERROR]',
      error?.stack ||
      error?.message ||
      error
    )

    return rich.reply(
      errorHtml(
        rich,
        prefix,
        error
      ),
      {
        title:
          'TTS LENGKAP Gagal',
        description:
          errText(error)
      }
    )
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'tts',
      'ttslegkap',
      'tts-lengkap'
    ],
    run,
    {
      description:
        meta.description,
      usage:
        meta.usage,
      category:
        meta.category,
      emoji:
        meta.emoji
    }
  )
}
