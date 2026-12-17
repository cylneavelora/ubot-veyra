export const meta = {
  title: 'Shared Module Helper',
  hidden: true
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)))

export function randomChoice(items = []) {
  if (!Array.isArray(items) || !items.length) return null
  return items[Math.floor(Math.random() * items.length)]
}

export function cleanText(value = '') {
  return String(value ?? '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/`/g, '')
}

export async function editText(msg, text) {
  const content = cleanText(text)
  try {
    return await msg.edit({ text: content })
  } catch (firstError) {
    try {
      return await msg.client.editMessage({
        chatId: msg.chat.id,
        messageId: msg.id,
        text: content
      })
    } catch {
      throw firstError
    }
  }
}

export async function replyText(msg, text) {
  return msg.replyText(cleanText(text))
}

export async function animate(msg, frames = [], delayMs = 180, {
  repeat = 1,
  initialText = ''
} = {}) {
  const cleanFrames = (frames || []).map(cleanText).filter(Boolean)
  if (!cleanFrames.length) return null

  if (initialText) {
    await editText(msg, initialText).catch(() => {})
  }

  let last = null
  const loops = Math.max(1, Number(repeat) || 1)

  for (let loop = 0; loop < loops; loop++) {
    for (let i = 0; i < cleanFrames.length; i++) {
      if (loop || i) await sleep(delayMs)
      last = await editText(msg, cleanFrames[i]).catch(async () => {
        // Telegram may reject identical rapid edits. Keep animation alive.
        await sleep(Math.max(120, delayMs))
        return null
      })
    }
  }

  return last
}

export async function getTargetUser(client, msg, rawArg = '') {
  try {
    const replied = await client.getReplyTo(msg)
    if (replied) {
      let sender = null
      try { sender = await replied.getCompleteSender() } catch {}
      sender ||= replied.sender || null
      if (sender?.id) return sender
    }
  } catch {}

  const input = String(rawArg || '').trim()
  if (input) {
    try {
      return await client.getUser(input)
    } catch {}
  }

  try {
    return await client.getMe()
  } catch {
    return null
  }
}

export function displayUser(user) {
  if (!user) return 'Unknown'
  if (user.username) return `@${user.username}`
  return String(
    user.displayName ||
    [user.firstName, user.lastName].filter(Boolean).join(' ') ||
    user.id ||
    'Unknown'
  )
}

export function progressBar(percent, size = 10) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0))
  const fill = Math.round((p / 100) * size)
  return `${'█'.repeat(fill)}${'░'.repeat(Math.max(0, size - fill))}`
}

export function formatError(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
}
