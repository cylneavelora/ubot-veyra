import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'QC GENERATE',
  description: 'Buat quote menggunakan @QuotLyBot dari teks atau pesan yang direply.',
  usage: '{prefix}qc <text> / reply pesan lalu {prefix}qc',
  category: 'Fun',
  emoji: 'premium',
  aliases: ['q']
}

const QUOTE_BOT = '@QuotLyBot'

const RESPONSE_TIMEOUT_MS = Math.max(
  8000,
  Number(process.env.QC_TIMEOUT_MS || 30000)
)

const POLL_INTERVAL_MS = Math.max(
  350,
  Number(process.env.QC_POLL_MS || 700)
)

const MAX_RESULT_BYTES = Math.max(
  1024 * 1024,
  Number(process.env.QC_MAX_RESULT_BYTES || 25 * 1024 * 1024)
)

const RUNTIME_KEY = Symbol.for('celine.qc.generate.runtime.v1')

const runtime = globalThis[RUNTIME_KEY] ||= {
  // Satu proses QC per akun userbot agar hasil @QuotLyBot tidak tertukar.
  locks: new WeakMap()
}

const sleep = (ms) =>
  new Promise((resolve) =>
    setTimeout(resolve, Math.max(0, Number(ms) || 0))
  )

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

function messageText(message) {
  return String(
    message?.text ||
    message?.caption ||
    message?.message ||
    message?.raw?.message ||
    ''
  ).trim()
}

function isProtected(message) {
  return Boolean(
    message?.isContentProtected ||
    message?.contentProtected ||
    message?.raw?.noforwards ||
    message?.raw?.noForwards ||
    message?.chat?.isContentProtected ||
    message?.chat?.contentProtected
  )
}

function mediaMime(message) {
  return String(
    message?.media?.mimeType ||
    message?.media?.mime_type ||
    message?.media?.document?.mimeType ||
    message?.media?.document?.mime_type ||
    ''
  ).toLowerCase()
}

function mediaType(message) {
  return String(
    message?.media?.type ||
    message?.media?.constructor?.name ||
    ''
  ).toLowerCase()
}

function hasMedia(message) {
  return Boolean(message?.media)
}

