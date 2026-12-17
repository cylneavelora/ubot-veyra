import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'IQC Generator',
  description: 'Membuat gambar IQC dengan Rich loading premium dan hasil foto + text dalam satu Rich Message.',
  usage: '{prefix}iqc <teks>',
  category: 'Generator',
  emoji: 'premium'
}

const API_URL = 'https://api-faa.my.id/faa/iqc'
const API_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.IQC_API_TIMEOUT_MS || 60000)
)

const LOADING_LOOKBACK = Math.max(
  8,
  Number(process.env.IQC_LOADING_LOOKBACK || 20)
)

const sleep = (ms) => new Promise((resolve) =>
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
}

function userLabel(self = {}) {
  return self?.username
    ? `<b>@${esc(self.username)}</b>`
    : `<code>${Number(self?.id || 0) || '-'}</code>`
}

function iqcUrl(prompt) {
  const url = new URL(API_URL)
  url.searchParams.set('prompt', String(prompt || ''))
  return url
}

async function fetchIqc(prompt) {
  const response = await fetch(iqcUrl(prompt), {
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    redirect: 'follow',
    headers: {
      Accept: 'image/*,*/*;q=0.8',
      'User-Agent': 'Mozilla/5.0 Celine-Ubot IQC/4.0'
    }
  })

  if (!response.ok) {
    throw new Error(`IQC_API_HTTP_${response.status}`)
  }

  const contentType = String(
    response.headers.get('content-type') || ''
  ).toLowerCase()

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('IQC_IMAGE_EMPTY')

  if (
    contentType.includes('application/json') ||
    contentType.includes('text/html') ||
    contentType.startsWith('text/')
  ) {
    const preview = buffer.toString('utf8').slice(0, 240)
    throw new Error(`IQC_API_INVALID_RESPONSE: ${preview}`)
  }

  let mime = 'image/jpeg'
  let ext = 'jpg'

  if (contentType.includes('png')) {
    mime = 'image/png'
    ext = 'png'
  } else if (contentType.includes('webp')) {
    mime = 'image/webp'
    ext = 'webp'
  }

  return { buffer, mime, ext }
}

function stripCustomEmoji(html = '') {
  return String(html || '')
    .replace(/<tg-emoji\b[^>]*>/gi, '')
    .replace(/<\/tg-emoji>/gi, '')
}

function sourceImageUrl(prompt) {
  return iqcUrl(prompt).toString()
}

function loadingHtml(rich, self, text) {
  return `
<h2>${rich.emoji('premium')} IQC GENERATOR</h2>

<tg-thinking>${rich.emoji('sparkle')} Sedang membuat gambar IQC terbaik untuk prompt kamu...</tg-thinking>

<table bordered striped>
<tr><th>${rich.emoji('user')} Userbot</th><td>${userLabel(self)}</td></tr>
<tr><th>${rich.emoji('code')} Prompt</th><td><code>${esc(text)}</code></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>GENERATING IMAGE...</b></td></tr>
<tr><th>${rich.emoji('image')} Output</th><td><b>PHOTO + RICH CAPTION</b></td></tr>
<tr><th>${rich.emoji('time')} Progress</th><td><b>MOHON TUNGGU SEBENTAR</b></td></tr>
</table>

<blockquote>${rich.emoji('sparkle')} Prompt sedang diproses oleh generator IQC. Setelah hasil foto berhasil terkirim, pesan loading ini akan otomatis dihapus.</blockquote>`
}

function finalRichHtml(rich, self, text, imageUrl) {
  return `
<figure>
<img src="${esc(imageUrl)}"/>
<figcaption>${rich.emoji('check')} <b>IQC RESULT</b> • ${rich.emoji('sparkle')} <b>GENERATED SUCCESSFULLY</b></figcaption>
</figure>

<h2>${rich.emoji('image')} HASIL IQC KAMU</h2>

<table bordered striped>
<tr><th>${rich.emoji('user')} Userbot</th><td>${userLabel(self)}</td></tr>
<tr><th>${rich.emoji('code')} Prompt</th><td><code>${esc(text)}</code></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>SUCCESS</b></td></tr>
<tr><th>${rich.emoji('premium')} Mode</th><td><b>RICH PHOTO MESSAGE</b></td></tr>
</table>

<blockquote>${rich.emoji('sparkle')} Gambar IQC berhasil dibuat. Berikut hasil foto dengan caption rich premium untuk prompt kamu.</blockquote>`
}

