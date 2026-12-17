import { randomBytes } from 'node:crypto'

const STORE_KEY = Symbol.for('celine.generic.media.actions.v1')

const DEFAULT_TTL_MS = Math.max(
  5 * 60_000,
  Number(process.env.MEDIA_ACTION_TTL_MS || 30 * 60_000)
)

const MAX_ITEMS = Math.max(
  1,
  Math.min(10, Number(process.env.MEDIA_ACTION_MAX_ITEMS || 10))
)

function store() {
  const current = globalThis[STORE_KEY]
  if (current instanceof Map) return current

  const map = new Map()
  globalThis[STORE_KEY] = map
  return map
}

function safeUrl(value = '') {
  const raw = String(value || '').trim()
  if (!/^https?:\/\//i.test(raw)) return ''

  try {
    const url = new URL(raw)
    if (!['http:', 'https:'].includes(url.protocol)) return ''
    return url.toString()
  } catch {
    return ''
  }
}

function normalizeUrls(input = []) {
  const list = Array.isArray(input) ? input : [input]
  const seen = new Set()
  const out = []

  for (const value of list) {
    const url = safeUrl(
      typeof value === 'string'
        ? value
        : value?.url || value?.src || value?.download || value?.media || ''
    )
    if (!url || seen.has(url)) continue
    seen.add(url)
    out.push(url)
    if (out.length >= MAX_ITEMS) break
  }

  return out
}

function normalizeKind(value = 'auto') {
  const kind = String(value || 'auto').trim().toLowerCase()
  if (['photo', 'video', 'audio', 'voice', 'animation', 'document', 'auto'].includes(kind)) {
    return kind
  }
  return 'auto'
}

function makeToken() {
  return randomBytes(8).toString('base64url').slice(0, 12)
}

/**
 * Daftarkan tombol media generik.
 *
 * Future module cukup:
 *   const callbackData = registerMediaAction({
 *     ownerId: self.id,
 *     chatId: msg.chat.id,
 *     kind: 'photo',
 *     url: imageUrl
 *   })
 *
 * Lalu:
 *   rich.button('AMBIL FOTO', { callbackData, ... })
 *
 * Tidak perlu edit control-bot lagi.
 */
export function registerMediaAction({
  ownerId,
  chatId,
  kind = 'auto',
  url = '',
  urls = [],
  fileName = '',
  fileNames = [],
  mimeType = '',
  headers = {},
  resolveUrls = null,
  // buffer: data gambar lokal (hasil canvas). Dipakai kalau upload hosting gagal /
  // supaya tombol AMBIL FOTO tetap jalan tanpa fetch ulang.
  buffer = null,
  ttlMs = DEFAULT_TTL_MS,
  maxBytes = 120 * 1024 * 1024,
  label = ''
} = {}) {
  const owner = Number(ownerId || 0)
  const chat = Number(chatId || 0)

  if (!owner) throw new Error('MEDIA_ACTION_OWNER_INVALID')
  if (!chat) throw new Error('MEDIA_ACTION_CHAT_INVALID')

  const normalizedUrls = normalizeUrls([
    ...(Array.isArray(urls) ? urls : [urls]),
    url
  ])

  const hasBuffer = Buffer.isBuffer(buffer) && buffer.length > 0

  if (!normalizedUrls.length && typeof resolveUrls !== 'function' && !hasBuffer) {
    throw new Error('MEDIA_ACTION_URL_EMPTY')
  }

  const token = makeToken()
  const now = Date.now()
  const duration = Math.max(
    60_000,
    Math.min(24 * 60 * 60_000, Number(ttlMs) || DEFAULT_TTL_MS)
  )

  store().set(token, {
    token,
    ownerId: owner,
    chatId: chat,
    kind: normalizeKind(kind),
    urls: normalizedUrls,
    fileName: String(fileName || '').trim(),
    fileNames: Array.isArray(fileNames)
      ? fileNames.map((x) => String(x || '').trim()).filter(Boolean).slice(0, MAX_ITEMS)
      : [],
    mimeType: String(mimeType || '').trim().toLowerCase(),
    headers: headers && typeof headers === 'object' ? { ...headers } : {},
    resolveUrls: typeof resolveUrls === 'function' ? resolveUrls : null,
    buffer: hasBuffer ? buffer : null,
    maxBytes: Math.max(
      1024 * 1024,
      Math.min(1024 * 1024 * 1024, Number(maxBytes) || 120 * 1024 * 1024)
    ),
    label: String(label || '').trim().slice(0, 80),
    createdAt: now,
    expiresAt: now + duration
  })

  return `mx:${owner}:${chat}:${token}`
}

export function getMediaAction(token = '') {
  const key = String(token || '').trim()
  if (!key) return null

  const map = store()
  const record = map.get(key)
  if (!record) return null

  if (!record.expiresAt || Date.now() > Number(record.expiresAt)) {
    map.delete(key)
    return null
  }

  return record
}

export function deleteMediaAction(token = '') {
  return store().delete(String(token || '').trim())
}

export function normalizeMediaActionUrls(value = []) {
  return normalizeUrls(value)
}
