// MEYMELL Inspector V14 — structural message inspection, NOT source-code extraction.
// One-file owner-only plugin for PyroUbot MTcute. Does not modify or delete target messages.
import { Dispatcher } from '@mtcute/dispatcher'
import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'Rich Inspector',
  description: 'Periksa struktur Rich Message, emoji, tombol, dan inline bot pada pesan Telegram.',
  usage: '{prefix}inspect (reply pesan / link) | {prefix}inspect json (reply/link) | {prefix}inspect watch (reply) | {prefix}inspect stop',
  category: 'Owner Tools',
  emoji: 'search',
  hidden: true
}

const LIMIT = 12000
const WATCH_LIMIT = 30
const WATCH_DURATION = 10 * 60_000
const watchByClient = new WeakMap()
const handlersByClient = new WeakSet()
const sensitiveKey = /^(?:accessHash|access_hash|fileReference|file_reference|authKey|auth_key|token|password|session|secret|phone|phoneNumber|apiHash|api_hash)$/i

const scalar = (v) => v === null || ['string', 'number', 'boolean', 'bigint', 'undefined'].includes(typeof v)
const val = (v) => v == null ? '' : typeof v === 'bigint' ? String(v) : String(v)
const short = (v, size = 120) => val(v).replace(/[\u0000-\u001f]/g, ' ').slice(0, size)
const idOf = (v) => v == null ? '' : typeof v === 'object' ? val(v.id ?? v.userId ?? v.channelId ?? v.chatId ?? '') : val(v)
const record = (obj, keys) => Object.fromEntries(keys.filter(k => obj?.[k] !== undefined).map(k => [k, obj[k]]))
const getChatId = (m) => val(m?.chat?.id ?? m?.chatId ?? m?.raw?.peerId?.chatId ?? '')
const getSenderId = (m) => val(m?.sender?.id ?? m?.from?.id ?? m?.raw?.fromId?.userId ?? m?.raw?.fromId?.channelId ?? '')
const getViaBotId = (m) => val(m?.raw?.viaBotId ?? m?.viaBotId ?? m?.viaBot?.id ?? '')
const getMsgId = (m) => Number(m?.id ?? m?.raw?.id ?? 0)
const getRawRich = (m) => m?.raw?.richMessage ?? m?.richMessage?.raw ?? m?.richMessage ?? null
const nameOf = (o) => val(o?._ ?? o?.type ?? o?.kind ?? o?.constructor?.name ?? '').replace(/^Object$/, '')

function safeObject(value, depth = 0, visited = new WeakSet(), budget = { n: 0 }) {
  if (value === null || value === undefined) return null
  if (typeof value === 'bigint') return String(value)
  if (typeof value === 'string') return value.slice(0, 5000)
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return `[bytes: ${value.length}]`
  if (typeof value !== 'object') return `[${typeof value}]`
  if (visited.has(value)) return '[circular]'
  if (budget.n++ > 1500 || depth > 14) return '[limit]'
  visited.add(value)
  if (Array.isArray(value)) return value.slice(0, 120).map(x => safeObject(x, depth + 1, visited, budget))
  const out = {}
  for (const [key, v] of Object.entries(value).slice(0, 90)) {
    if (sensitiveKey.test(key)) { out[key] = '[redacted]'; continue }
    if (key === '_peers' || key === 'client' || key === 'storage') continue
    out[key] = safeObject(v, depth + 1, visited, budget)
  }
  return out
}