function nativeAttachmentHtml(rich, self, text) {
  return `
<figure>
<img src="tg://photo?id=iqc"/>
<figcaption>${rich.emoji('check')} <b>IQC RESULT</b> • ${rich.emoji('sparkle')} <b>GENERATED SUCCESSFULLY</b></figcaption>
</figure>

<h2>${rich.emoji('image')} HASIL IQC KAMU</h2>

<table bordered striped>
<tr><th>${rich.emoji('user')} Userbot</th><td>${userLabel(self)}</td></tr>
<tr><th>${rich.emoji('code')} Prompt</th><td><code>${esc(text)}</code></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>SUCCESS</b></td></tr>
<tr><th>${rich.emoji('premium')} Mode</th><td><b>RICH PHOTO MESSAGE</b></td></tr>
</table>

<blockquote>${rich.emoji('sparkle')} Gambar IQC berhasil dibuat dan digabung dengan caption rich premium.</blockquote>`
}

function messageText(message) {
  return String(
    message?.text ||
    message?.caption ||
    message?.message ||
    message?.raw?.message ||
    ''
  ).replace(/\s+/g, ' ').trim()
}

async function findLoadingMessage(client, msg, manager, prompt) {
  await sleep(250)

  let history = []
  try {
    history = await client.getHistory(msg.chat.id, {
      limit: LOADING_LOOKBACK
    })
  } catch {
    return null
  }

  const rows = Array.from(history || [])
  const commandId = Number(msg?.id || 0)
  const controlUsername = String(
    manager?.controlBotUsername || ''
  ).replace(/^@/, '').toLowerCase()
  const promptKey = String(prompt || '').trim().slice(0, 40).toLowerCase()

  for (const item of rows) {
    const id = Number(item?.id || 0)
    if (!id || (commandId && id <= commandId)) continue

    const text = messageText(item).toLowerCase()
    const senderUsername = String(
      item?.sender?.username ||
      item?.from?.username ||
      ''
    ).replace(/^@/, '').toLowerCase()

    const looksLikeLoading =
      text.includes('iqc generator') &&
      (
        text.includes('generating image') ||
        text.includes('sedang membuat gambar iqc') ||
        text.includes('photo + rich caption') ||
        (promptKey && text.includes(promptKey))
      )

    const fromControlBot = Boolean(
      controlUsername && senderUsername === controlUsername
    )

    if (looksLikeLoading || fromControlBot) {
      return item
    }
  }

  return null
}

async function deleteLoadingMessage({ client, msg, manager, loadingMessage }) {
  const id = Number(
    loadingMessage?.id ||
    loadingMessage?.messageId ||
    loadingMessage?.message_id ||
    0
  )

  if (!id) return false

  try {
    if (typeof manager?.controlUI?.call === 'function') {
      await manager.controlUI.call('deleteMessage', {
        chat_id: msg.chat.id,
        message_id: id
      })
      return true
    }
  } catch {}

  try {
    if (typeof loadingMessage?.delete === 'function') {
      await loadingMessage.delete({ revoke: true })
      return true
    }
  } catch {}

  try {
    if (typeof client?.deleteMessagesById === 'function') {
      await client.deleteMessagesById(msg.chat.id, [id], { revoke: true })
      return true
    }
  } catch {}

  try {
    if (typeof client?.deleteMessages === 'function') {
      await client.deleteMessages(msg.chat.id, [id], { revoke: true })
      return true
    }
  } catch {}

  return false
}

