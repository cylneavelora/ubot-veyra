/**
 * Pending QRIS dinamis — pola Celine Richmessage
 * Buffer PNG disimpan in-memory; token pendek untuk inline query "qris:<token>".
 */
import crypto from 'node:crypto'

const PENDING_TTL_MS = 2 * 60 * 1000
const pending = new Map()

function cleanupExpired() {
  const now = Date.now()
  for (const [token, entry] of pending.entries()) {
    if (now - (entry.createdAt || 0) > PENDING_TTL_MS) pending.delete(token)
  }
}

/**
 * @param {Buffer} buffer PNG QR
 * @param {{ mode?: string, nominal?: number|null, merchant?: string, data?: object, replyMarkup?: object, botName?: string }} meta
 */
export function createQrisPending(buffer, meta = {}) {
  cleanupExpired()
  const token = crypto.randomBytes(6).toString('hex')
  pending.set(token, {
    buffer: Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []),
    mode: meta.mode || 'QRIS All Payment',
    nominal: meta.nominal != null ? meta.nominal : null,
    merchant: meta.merchant || 'Merchant',
    data: meta.data || {},
    replyMarkup: meta.replyMarkup || undefined,
    botName: meta.botName || 'Celine',
    createdAt: Date.now()
  })
  return token
}

export function getQrisPending(token) {
  cleanupExpired()
  return pending.get(String(token || '')) || null
}

export function consumeQrisPending(token) {
  return pending.delete(String(token || ''))
}