function scanTree(roots = []) {
  const nodes = new Map()
  const emojiIds = new Set()
  const emojiEntities = []
  const buttons = []
  const seen = new WeakSet()
  let visited = 0
  let truncated = false

  function go(obj, path = '$', depth = 0) {
    if (!obj || typeof obj !== 'object' || seen.has(obj)) return
    if (depth > 24 || visited > LIMIT) { truncated = true; return }
    seen.add(obj)
    visited += 1
    if (Array.isArray(obj)) {
      for (let i = 0; i < Math.min(obj.length, 300); i++) go(obj[i], `${path}[${i}]`, depth + 1)
      return
    }
    const type = nameOf(obj)
    if (type && type !== 'Object' && type !== 'Array') nodes.set(type, (nodes.get(type) ?? 0) + 1)
    const keyText = type.toLowerCase()
    const explicitEmoji = /custom.?emoji/.test(keyText) || (obj.emojiId != null || obj.customEmojiId != null || obj.custom_emoji_id != null)
    if (explicitEmoji) {
      const emoji = obj.documentId ?? obj.document_id ?? obj.customEmojiId ?? obj.custom_emoji_id ?? obj.emojiId ?? obj.id
      if (emoji != null && /^\d{8,25}$/.test(val(emoji))) {
        emojiIds.add(val(emoji))
        emojiEntities.push({ id: val(emoji), source: type || path, offset: obj.offset ?? null, length: obj.length ?? null })
      }
    }
    if (/button/.test(keyText) && buttons.length < 80) {
      buttons.push({
        type: type || 'button',
        label: short(obj.text ?? obj.label ?? obj.title ?? '', 70),
        url: short(obj.url ?? '', 150),
        callbackBytes: obj.data?.length ?? obj.callbackData?.length ?? null
      })
    }
    for (const [key, value] of Object.entries(obj)) {
      if (key === '_peers' || key === 'client' || key === 'storage') continue
      if (Buffer.isBuffer(value) || value instanceof Uint8Array || scalar(value)) continue
      go(value, `${path}.${key}`, depth + 1)
    }
  }
  roots.forEach((root, i) => go(root, `$[${i}]`))
  return {
    inspectedNodes: visited, truncated,
    nodeTypes: Object.fromEntries([...nodes].sort((a, b) => b[1] - a[1]).slice(0, 80)),
    customEmojiIds: [...emojiIds], emojiEntities: emojiEntities.slice(0, 70), buttons
  }
}

export function analyzeInspectorMessage(message) {
  const raw = message?.raw || {}
  const rich = getRawRich(message)
  const entities = raw.entities ?? message?.entities ?? []
  const markup = raw.replyMarkup ?? message?.replyMarkup ?? null
  const media = raw.media ?? null
  const tree = scanTree([rich, entities, markup])
  const types = Object.keys(tree.nodeTypes)
  const richPresent = Boolean(rich)
  const contains = (regex) => types.filter(t => regex.test(t)).slice(0, 15)
  return {
    chatId: getChatId(message), messageId: getMsgId(message),
    senderId: getSenderId(message), viaBotId: getViaBotId(message),
    date: raw.date || message?.date || null,
    editDate: raw.editDate || message?.editDate || null,
    format: richPresent ? 'RICH MESSAGE' : entities?.length ? 'TEXT + ENTITIES' : 'TEKS / MEDIA',
    mediaType: nameOf(media) || nameOf(message?.media) || 'none',
    textSample: short(message?.text ?? raw.message ?? '', 330),
    richPresent, richType: nameOf(rich) || (richPresent ? 'RichObject' : 'none'),
    tableNodes: contains(/table|row|cell/i),
    quoteNodes: contains(/quote|block.?quote/i),
    mediaNodes: contains(/video|audio|media|photo/i),
    buttonNodes: contains(/button/i),
    emojiIds: tree.customEmojiIds,
    emojiOccurrences: tree.emojiEntities,
    buttons: tree.buttons,
    nodeTypes: tree.nodeTypes,
    inspectedNodes: tree.inspectedNodes,
    truncated: tree.truncated,
    hasReplyMarkup: Boolean(markup),
    rawSnapshot: {
      richMessage: safeObject(rich),
      entities: safeObject(entities),
      replyMarkup: safeObject(markup),
      mediaType: nameOf(media),
      messageFields: record(raw, ['_', 'id', 'date', 'editDate', 'viaBotId', 'message'])
    }
  }
}

// Check the real MTProto documentAttributeCustomEmoji.free flag, not the
// appearance of an emoji in Telegram's UI. Accept mtcute BigInt/Long shapes.
function decimalDocumentId(raw) {
  if (raw == null) return ''
  if (typeof raw === 'bigint') return raw.toString(10)
  if (typeof raw === 'string' || typeof raw === 'number') {
    const str = String(raw)
    return /^\d{8,25}$/.test(str) ? str : ''
  }
  if (typeof raw === 'object') {
    if (raw.low != null && raw.high != null) {
      const low = BigInt(Number(raw.low) >>> 0)
      const high = BigInt(Number(raw.high) >>> 0)
      return ((high << 32n) | low).toString(10)
    }
    if (raw.id != null && raw.id !== raw) return decimalDocumentId(raw.id)
    const str = typeof raw.toString === 'function' ? raw.toString() : ''
    if (/^\d{8,25}$/.test(str)) return str
  }
  return ''
}

