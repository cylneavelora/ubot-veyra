import { createRichPayload, deleteRichPayload } from '../core/rich-bridge.js'
import { registerMediaAction } from '../core/helpers/media-actions.js'

export const meta = {
  title: 'Text To Video',
  description: 'Generate video AI dari prompt text dengan Rich loading, Guest Chat Mode, dan tombol ambil video.',
  usage: '{prefix}promptvideo <text>',
  category: 'AI',
  emoji: 'rocket',
  aliases: []
}

const API_ENDPOINT = String(
  process.env.PROMPT_VIDEO_API ||
  'http://api.ikyyxd.my.id/ai/GrokVideo'
).trim()

const API_TIMEOUT_MS = Math.max(
  30_000,
  Number(process.env.PROMPT_VIDEO_API_TIMEOUT_MS || 180_000)
)

const VIDEO_FETCH_TIMEOUT_MS = Math.max(
  30_000,
  Number(process.env.PROMPT_VIDEO_FETCH_TIMEOUT_MS || 180_000)
)

const MAX_VIDEO_BYTES = Math.max(
  5 * 1024 * 1024,
  Number(process.env.PROMPT_VIDEO_MAX_BYTES || 45 * 1024 * 1024)
)

const LOADING_LOOKBACK = Math.max(
  10,
  Number(process.env.PROMPT_VIDEO_LOADING_LOOKBACK || 25)
)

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

function errorText(error) {
  return String(
    error?.response?.data?.description ||
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260)
}

function firstUrl(...values) {
  for (const value of values.flat(Infinity)) {
    const text = String(value ?? '').trim()
    if (/^https?:\/\//i.test(text)) return text
  }
  return ''
}

function parseResult(json = {}) {
  const result = json?.result && typeof json.result === 'object'
    ? json.result
    : (json?.data && typeof json.data === 'object' ? json.data : json)

  const nested = result?.result && typeof result.result === 'object'
    ? result.result
    : {}

  const videoUrl = firstUrl(
    result?.video_mp4,
    result?.videoMp4,
    result?.video,
    result?.url,
    result?.download,
    result?.download_url,
    nested?.video_mp4,
    nested?.video,
    nested?.url
  )

  if (!videoUrl) {
    throw new Error('VIDEO_URL_TIDAK_DITEMUKAN_DARI_API')
  }

  return {
    videoUrl,
    taskId: String(result?.task_id ?? result?.taskId ?? json?.task_id ?? '-'),
    duration: String(result?.duration ?? nested?.duration ?? '-'),
    apiPrompt: String(result?.prompt ?? nested?.prompt ?? '')
  }
}

async function generateVideo(prompt) {
  if (!/^https?:\/\//i.test(API_ENDPOINT)) {
    throw new Error('PROMPT_VIDEO_API_INVALID')
  }

  const endpoint = new URL(API_ENDPOINT)
  endpoint.searchParams.set('prompt', prompt)

  const response = await fetch(endpoint, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/TextToVideo'
    }
  })

  if (!response.ok) {
    throw new Error(`API_HTTP_${response.status}`)
  }

  const json = await response.json().catch(() => null)
  if (!json || typeof json !== 'object') {
    throw new Error('API_RESPONSE_BUKAN_JSON')
  }

  if (json?.status === false || json?.success === false) {
    throw new Error(
      String(json?.message || json?.error || 'API_GENERATE_GAGAL')
    )
  }

  return parseResult(json)
}

async function fetchVideoBuffer(url) {
  const response = await fetch(String(url), {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(VIDEO_FETCH_TIMEOUT_MS),
    headers: {
      Accept: 'video/mp4,video/*;q=0.9,application/octet-stream;q=0.8,*/*;q=0.5',
      'User-Agent': 'Mozilla/5.0 CelineUserbot/TextToVideoFetcher'
    }
  })

  if (!response.ok) throw new Error(`VIDEO_HTTP_${response.status}`)

  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > MAX_VIDEO_BYTES) throw new Error('VIDEO_TERLALU_BESAR')

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('VIDEO_KOSONG')
  if (buffer.length > MAX_VIDEO_BYTES) throw new Error('VIDEO_TERLALU_BESAR')

  return {
    buffer,
    mime: String(response.headers.get('content-type') || 'video/mp4')
      .split(';')[0]
      .trim() || 'video/mp4'
  }
}

