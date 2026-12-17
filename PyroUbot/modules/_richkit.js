export function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function errText(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
}

export function limitText(value = '', max = 3500) {
  const text = String(value ?? '')
  return text.length <= max ? text : `${text.slice(0, max)}\n...`
}

export function normalizeUrl(value = '') {
  let url = String(value || '').trim()
  if (!url) return ''
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  try {
    return new URL(url).toString()
  } catch {
    return ''
  }
}

export async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(Number(options.timeout || 20000)),
    headers: {
      'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.2',
      ...(options.headers || {})
    },
    ...options
  })

  if (!response.ok) {
    throw new Error(`HTTP_${response.status}`)
  }

  return response.json()
}

export async function fetchBuffer(url, options = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(Number(options.timeout || 30000)),
    headers: {
      'User-Agent': 'Mozilla/5.0 RaraaUserbot/5.2',
      ...(options.headers || {})
    },
    redirect: 'follow',
    ...options
  })

  if (!response.ok) {
    throw new Error(`HTTP_${response.status}`)
  }

  return {
    buffer: Buffer.from(await response.arrayBuffer()),
    contentType: String(response.headers.get('content-type') || ''),
    finalUrl: response.url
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

export async function targetUser(client, msg, raw = '') {
  try {
    const replied = await client.getReplyTo(msg)
    if (replied) {
      let sender = null
      try { sender = await replied.getCompleteSender() } catch {}
      sender ||= replied.sender || null
      if (sender?.id) return sender
    }
  } catch {}

  const input = String(raw || '').trim()
  if (input) {
    try {
      return await client.getUser(input)
    } catch {}
  }

  return null
}

export async function richNotice(rich, {
  title = 'USERBOT',
  icon = 'info',
  rows = [],
  quote = '',
  description = '',
  replyMarkup
} = {}) {
  const table = (rows || []).map(([leftIcon, left, right]) => `
<tr>
<th>${rich.emoji(leftIcon || 'dot')} ${esc(left)}</th>
<td>${right}</td>
</tr>`).join('')

  const html = `
<h2>${rich.emoji(icon)} ${esc(title)}</h2>
${table ? `<table bordered striped>${table}</table>` : ''}
${quote ? `<blockquote>${rich.emoji('sparkle')} ${quote}</blockquote>` : ''}`

  return rich.reply(html, {
    title,
    description: description || title,
    replyMarkup
  })
}

export function objectRows(value, rich, limit = 30) {
  if (value === null || value === undefined) {
    return [[ 'info', 'Hasil', '<code>-</code>' ]]
  }

  if (typeof value !== 'object') {
    return [[ 'info', 'Hasil', `<blockquote>${esc(limitText(value, 2500))}</blockquote>` ]]
  }

  const entries = Object.entries(value).slice(0, limit)
  return entries.map(([key, val], index) => [
    index % 2 ? 'dot' : 'info',
    key,
    typeof val === 'object'
      ? `<code>${esc(limitText(JSON.stringify(val), 900))}</code>`
      : `<code>${esc(limitText(val, 900))}</code>`
  ])
}

export function decodeHtmlEntities(text = '') {
  return String(text)
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
}

export function extractMeta(html = '', property = '') {
  const source = String(html || '')
  const prop = String(property || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${prop}["']`, 'i')
  ]

  for (const pattern of patterns) {
    const match = source.match(pattern)
    if (match?.[1]) return decodeHtmlEntities(match[1])
  }
  return ''
}

export function randomChoice(items = []) {
  if (!Array.isArray(items) || !items.length) return null
  return items[Math.floor(Math.random() * items.length)]
}

export function formatBytes(bytes = 0) {
  let value = Number(bytes || 0)
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index++
  }
  return `${value.toFixed(index ? 2 : 0)} ${units[index]}`
}

export const meta = {
  title: 'Rich Module Helper',
  hidden: true
}