// MTProto documents can arrive as full `document`, `documentEmpty`, or wrappers
// depending on the session/layer. Never label a document Premium until its
// custom-emoji attribute has actually been parsed.
function typeName(o) {
  if (o == null) return 'null'
  if (typeof o !== 'object') return typeof o
  const type = o._ ?? o.type ?? o.kind ?? o.className ?? o.constructor?.name
  return typeof type === 'string' ? type : 'object'
}

function documentBody(input) {
  if (!input || typeof input !== 'object') return input
  if (Array.isArray(input.attributes)) return input
  if (input.document && typeof input.document === 'object') return input.document
  if (input.raw && typeof input.raw === 'object') return input.raw
  return input
}

function customEmojiAttr(doc) {
  const attrs = Array.isArray(doc?.attributes) ? doc.attributes : []
  return attrs.find(a => {
    const tag = typeName(a)
    // In mtcute raw TL, `_` should be documentAttributeCustomEmoji.
    // Some libraries expose a different type name but the same TL fields.
    return /documentAttributeCustomEmoji|custom.?emoji/i.test(tag) ||
      (a && typeof a === 'object' && typeof a.alt === 'string' &&
        (a.stickerset != null || a.stickerSet != null) &&
        !/documentAttributeSticker$/i.test(tag))
  }) ?? null
}

function inspectDocumentShape(input) {
  const doc = documentBody(input)
  const attrs = Array.isArray(doc?.attributes) ? doc.attributes : []
  return {
    type: typeName(input),
    bodyType: typeName(doc),
    keys: input && typeof input === 'object' ? Object.keys(input).slice(0, 18) : [],
    bodyKeys: doc && typeof doc === 'object' ? Object.keys(doc).slice(0, 18) : [],
    parsedId: decimalDocumentId(doc?.id) || null,
    attributesCount: attrs.length,
    attributeTypes: attrs.map(typeName).slice(0, 10),
    sampleAttributeKeys: attrs.slice(0, 2).map(a => Object.keys(a || {}).slice(0, 12))
  }
}

async function getFreeFlags(client, ids) {
  const unique = [...new Set(ids.map(decimalDocumentId).filter(Boolean))]
  const result = {}
  const diagnostics = {
    requested: unique.length, returned: 0, verified: 0,
    emptyDocuments: 0, missingAttributes: 0, unparseableIds: 0,
    unmatchedIds: 0, duplicateIds: 0,
    documentTypes: {}, attributeTypes: {}, samples: [], errors: []
  }
  if (!unique.length) return { values: result, diagnostics }
  if (typeof client?.call !== 'function') {
    diagnostics.errors.push('Sesi MTcute tidak menyediakan method client.call')
    return { values: result, diagnostics }
  }
  const requestedSet = new Set(unique)
  for (let i = 0; i < unique.length; i += 25) {
    const batch = unique.slice(i, i + 25)
    try {
      const response = await client.call({
        _: 'messages.getCustomEmojiDocuments',
        documentId: batch.map(id => BigInt(id))
      })
      const documents = Array.isArray(response)
        ? response
        : (Array.isArray(response?.documents) ? response.documents
          : (Array.isArray(response?.items) ? response.items : []))
      diagnostics.returned += documents.length
      for (const input of documents) {
        const doc = documentBody(input)
        const shape = inspectDocumentShape(input)
        if (diagnostics.samples.length < 3) diagnostics.samples.push(shape)
        diagnostics.documentTypes[shape.bodyType] = (diagnostics.documentTypes[shape.bodyType] || 0) + 1
        const attrs = Array.isArray(doc?.attributes) ? doc.attributes : []
        for (const attribute of attrs) {
          const k = typeName(attribute)
          diagnostics.attributeTypes[k] = (diagnostics.attributeTypes[k] || 0) + 1
        }
        if (/documentEmpty/i.test(shape.bodyType) || /documentEmpty/i.test(shape.type)) {
          diagnostics.emptyDocuments++
          continue
        }
        const docId = decimalDocumentId(doc?.id)
        if (!docId) { diagnostics.unparseableIds++; continue }
        if (!requestedSet.has(docId)) { diagnostics.unmatchedIds++; continue }
        const attr = customEmojiAttr(doc)
        if (!attr) { diagnostics.missingAttributes++; continue }
        if (result[docId]) { diagnostics.duplicateIds++; continue }
        // In TL `free:flags.0?true` means absence is false/restricted.
        // Only infer that when the real custom emoji attribute is present.
        const flags = Number(attr.flags)
        const isFree = attr.free === true ||
          (attr.free == null && Number.isInteger(flags) && (flags & 1) === 1)
        result[docId] = {
          free: Boolean(isFree),
          alt: short(attr.alt, 15),
          status: isFree ? 'FREE' : 'PREMIUM_OR_RESTRICTED'
        }
        diagnostics.verified++
      }
    } catch (error) {
      const e = short(error?.message || error, 170)
      diagnostics.errors.push(`batch ${Math.floor(i / 25) + 1}: ${e}`)
      console.warn('[INSPECT EMOJI LOOKUP V14]', e)
    }
  }
  return { values: result, diagnostics }
}