function botApiErrorText(payload, status = 0) {
  return String(
    payload?.description ||
    payload?.error ||
    `BOT_API_HTTP_${status || 'UNKNOWN'}`
  ).trim()
}

async function uploadVideoToBot(ctx, videoUrl) {
  const token = String(ctx?.manager?.controlUI?.token || '').trim()
  const ownerId = Number(ctx?.self?.id || 0)

  if (!token || !ownerId) throw new Error('GUEST_BOT_BELUM_SIAP')

  const media = await fetchVideoBuffer(videoUrl)
  const form = new FormData()
  form.append('chat_id', String(ownerId))
  form.append('disable_notification', 'true')
  form.append('supports_streaming', 'true')
  form.append(
    'video',
    new Blob(
      [media.buffer],
      { type: media.mime.startsWith('video/') ? media.mime : 'video/mp4' }
    ),
    `promptvideo_${Date.now()}.mp4`
  )

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendVideo`,
    {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(VIDEO_FETCH_TIMEOUT_MS)
    }
  )

  const payload = await response.json().catch(() => null)
  if (!response.ok || payload?.ok !== true) {
    throw new Error(botApiErrorText(payload, response.status))
  }

  const sent = payload?.result || {}
  const fileId = String(sent?.video?.file_id || '').trim()
  if (!fileId) throw new Error('BOT_VIDEO_FILE_ID_KOSONG')

  return {
    fileId,
    width: Number(sent?.video?.width || 0),
    height: Number(sent?.video?.height || 0),
    duration: Number(sent?.video?.duration || 0),
    chatId: Number(sent?.chat?.id || ownerId),
    messageId: Number(sent?.message_id || 0)
  }
}

async function deleteTempBotVideo(ctx, uploaded) {
  if (!uploaded?.chatId || !uploaded?.messageId || !ctx?.manager?.controlUI) return
  try {
    await ctx.manager.controlUI.call('deleteMessage', {
      chat_id: uploaded.chatId,
      message_id: uploaded.messageId
    })
  } catch {}
}

function helpHtml(rich, prefix) {
  return `
<h1>${rich.emoji('rocket')} TEXT TO VIDEO</h1>
<blockquote>${rich.emoji('sparkle')} Ubah prompt text menjadi video AI.</blockquote>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('code')} Command</th><td><code>${esc(prefix)}promptvideo &lt;text&gt;</code></td></tr>
<tr><th>${rich.emoji('info')} Contoh</th><td><code>${esc(prefix)}promptvideo kucing sedang makan sambil jalan</code></td></tr>
<tr><th>${rich.emoji('status')} Output</th><td><b>VIDEO + RICH MESSAGE + BUTTON AMBIL VIDEO</b></td></tr>
</table>
<footer>${rich.emoji('premium')} TEXT TO VIDEO • GROK VIDEO</footer>`.trim()
}

function loadingHtml(rich, prompt) {
  return `
<h1>${rich.emoji('rocket')} TEXT TO VIDEO</h1>
<tg-thinking>${rich.emoji('sparkle')} Sedang membuat video dari prompt kamu...</tg-thinking>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('code')} Prompt</th><td>${esc(prompt)}</td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>GENERATING VIDEO...</b></td></tr>
<tr><th>${rich.emoji('time')} Progress</th><td><b>MOHON TUNGGU SEBENTAR</b></td></tr>
<tr><th>${rich.emoji('video')} Output</th><td><b>AI VIDEO + RICH MESSAGE</b></td></tr>
</table>
<blockquote>${rich.emoji('info')} Generator sedang memproses video. Pesan loading ini akan otomatis dihapus setelah hasil selesai.</blockquote>
<footer>${rich.emoji('premium')} MEYYMELL • VIDEO GENERATING</footer>`.trim()
}

function resultHtml(rich, prompt, result, mediaId) {
  return `