async function sendNativeRichAttachment({ client, msg, rich, self, text, image }) {
  if (typeof client?.sendRichMessage !== 'function') return false

  const html = nativeAttachmentHtml(rich, self, text)
  const params = {
    content: {
      type: 'html',
      content: html,
      attachments: {
        iqc: InputMedia.photo(image.buffer, {
          fileName: `iqc_${Date.now()}.${image.ext}`,
          fileMime: image.mime
        })
      }
    },
    replyTo: msg.id
  }

  try {
    await client.sendRichMessage(msg.chat.id, params)
    return true
  } catch {
    try {
      await client.sendRichMessage(msg.chat.id, {
        ...params,
        content: {
          ...params.content,
          content: stripCustomEmoji(html)
        }
      })
      return true
    } catch {}
  }

  return false
}

async function sendNativeMediaFallback({ client, msg, text, image }) {
  await client.sendMedia(
    msg.chat.id,
    InputMedia.photo(image.buffer, {
      fileName: `iqc_${Date.now()}.${image.ext}`,
      fileMime: image.mime
    }),
    {
      replyTo: msg.id,
      caption: `✅ <b>IQC RESULT</b>\n\n📝 <b>Prompt:</b> <code>${esc(text)}</code>\n🎉 <b>Status:</b> Berhasil dibuat.`,
      parseMode: 'html'
    }
  )
  return true
}

export async function run({
  client,
  msg,
  self,
  manager,
  rawArgs,
  prefix,
  rich
}) {
  const text = String(rawArgs || '').trim()

  if (!text) {
    return rich.reply(`
<h2>${rich.emoji('premium')} IQC GENERATOR</h2>
<table bordered striped>
<tr><th>${rich.emoji('code')} Cara Pakai</th><td><code>${esc(prefix)}iqc teks</code></td></tr>
<tr><th>${rich.emoji('sparkle')} Contoh</th><td><code>${esc(prefix)}iqc hello celine</code></td></tr>
<tr><th>${rich.emoji('image')} Output</th><td><b>PHOTO + RICH CAPTION</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Masukkan teks yang ingin dibuat menjadi gambar IQC dengan tampilan rich premium.</blockquote>`, {
      title: 'IQC Generator',
      description: `${prefix}iqc teks`
    })
  }

  let loadingMessage = null

  try {
    await rich.reply(
      loadingHtml(rich, self, text),
      {
        title: 'IQC Generator • Loading',
        description: `Generating: ${text.slice(0, 80)}`
      }
    )

    loadingMessage = await findLoadingMessage(
      client,
      msg,
      manager,
      text
    )

    const directImageUrl = sourceImageUrl(text)
    let sentRich = false

    try {
      sentRich = Boolean(await rich.reply(
        finalRichHtml(rich, self, text, directImageUrl),
        {
          title: 'IQC Result',
          description: text.slice(0, 100),
          thumbnailUrl: directImageUrl
        }
      ))
    } catch {}

    if (!sentRich) {
      const image = await fetchIqc(text)

      sentRich = await sendNativeRichAttachment({
        client,
        msg,
        rich,
        self,
        text,
        image
      })

      if (!sentRich) {
        await sendNativeMediaFallback({
          client,
          msg,
          text,
          image
        })
      }
    }

    if (loadingMessage) {
      await deleteLoadingMessage({
        client,
        msg,
        manager,
        loadingMessage
      })
    }

    return true
  } catch (error) {
    if (loadingMessage) {
      await deleteLoadingMessage({
        client,
        msg,
        manager,
        loadingMessage
      }).catch(() => {})
    }

    return rich.reply(`
<h2>${rich.emoji('cancel')} IQC GAGAL</h2>
<table bordered striped>
<tr><th>${rich.emoji('warning')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
<tr><th>${rich.emoji('code')} Prompt</th><td><code>${esc(text)}</code></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>FAILED</b></td></tr>
</table>
<blockquote>${rich.emoji('time')} Terjadi kendala saat membuat IQC. Coba ulangi beberapa saat lagi.</blockquote>`, {
      title: 'IQC Gagal',
      description: errText(error).slice(0, 120)
    })
  }
}

export default function register({ registry }) {
  registry.register(
    ['iqc', 'aiqc'],
    run,
    {
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