function toReport(data, freeFlags = {}, diagnostics = {}) {
  const tagLines = Object.entries(data.nodeTypes).slice(0, 18).map(([k, v]) => `${k}: ${v}`)
  const emojiLines = data.emojiIds.map((id, i) => {
    const flag = freeFlags[id]
    return `${i + 1}. ${id}${flag ? ` • ${flag.free ? 'FREE' : 'PREMIUM/RESTRICTED'} • ${flag.alt}` : ' • free belum diverifikasi'}`
  })
  const buttonLines = data.buttons.slice(0, 16).map((b, i) => `${i + 1}. ${b.type}: ${b.label || '(tanpa label)'}${b.url ? ` → ${b.url}` : ''}`)
  const nFree = Object.values(freeFlags).filter(x => x?.free === true).length
  const nRestricted = Object.values(freeFlags).filter(x => x?.free === false).length
  const nUnknown = Math.max(0, data.emojiIds.length - nFree - nRestricted)
  return [
    '🔎 MEYMELL RICH INSPECTOR V14',
    `Chat: ${data.chatId} | Msg: ${data.messageId}`,
    `Pengirim: ${data.senderId || '-'} | Via bot: ${data.viaBotId || '-'}`,
    `Format: ${data.format} (${data.richType})`,
    `Media: ${data.mediaType} | Reply markup: ${data.hasReplyMarkup ? 'ada' : 'tidak'}`,
    `Emoji custom: ${data.emojiIds.length} ID berbeda`,
    `Flag free: ${nFree} gratis | ${nRestricted} terbatas | ${nUnknown} belum diketahui`,
    `Lookup MTProto: ${diagnostics.verified ?? 0}/${diagnostics.requested ?? 0} terverifikasi (respons: ${diagnostics.returned ?? 0})${diagnostics.errors?.length ? ' | Error: ' + diagnostics.errors.slice(0, 2).join('; ') : ''}`,,
    `Diagnostik: empty=${diagnostics.emptyDocuments ?? 0}, tanpa atribut=${diagnostics.missingAttributes ?? 0}, id tidak terbaca=${diagnostics.unparseableIds ?? 0}, id tak cocok=${diagnostics.unmatchedIds ?? 0}` ,
    `Tipe dokumen: ${Object.entries(diagnostics.documentTypes || {}).map(([k,v]) => `${k}:${v}`).join(', ') || '-'}` ,
    `Tipe atribut: ${Object.entries(diagnostics.attributeTypes || {}).map(([k,v]) => `${k}:${v}`).join(', ') || '-'}` ,
    `Tombol Rich/Inline: ${data.buttons.length} node`,
    `Diedit: ${data.editDate ? 'YA' : 'tidak diketahui/tidak'}`,
    `Quote: ${data.quoteNodes.join(', ') || '-'} | Tabel: ${data.tableNodes.join(', ') || '-'}`,
    '', 'EMOJI ID:', ...(emojiLines.length ? emojiLines : ['Tidak ditemukan pada field yang terbaca.']),
    '', 'TOMBOL:', ...(buttonLines.length ? buttonLines : ['Tidak ditemukan pada field yang terbaca.']),
    '', 'TIPE NODE:', ...(tagLines.length ? tagLines : ['Tidak ada node TL yang teridentifikasi.']),
    '', `CONTOH TEKS: ${data.textSample || '(kosong / konten Rich)'}`,
    '', 'Catatan: ini analisis protokol Telegram, bukan source .js asli. Field tak tersedia tidak dapat disimpulkan dari screenshot.'
  ].join('\n').slice(0, 8500)
}