<video src="tg://video?id=${esc(mediaId)}"></video>
<h1>${rich.emoji('rocket')} TEXT TO VIDEO • SUCCESS</h1>
<blockquote>${rich.emoji('sparkle')} Video berhasil dibuat dari prompt kamu.</blockquote>
<hr>
<table bordered striped compact>
<tr><th>${rich.emoji('code')} Prompt</th><td>${esc(prompt)}</td></tr>
<tr><th>${rich.emoji('time')} Durasi</th><td><b>${esc(result.duration || '-')}</b></td></tr>
<tr><th>${rich.emoji('info')} Task ID</th><td><code>${esc(result.taskId || '-')}</code></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>✓ READY</b></td></tr>
</table>
<blockquote>${rich.emoji('button')} Tekan <b>AMBIL VIDEO</b> untuk mengirim MP4 mentah dari akun userbot tanpa caption/text.</blockquote>
<footer>${rich.emoji('premium')} MEYYMELL • AI VIDEO READY</footer>`.trim()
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

async function findLoadingMessage(client, msg, prompt) {
  await sleep(300)

  let history = []
  try {
    history = await client.getHistory(msg.chat.id, {
      limit: LOADING_LOOKBACK
    })
  } catch {
    return null
  }

  const commandId = Number(msg?.id || 0)
  const promptKey = String(prompt || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 36)
    .toLowerCase()

  for (const item of Array.from(history || [])) {
    const id = Number(item?.id || 0)
    if (!id || (commandId && id <= commandId)) continue

    const text = messageText(item).toLowerCase()
    const isLoading =
      text.includes('text to video') &&
      (
        text.includes('generating video') ||
        text.includes('video generating') ||
        text.includes('sedang membuat video') ||
        text.includes('mohon tunggu sebentar')
      ) &&
      (!promptKey || text.includes(promptKey))

    if (isLoading) return item
  }

  return null
}

async function deleteLoadingMessage({ client, msg, manager, loadingMessage, prompt }) {
  let target = loadingMessage || null
  let id = Number(
    target?.id ||
    target?.messageId ||
    target?.message_id ||
    0
  )

  if (!id) {
    target = await findLoadingMessage(client, msg, prompt)
    id = Number(
      target?.id ||
      target?.messageId ||
      target?.message_id ||
      0
    )
  }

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
    if (typeof target?.delete === 'function') {
      await target.delete({ revoke: true })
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

async function sendGuestRichVideo(ctx, prompt, result) {
  const { manager, client, msg, self, rich } = ctx
  const ownerId = Number(self?.id || 0)
  const chatId = Number(msg?.chat?.id || 0)

  if (!ownerId || !chatId) throw new Error('CHAT_DATA_INVALID')

  let uploaded = null
  let payloadKey = ''

  try {
    uploaded = await uploadVideoToBot(ctx, result.videoUrl)

    const mediaId = `promptvideo_${Date.now().toString(36)}`
      .replace(/[^A-Za-z0-9_-]/g, '')
      .slice(0, 64)

    const inputMedia = {
      type: 'video',
      media: uploaded.fileId,
      supports_streaming: true
    }

    if (uploaded.width > 0) inputMedia.width = uploaded.width
    if (uploaded.height > 0) inputMedia.height = uploaded.height
    if (uploaded.duration > 0) inputMedia.duration = uploaded.duration

    const callbackData = registerMediaAction({
      ownerId,
      chatId,
      kind: 'video',
      url: result.videoUrl,
      fileName: `promptvideo_${result.taskId && result.taskId !== '-' ? result.taskId : Date.now()}.mp4`,
      mimeType: 'video/mp4',
      maxBytes: MAX_VIDEO_BYTES,
      ttlMs: 15 * 60_000,
      label: 'Text To Video'
    })

    const replyMarkup = {
      inline_keyboard: [[
        rich.button('AMBIL VIDEO', {
          callbackData,
          style: 'success',
          emoji: 'rocket'
        })
      ]]
    }

    payloadKey = createRichPayload(
      ownerId,
      {
        html: resultHtml(rich, prompt, result, mediaId),
        title: 'Text To Video',
        description: `${result.duration || 'VIDEO'} • AI Generated Video`,
        replyMarkup,
        media: [{
          id: mediaId,
          media: inputMedia
        }]
      },
      10 * 60_000
    )

    let guestError = null

    if (
      typeof manager?._sendGuestBridge === 'function' &&
      manager?.controlBotSupportsGuest === true &&
      (!manager?._guestCanTry || manager._guestCanTry(msg, ownerId))
    ) {
      try {
        await manager._sendGuestBridge(
          client,
          msg,
          ownerId,
          `ubrichguest:${ownerId}:${payloadKey}`
        )
        return true
      } catch (error) {
        guestError = error
        console.warn('[PROMPTVIDEO GUEST FALLBACK]', error?.message || error)
      }
    }

    if (typeof manager?._sendInlineBotResult === 'function') {
      try {
        await manager._sendInlineBotResult(
          client,
          msg,
          `ubrich:${payloadKey}`,
          { replyToMessageId: 0 }
        )
        return true
      } catch (inlineError) {
        console.warn('[PROMPTVIDEO INLINE FALLBACK]', inlineError?.message || inlineError)
        if (!guestError) guestError = inlineError
      }
    }

    throw guestError || new Error('RICH_VIDEO_SEND_FAILED')
  } finally {
    if (payloadKey) deleteRichPayload(payloadKey)
    if (uploaded) await deleteTempBotVideo(ctx, uploaded)
  }
}

export async function run(ctx) {
  const {
    client,
    manager,
    rawArgs,
    prefix,
    rich,
    msg
  } = ctx

  const prompt = String(rawArgs || '').trim()

  if (!prompt) {
    return rich.reply(helpHtml(rich, prefix), {
      title: 'Text To Video',
      description: 'Gunakan prompt text untuk membuat video AI.'
    })
  }

  if (prompt.length > 1200) {
    return rich.reply(`
