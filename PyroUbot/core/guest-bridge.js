import { randomBytes } from 'node:crypto'

const queue = new Map()
const MAX_PENDING = 500
const PENDING_MS = 16000

export function startGuestInvocation(ownerId, chatId, query, ttlMs = PENDING_MS) {
  const owner = Number(ownerId || 0)
  const chat = Number(chatId || 0)
  if (!owner || !chat || !String(query || '').startsWith('ubrichguest:')) {
    throw new Error('GUEST_ARGUMENTS_INVALID')
  }
  if (queue.size >= MAX_PENDING) throw new Error('GUEST_QUEUE_BUSY')
  const nonce = randomBytes(12).toString('base64url')
  let settle
  const promise = new Promise((resolve, reject) => { settle = { resolve, reject } })
  // When sending the @mention itself fails, cancellation may reject the
  // promise before the caller awaits it. Install a handler to prevent an
  // unhandled-rejection crash while preserving rejection for awaiters.
  promise.catch(() => {})
  // Jika mention gagal sebelum caller await, cegah unhandled rejection.
  promise.catch(() => {})
  const timer = setTimeout(() => {
    queue.delete(nonce)
    settle.reject(new Error('GUEST_QUERY_TIMEOUT: aktifkan Guest Mode di BotFather dan pastikan mention bot diterima'))
  }, Math.max(2500, Math.min(60000, Number(ttlMs) || PENDING_MS)))
  timer.unref?.()
  queue.set(nonce, { ownerId: owner, chatId: chat, query, timer, settle, claimed: false })
  return { nonce, promise, cancel: (err) => finishGuestInvocation(nonce, err || new Error('GUEST_CANCELLED')) }
}

export function getGuestInvocation(text, senderId, chatId, { guestPrivateChat = false } = {}) {
  const found = String(text || '').match(/(?:^|\s)#gb_([A-Za-z0-9_-]{16})(?:\s|$)/)
  if (!found) return null
  const entry = queue.get(found[1])
  if (!entry || entry.claimed || entry.ownerId !== Number(senderId || 0)) return null
  // Guest private chats may use a virtual Bot API chat ID distinct from the
  // recipient peer ID exposed by mtcute; nonce and sender stay mandatory.
  if (!guestPrivateChat && entry.chatId !== Number(chatId || 0)) return null
  entry.claimed = true
  return { nonce: found[1], ...entry }
}

export function finishGuestInvocation(nonce, error = null, result = true) {
  const entry = queue.get(String(nonce || ''))
  if (!entry) return false
  clearTimeout(entry.timer)
  queue.delete(String(nonce))
  if (error) entry.settle.reject(error)
  else entry.settle.resolve(result)
  return true
}
