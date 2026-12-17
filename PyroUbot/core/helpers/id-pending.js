/**
 * Pending ".id" — pola sama dengan qris-pending.js (dan userbotIdPending.js di Celine).
 * Buffer PNG kartu + baris tabel disimpan in-memory; token pendek dipakai di
 * inline query "id:<token>" supaya control bot bisa menempel foto + tabel
 * dalam SATU rich message.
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
 * @param {Buffer} buffer PNG kartu canvas
 * @param {{ title?: string, rows?: Array<[string,string]>, html?: string, copyText?: string }} meta
 */
export function createIdPending(buffer, meta = {}) {
  cleanupExpired()
  const token = crypto.randomBytes(6).toString('hex')
  pending.set(token, {
    buffer: Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []),
    title: meta.title || 'Info User',
    rows: Array.isArray(meta.rows) ? meta.rows : [],
    html: String(meta.html || ''),
    copyText: meta.copyText ? String(meta.copyText) : '',
    createdAt: Date.now()
  })
  return token
}

export function getIdPending(token) {
  cleanupExpired()
  return pending.get(String(token || '')) || null
}

export function consumeIdPending(token) {
  return pending.delete(String(token || ''))
}