<h1>${rich.emoji('warning')} PROMPT TERLALU PANJANG</h1>
<table bordered striped compact>
<tr><th>${rich.emoji('code')} Maksimal</th><td><b>1200 karakter</b></td></tr>
<tr><th>${rich.emoji('info')} Panjang</th><td><b>${prompt.length} karakter</b></td></tr>
</table>`, {
      title: 'Text To Video',
      description: 'Prompt terlalu panjang.'
    })
  }

  let loadingMessage = null

  try {
    // Loading dikirim SEBELUM request API supaya user langsung tahu proses berjalan.
    loadingMessage = await rich.reply(
      loadingHtml(rich, prompt),
      {
        title: 'Text To Video • Generating',
        description: 'Sedang membuat video AI...'
      }
    ).catch(() => null)

    const result = await generateVideo(prompt)

    await sendGuestRichVideo(ctx, prompt, result)

    await deleteLoadingMessage({
      client,
      msg,
      manager,
      loadingMessage,
      prompt
    })
    loadingMessage = null

    return true
  } catch (error) {
    await deleteLoadingMessage({
      client,
      msg,
      manager,
      loadingMessage,
      prompt
    })
    loadingMessage = null

    console.error('[PROMPTVIDEO ERROR]', error?.stack || error?.message || error)

    return rich.reply(`
<h1>${rich.emoji('warning')} TEXT TO VIDEO GAGAL</h1>
<table bordered striped compact>
<tr><th>${rich.emoji('code')} Format</th><td><code>${esc(prefix)}promptvideo &lt;text&gt;</code></td></tr>
<tr><th>${rich.emoji('status')} Error</th><td><code>${esc(errorText(error))}</code></td></tr>
</table>
<blockquote>${rich.emoji('info')} Coba ulang beberapa saat lagi atau gunakan prompt yang lebih sederhana.</blockquote>`, {
      title: 'Text To Video Gagal',
      description: errorText(error)
    })
  } finally {
    if (loadingMessage) {
      await deleteLoadingMessage({
        client,
        msg,
        manager,
        loadingMessage,
        prompt
      })
    }
  }
}

export default function register({ registry }) {
  registry.register(
    ['promptvideo'],
    run,
    {
      primary: 'promptvideo',
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji
    }
  )
}