async function sendPrivate(client, text) {
  const slices = text.match(/[\s\S]{1,3700}/g) || ['(kosong)']
  for (const part of slices.slice(0, 5)) await client.sendText('me', part)
}

async function sendJson(client, data, freeFlags = {}, diagnostics = {}) {
  const name = `meymell_inspect_${data.messageId || 'message'}.json`
  const document = Buffer.from(JSON.stringify({ schema: 'celine-inspector-v14', createdAt: new Date().toISOString(),
    analysis: data, emojiInfo: freeFlags, emojiLookup: diagnostics }, (_key, value) => typeof value === 'bigint' ? String(value) : value, 2), 'utf8')
  if (document.length > 500_000) throw new Error('JSON terlalu besar, coba pesan lain.')
  return client.sendMedia('me', InputMedia.document(document, {
    fileName: name, fileMime: 'application/json'
  }), { caption: '🔎 Celine Rich Inspector • laporan JSON' })
}

async function getTarget(client, msg, link = '') {
  if (link) {
    if (!/^https?:\/\/(?:t\.me|telegram\.me)\/(?:c\/\d+\/\d+|[A-Za-z0-9_]+\/\d+)(?:\?.*)?$/i.test(link)) {
      throw new Error('Link harus berupa tautan pesan t.me yang valid.')
    }
    if (typeof client.getMessageByLink !== 'function') throw new Error('Versi mtcute belum mendukung getMessageByLink.')
    return client.getMessageByLink(link)
  }
  // Prefer high-level method; fallback on explicit message id for older MTcute.
  try {
    const replied = await client.getReplyTo(msg)
    if (replied) return replied
  } catch {}
  const id = Number(msg?.replyToMessageId ?? msg?.raw?.replyTo?.replyToMsgId ?? 0)
  if (id > 0) {
    const list = await client.getMessages(msg.chat.id, [id])
    return list?.[0] ?? null
  }
  return null
}

function listenerState(client) {
  if (!watchByClient.has(client)) watchByClient.set(client, new Map())
  return watchByClient.get(client)
}

function watches(client, chatId) { return listenerState(client).get(chatId) }

function captureWatchedMessage(client, message, action) {
  const entry = watches(client, getChatId(message))
  if (!entry) return
  if (Date.now() - entry.started > WATCH_DURATION) { listenerState(client).delete(getChatId(message)); return }
  const senderId = getSenderId(message)
  const viaBotId = getViaBotId(message)
  if (entry.senderId && senderId !== entry.senderId && viaBotId !== entry.viaBotId && getMsgId(message) !== entry.messageId) return
  if (message?.isOutgoing && getMsgId(message) !== entry.messageId) return
  const data = analyzeInspectorMessage(message)
  const marker = `${action}:${data.messageId}:${data.editDate || ''}`
  if (entry.lastMarker === marker) return
  entry.lastMarker = marker
  entry.events.push({ action, time: new Date().toISOString(), ...data, rawSnapshot: undefined })
  if (entry.events.length > WATCH_LIMIT) entry.events.shift()
}

function attachWatch(client) {
  if (handlersByClient.has(client)) return
  const dp = Dispatcher.for(client)
  dp.onNewMessage(async msg => { try { captureWatchedMessage(client, msg, 'new') } catch (e) { console.warn('[INSPECT WATCH NEW]', short(e?.message || e)) } })
  if (typeof dp.onEditMessage === 'function') {
    dp.onEditMessage(async msg => { try { captureWatchedMessage(client, msg, 'edit') } catch (e) { console.warn('[INSPECT WATCH EDIT]', short(e?.message || e)) } })
  }
  handlersByClient.add(client)
}