async function getReply(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

async function withClientLock(client, task) {
  const previous = runtime.locks.get(client) || Promise.resolve()

  let release
  const current = new Promise((resolve) => {
    release = resolve
  })

  runtime.locks.set(
    client,
    previous.catch(() => {}).then(() => current)
  )

  await previous.catch(() => {})

  try {
    return await task()
  } finally {
    release()

    // Hanya hapus bila lock ini masih paling akhir.
    setTimeout(() => {
      try {
        const row = runtime.locks.get(client)
        if (row === current) runtime.locks.delete(client)
      } catch {}
    }, 1000).unref?.()
  }
}

async function ensureQuoteBotStarted(client) {
  let history = []

  try {
    history = await client.getHistory(
      QUOTE_BOT,
      { limit: 3 }
    )
  } catch {}

  if (Array.from(history || []).length) {
    return true
  }

  // Akun userbot yang belum pernah membuka QuotLyBot otomatis distart.
  try {
    await client.sendText(
      QUOTE_BOT,
      '/start',
      { disableWebPreview: true }
    )

    await sleep(1200)
  } catch {}

  return true
}

async function senderHasHiddenForwards(client, replied) {
  let sender = null

  try {
    sender =
      await replied.getCompleteSender()
  } catch {
    sender =
      replied?.sender ||
      replied?.from ||
      null
  }

  const senderId = Number(sender?.id || 0)

  if (!senderId) {
    return {
      hidden: false,
      sender: null
    }
  }

  // Bot/channel tidak memakai privacy "Forwarded Messages" user.
  if (
    sender?.isBot ||
    sender?.bot
  ) {
    return {
      hidden: false,
      sender
    }
  }

  try {
    const full =
      await client.getFullUser(
        senderId
      )

    const privateForwardName =
      String(
        full?.privateForwardName ||
        full?.private_forward_name ||
        ''
      ).trim()

    if (privateForwardName) {
      return {
        hidden: true,
        sender,
        privateForwardName
      }
    }
  } catch {
    // Kalau full-user tidak bisa dibaca, forwarding tetap dicoba.
  }

  return {
    hidden: false,
    sender
  }
}

function formatHelp(rich, prefix) {
  return `
<h2>${rich.emoji('premium')} QC GENERATE</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Text</th>
  <td><code>${esc(prefix)}qc halo</code></td>
</tr>
<tr>
  <th>${rich.emoji('quote')} Reply</th>
  <td>Reply pesan lalu <code>${esc(prefix)}qc</code></td>
</tr>
<tr>
  <th>${rich.emoji('image')} Output</th>
  <td><b>QUOTE IMAGE</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Hasil QC langsung dikirim ke chat ini tanpa notifikasi sukses.</blockquote>`
}

function privacyNotice(rich) {
  return `
<h2>${rich.emoji('lock')} QC TIDAK BISA DIBUAT</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('warning')} Penyebab</th>
  <td><b>PRIVASI FORWARD AKTIF</b></td>
</tr>
<tr>
  <th>${rich.emoji('quote')} Pesan</th>
  <td>Identitas pengirim disembunyikan saat pesan diteruskan.</td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Gunakan <code>qc &lt;text&gt;</code> secara manual atau pilih pesan dari user yang mengizinkan forwarded message.</blockquote>`
}

function protectedNotice(rich) {
  return `
<h2>${rich.emoji('lock')} QC TIDAK BISA DIBUAT</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('warning')} Penyebab</th>
  <td><b>PESAN TIDAK BISA DITERUSKAN</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Pesan/chat memakai perlindungan konten sehingga tidak dapat dikirim ke generator QC.</blockquote>`
}

function errorNotice(rich, error) {
  const reason = errText(error)

  return `
<h2>${rich.emoji('cancel')} QC GENERATE GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(reason)}</code></td>
</tr>
</table>

<blockquote>${rich.emoji('time')} @QuotLyBot belum memberikan hasil. Coba lagi beberapa saat lagi.</blockquote>`
}

async function sendInputToQuoteBot({
  client,
  replied,
  text
}) {
  await ensureQuoteBotStarted(client)

  if (replied) {
    // Forward asli supaya nama/foto pengirim dapat dipakai @QuotLyBot.
    const sent =
      await client.forwardMessages({
        toChatId: QUOTE_BOT,
        messages: [replied]
      })

    const rows = Array.from(sent || [])
    const trigger = rows[rows.length - 1]

    if (!trigger) {
      throw new Error('QC_FORWARD_EMPTY')
    }

    return trigger
  }

  return client.sendText(
    QUOTE_BOT,
    text,
    {
      disableWebPreview: true
    }
  )
}

async function waitQuoteResult(
  client,
  afterMessageId
) {
  const started = Date.now()
  let lastBotError = ''

  while (
    Date.now() - started <
    RESPONSE_TIMEOUT_MS
  ) {
    await sleep(POLL_INTERVAL_MS)

    let history = []

    try {
      history =
        await client.getHistory(
          QUOTE_BOT,
          {
            limit: 8,
            minId:
              Number(afterMessageId || 0)
          }
        )
    } catch {
      continue
    }

    const rows =
      Array.from(history || [])
        .sort(
          (a, b) =>
            Number(a?.id || 0) -
            Number(b?.id || 0)
        )

    for (const item of rows) {
      const id =
        Number(item?.id || 0)

      if (
        !id ||
        id <= Number(afterMessageId || 0)
      ) {
        continue
      }

      // Lewati pesan outgoing milik akun userbot sendiri.
      if (
        item?.isOutgoing === true ||
        item?.outgoing === true ||
        item?.raw?.out === true
      ) {
        continue
      }

      if (hasMedia(item)) {
        return item
      }

      const txt =
        messageText(item)

      if (txt) {
        lastBotError = txt
      }
    }
  }

  if (lastBotError) {
    throw new Error(
      `QUOTLY: ${lastBotError.slice(0, 150)}`
    )
  }

  throw new Error(
    'QUOTLY_RESPONSE_TIMEOUT'
  )
}

async function downloadQuoteResult(
  client,
  message
) {
  if (!message?.media) {
    throw new Error(
      'QUOTLY_RESULT_NO_MEDIA'
    )
  }

  const buffer =
    Buffer.from(
      await client.downloadAsBuffer(
        message.media
      )
    )

  if (!buffer.length) {
    throw new Error(
      'QUOTLY_RESULT_EMPTY'
    )
  }

  if (
    buffer.length >
    MAX_RESULT_BYTES
  ) {
    throw new Error(
      'QUOTLY_RESULT_TOO_LARGE'
    )
  }

  return {
    buffer,
    mime: mediaMime(message),
    type: mediaType(message)
  }
}

function resultInputMedia(result) {
  const mime =
    String(result?.mime || '')
      .toLowerCase()

  const type =
    String(result?.type || '')
      .toLowerCase()

  // Jika QuotLyBot mengirim sticker, pertahankan sebagai sticker.
  if (
    type.includes('sticker') ||
    mime === 'image/webp'
  ) {
    return InputMedia.sticker(
      result.buffer,
      {
        fileName: 'qc.webp',
        fileMime: 'image/webp',
        fileSize: result.buffer.length,
        alt: '💬'
      }
    )
  }

  // Quote berupa gambar -> kirim sebagai foto, bukan forward dari QuotLyBot.
  if (
    type.includes('photo') ||
    mime.startsWith('image/')
  ) {
    return InputMedia.photo(
      result.buffer,
      {
        fileName:
          mime.includes('png')
            ? 'qc.png'
            : 'qc.jpg',
        fileMime:
          mime || 'image/jpeg'
      }
    )
  }

  // Fallback bila provider mengubah hasil menjadi dokumen/gambar.
  return InputMedia.document(
    result.buffer,
    {
      fileName: 'qc_result.bin',
      fileMime:
        mime ||
        'application/octet-stream'
    }
  )
}

async function sendResultToOrigin({
  client,
  msg,
  result
}) {
  return client.sendMedia(
    msg.chat.id,
    resultInputMedia(result),
    {
      replyTo: msg.id
    }
  )
}

async function cleanQuoteBotMessages(
  client,
  messages = []
) {
  const valid =
    messages.filter(
      (item) =>
        item &&
        Number(item?.id || 0) > 0
    )

  if (!valid.length) return

  try {
    await client.deleteMessages(
      valid,
      { revoke: true }
    )
  } catch {
    // Cleanup tidak boleh membuat command gagal.
  }
}

export async function run({
  client,
  msg,
  rawArgs,
  prefix,
  rich
}) {
  const text =
    String(rawArgs || '')
      .trim()

  const replied =
    await getReply(
      client,
      msg
    )

  if (!text && !replied) {
    return rich.reply(
      formatHelp(
        rich,
        prefix
      ),
      {
        title: 'QC GENERATE',
        description:
          'Gunakan qc <text> atau reply pesan.'
      }
    )
  }

  // Kalau ada text setelah qc, mode text diprioritaskan.
  // Reply hanya dipakai jika qc dijalankan tanpa argument.
  const sourceReply =
    text
      ? null
      : replied

  if (sourceReply) {
    if (isProtected(sourceReply)) {
      return rich.reply(
        protectedNotice(rich),
        {
          title: 'QC GENERATE',
          description:
            'Pesan tidak dapat diteruskan.'
        }
      )
    }

    const replyText =
      messageText(sourceReply)

    if (!replyText) {
      return rich.reply(
        `
<h2>${rich.emoji('warning')} QC GENERATE</h2>
<blockquote>${rich.emoji('info')} Reply pesan yang memiliki teks/caption untuk dibuat QC.</blockquote>`,
        {
          title: 'QC GENERATE',
          description:
            'Reply pesan teks/caption.'
        }
      )
    }

    const privacy =
      await senderHasHiddenForwards(
        client,
        sourceReply
      )

    if (privacy.hidden) {
      return rich.reply(
        privacyNotice(rich),
        {
          title: 'QC GENERATE',
          description:
            'Privasi forwarded message aktif.'
        }
      )
    }
  }

  return withClientLock(
    client,
    async () => {
      let trigger = null
      let resultMessage = null

      try {
        trigger =
          await sendInputToQuoteBot({
            client,
            replied: sourceReply,
            text
          })

        resultMessage =
          await waitQuoteResult(
            client,
            Number(trigger?.id || 0)
          )

        // "Simpan" hasil dari bot ke buffer userbot terlebih dahulu,
        // lalu kirim ulang ke chat tempat command QC digunakan.
        const result =
          await downloadQuoteResult(
            client,
            resultMessage
          )

        await sendResultToOrigin({
          client,
          msg,
          result
        })

        // Tidak ada notif loading / sukses.
        // Bersihkan percakapan kerja dengan QuotLyBot setelah hasil tersimpan.
        await cleanQuoteBotMessages(
          client,
          [
            trigger,
            resultMessage
          ]
        )

        return true
      } catch (error) {
        const reason =
          errText(error)

        // Error umum saat source benar-benar tidak bisa diforward.
        if (
          /CHAT_FORWARDS_RESTRICTED|FORWARD|NOFORWARDS|CONTENT_PROTECTED|MESSAGE_ID_INVALID/i
            .test(reason)
        ) {
          return rich.reply(
            protectedNotice(rich),
            {
              title: 'QC GENERATE',
              description:
                'Pesan tidak dapat diteruskan.'
            }
          )
        }

        console.error(
          '[QC GENERATE ERROR]',
          error?.stack ||
          error?.message ||
          error
        )

        return rich.reply(
          errorNotice(
            rich,
            error
          ),
          {
            title: 'QC GENERATE',
            description:
              reason
          }
        )
      }
    }
  )
}

export default function register({
  registry
}) {
  registry.register(
    [
      'qc',
      'q'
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
