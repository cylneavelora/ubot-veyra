// MEYMELL V5 — explicit opt-in Premium owner-account companion.
// A Premium user can publish custom emoji only as that real user/channel identity.
// This module never changes another account's Telegram Premium entitlements.
import { randomLong } from '@mtcute/core/utils.js'

const altCache = new Map()
const cacheUntil = new Map()
const RE_EMOJI = /^<tg-emoji\s+emoji-id=["'](\d{8,22})["'][^>]*>([\s\S]*?)<\/tg-emoji>/i

function decodeEntities(s = '') {
  return String(s)
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, token) => {
      const n = /^x/i.test(token) ? parseInt(token.slice(1), 16) : Number(token)
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff)
        ? String.fromCodePoint(n) : ''
    })
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
}

// Minimal Rich -> plain text converter that RETAINS emoji IDs and original
// Unicode alternatives. Rich tables/buttons cannot be sent by a user account.
export function companionTokens(html = '') {
  const input = String(html)
    .replace(/<tg-button-row\b[^>]*>[\s\S]*?<\/tg-button-row>/gi, '')
    .replace(/<tg-button\b[^>]*>[\s\S]*?<\/tg-button>/gi, '')
    .replace(/<tg-(?:slideshow|collage)\b[^>]*>[\s\S]*?<\/tg-(?:slideshow|collage)>/gi, '')
    .replace(/<tg-thinking\b[^>]*>[\s\S]*?<\/tg-thinking>/gi, '')
    .replace(/<br\s*\/?\s*>|<\/p\s*>|<\/h[1-6]\s*>|<\/tr\s*>|<\/li\s*>|<\/blockquote\s*>|<\/footer\s*>|<hr\s*\/?>/gi, '\n')
    .replace(/<\/th\s*>/gi, ':  ')
    .replace(/<\/td\s*>/gi, '  ')
    .replace(/<li(?:\s+[^>]*)?>/gi, '• ')
  const out = []
  let cursor = 0
  while (cursor < input.length) {
    const rem = input.slice(cursor)
    const emoji = rem.match(RE_EMOJI)
    if (emoji) {
      out.push({ id: emoji[1], alt: decodeEntities(emoji[2].replace(/<[^>]*>/g, '')) })
      cursor += emoji[0].length
      continue
    }
    if (input[cursor] === '<') {
      const end = input.indexOf('>', cursor + 1)
      if (end !== -1) {
        cursor = end + 1
        continue
      }
    }
    const next = input.indexOf('<', cursor + 1)
    const end = next === -1 ? input.length : next
    out.push({ text: decodeEntities(input.slice(cursor, end)) })
    cursor = end
  }
  return out
}

export function compileCompanionTokens(tokens, alts = new Map()) {
  let text = ''
  const entities = []
  for (const token of tokens) {
    if ('text' in token) {
      text += token.text
    } else if (token.id) {
      const alt = String(alts.get(String(token.id)) || token.alt || '✨')
      const offset = text.length // JavaScript string indices use UTF-16, as MTProto requires
      text += alt
      entities.push({
        _: 'messageEntityCustomEmoji',
        offset,
        length: alt.length,
        documentId: BigInt(token.id)
      })
    }
  }
  // Avoid overflow and silently cut-off custom emoji entities.
  if (!text.trim() || text.length > 3900 || entities.length > 90) {
    throw new Error('COMPANION_TEXT_TOO_LONG_OR_EMPTY')
  }
  return { message: text, entities }
}

async function getExactAlts(client, tokens) {
  const ids = [...new Set(tokens.map(x => x.id).filter(Boolean))]
  const now = Date.now()
  const missing = ids.filter(id => !altCache.has(id) || cacheUntil.get(id) <= now)
  if (missing.length) {
    try {
      const documents = await client.call({
        _: 'messages.getCustomEmojiDocuments',
        documentId: missing.map(x => BigInt(x))
      })
      for (const doc of Array.isArray(documents) ? documents : []) {
        const id = String(doc?.id || '')
        const emoji = (doc?.attributes || []).find(x =>
          x?._ === 'documentAttributeCustomEmoji' || x?.className === 'documentAttributeCustomEmoji'
        )
        if (id && emoji?.alt) {
          altCache.set(id, emoji.alt)
          cacheUntil.set(id, now + 24 * 3600_000)
        }
      }
    } catch {
      // Unsupported/blocked document lookup is not a permission bypass.
      // Telegram still validates each fallback alt and Premium entitlement.
    }
  }
  return altCache
}

export async function sendPremiumCompanionText(client, chatId, html) {
  if (!client || !chatId) throw new Error('COMPANION_NOT_READY')
  const tokens = companionTokens(html)
  const alts = await getExactAlts(client, tokens)
  // Telegram ignores a custom emoji entity if its visible Unicode fallback
  // differs from the actual document alt. Never falsely report success.
  if (tokens.some(token => token.id && !alts.has(String(token.id)))) {
    throw new Error('COMPANION_EMOJI_LOOKUP_FAILED')
  }
  const { message, entities } = compileCompanionTokens(tokens, alts)
  const peerId = typeof chatId === 'string' && /^-?\d+$/.test(chatId)
    ? Number(chatId) : chatId
  if (typeof peerId === 'number' && !Number.isSafeInteger(peerId)) {
    throw new Error('COMPANION_CHAT_ID_UNSAFE')
  }
  const peer = await client.resolvePeer(peerId)
  const updates = await client.call({
    _: 'messages.sendMessage',
    peer,
    message,
    randomId: randomLong(),
    noWebpage: true,
    ...(entities.length ? { entities } : {})
  })
  client.handleClientUpdate?.(updates, true)
  return true
}