export default function register({ registry }) {
  if (registry.get('inspect')) return
  registry.register('inspect', async ctx => {
    const { client, msg, self } = ctx
    // A userbot module runs on each account's outgoing commands. Only MAIN OWNER session is authorized.
    if (val(self?.id) !== val(process.env.OWNER_ID)) {
      return client.sendText(msg.chat.id, '🔒 Inspector khusus sesi akun OWNER_ID.', { replyTo: msg.id })
    }
    const args = val(ctx.rawArgs).trim().split(/\s+/).filter(Boolean)
    const command = (args[0] || '').toLowerCase()
    const wantJson = args.some(x => x.toLowerCase() === 'json')
    const link = args.find(x => /^https?:\/\//.test(x)) || ''
    const chatId = getChatId(msg)
    try {
      if (command === 'stop') {
        const state = watches(client, chatId)
        if (!state) return client.sendText(msg.chat.id, 'Belum ada pemantauan Inspector aktif di chat ini.', { replyTo: msg.id })
        listenerState(client).delete(chatId)
        const summary = state.events.map((row, index) => {
          const before = state.events[index - 1]
          const additions = before ? row.emojiIds.filter(x => !before.emojiIds.includes(x)) : []
          const removals = before ? before.emojiIds.filter(x => !row.emojiIds.includes(x)) : []
          const change = before ? ` | Δemoji +${additions.length}/-${removals.length} | Δtombol ${row.buttons.length - before.buttons.length}` : ''
          return `${index + 1}. [${row.action.toUpperCase()}] msg=${row.messageId} format=${row.format} emoji=${row.emojiIds.join(',') || '-'} tombol=${row.buttons.length} nodes=${Object.keys(row.nodeTypes).length}${change}`
        })
        await sendPrivate(client, `🔎 MEYMELL INSPECTOR • WATCH\nChat: ${chatId}\nTarget sender: ${state.senderId || '-'}\nTarget via bot: ${state.viaBotId || '-'}\nEvent: ${state.events.length}\n\n${summary.join('\n') || '(Belum menerima event baru/edit.)'}`)
        return client.sendText(msg.chat.id, `✅ Pemantauan berhenti. ${state.events.length} event; laporan dikirim ke Saved Messages.`, { replyTo: msg.id })
      }
      const target = await getTarget(client, msg, link)
      if (!target) return client.sendText(msg.chat.id, 'Reply pesan Rich yang mau diperiksa lalu ketik .inspect, atau .inspect <link pesan>. Untuk merekam menu: reply pesan lalu .inspect watch.', { replyTo: msg.id })
      if (command === 'watch') {
        if (link) throw new Error('Mode watch harus dengan reply pesan di chat ini, bukan link.')
        attachWatch(client)
        const original = analyzeInspectorMessage(target)
        const watch = { senderId: original.senderId, viaBotId: original.viaBotId, messageId: original.messageId,
          started: Date.now(), events: [{ action: 'initial', time: new Date().toISOString(), ...original, rawSnapshot: undefined }], lastMarker: '' }
        listenerState(client).set(chatId, watch)
        return client.sendText(msg.chat.id, '🔎 Inspector aktif 10 menit untuk pengirim pesan ini di chat tersebut. Silakan buka menu dan tekan tombol secara manual, lalu ketik .inspect stop. Laporan dikirim ke Saved Messages.', { replyTo: msg.id })
      }
      const data = analyzeInspectorMessage(target)
      const { values: flags, diagnostics } = await getFreeFlags(client, data.emojiIds)
      await sendPrivate(client, toReport(data, flags, diagnostics))
      if (wantJson) await sendJson(client, data, flags, diagnostics)
      console.log(`[MEYMELL INSPECT] chat=${data.chatId} message=${data.messageId} rich=${data.richPresent} nodes=${Object.keys(data.nodeTypes).length} emojis=${data.emojiIds.length}`)
      return client.sendText(msg.chat.id, `✅ Pesan #${data.messageId} diperiksa. Hasil${wantJson ? ' + JSON' : ''} dikirim ke Saved Messages.`, { replyTo: msg.id })
    } catch (error) {
      console.warn('[MEYMELL INSPECT ERROR]', short(error?.stack || error, 300))
      return client.sendText(msg.chat.id, `❌ Inspector gagal: ${short(error?.message || error, 220)}`, { replyTo: msg.id })
    }
  }, { primary: 'inspect', description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji, hidden: true })
}
