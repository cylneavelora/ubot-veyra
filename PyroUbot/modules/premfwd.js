/**
 * MEYMELL V17 — forwardMessages diagnostic, no Premium bypass.
 *
 * Usage:
 *  1. Have the account receive an original Premium emoji message in private
 *     (for example, owner sends it directly to the non-Premium account).
 *  2. Reply to that source message with .premfwd set
 *  3. In another chat where THIS account can post, send .premfwd
 *  4. Reply to the forwarded result with .inspect json to check the actual Rich
 *     node / custom emoji after delivery (and visually inspect the animation).
 *
 * No bot token, user session sharing, background monitoring or automatic group
 * posting. This feature deliberately does not modify .help or existing modules.
 */
import fs from 'node:fs'
import path from 'node:path'
import { randomBytes } from 'node:crypto'

export const meta = {
  title: 'Premium Forward Test V17',
  description: 'Uji native MTProto forwardMessages dari pesan Premium sumber ke chat tujuan.',
  usage: '{prefix}premfwd set (reply sumber) | {prefix}premfwd | {prefix}premfwd status | {prefix}premfwd clear',
  category: 'Owner Tools',
  emoji: 'sparkle',
  aliases: ['premforward', 'premhelp'],
  hidden: true
}

const DATA_DIR = path.resolve(process.cwd(), 'data', 'celine-premfwd-v17')
const pending = new Set()
const cooldown = new Map()
const COOLDOWN_MS = 25000
const cleanString = (v) => String(v ?? '').trim()
const isId = (v) => /^-?\d{1,20}$/.test(cleanString(v))
const toPeerId = (value) => {
  if (!isId(value)) throw new Error('ID chat sumber/tujuan tidak valid.')
  const n = Number(value)
  if (!Number.isSafeInteger(n)) throw new Error('ID chat terlalu besar untuk runtime ini.')
  return n
}
const toMessageId = value => {
  const n = Number(value)
  if (!Number.isSafeInteger(n) || n < 1 || n > 2147483647) throw new Error('ID pesan sumber tidak valid.')
  return n
}
const safeError = err => {
  const raw = cleanString(err?.rpcError?.errorMessage || err?.errorMessage || err?.message || err)
  if (/CHAT_FORWARDS_RESTRICTED|FORWARDS_RESTRICTED|MESSAGE_ID_INVALID|MSG_ID_INVALID|MESSAGE_NOT_MODIFIED|MESSAGE_EMPTY|MESSAGE_CANT_BE_FORWARDED|CHAT_WRITE_FORBIDDEN|CHAT_ADMIN_REQUIRED|CHANNEL_PRIVATE|PEER_ID_INVALID|USER_BANNED_IN_CHANNEL/i.test(raw))
    return `Telegram membatasi akses/forward atau hak kirim: ${raw.slice(0,120)}`
  if (/FLOOD_WAIT|SLOWMODE_WAIT/i.test(raw)) return `Telegram membatasi kecepatan kirim: ${raw.slice(0,120)}`
  return raw.slice(0,180) || 'Kesalahan tidak diketahui.'
}
const statePath = selfId => path.join(DATA_DIR, `${selfId}.json`)
function load(selfId) {
  try {
    const file = statePath(selfId)
    const obj = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (obj?.version !== 1 || !isId(obj.fromChat) || !Number.isInteger(obj.messageId)) return null
    return { fromChat: obj.fromChat, messageId: toMessageId(obj.messageId), savedAt: cleanString(obj.savedAt) }
  } catch { return null }
}
function persist(selfId, state) {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 })
  const target = statePath(selfId)
  const tmp = `${target}.${process.pid}.tmp`
  try {
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, ...state }, null, 2), { mode: 0o600 })
    fs.renameSync(tmp, target)
  } finally {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch {}
  }
}
function clear(selfId) {
  try { fs.unlinkSync(statePath(selfId)) } catch (e) {
    if (e?.code !== 'ENOENT') throw e
  }
}
function reply(ctx, text) {
  return ctx.msg.replyText(text)
}
async function getReplied(client, msg) {
  try {
    const hit = await client.getReplyTo(msg)
    if (hit) return hit
  } catch {}
  const id = Number(msg?.replyToMessageId ?? msg?.raw?.replyTo?.replyToMsgId ?? 0)
  if (!Number.isInteger(id) || id < 1) return null
  if (typeof client.getMessages !== 'function') return null
  try {
    const result = await client.getMessages(msg.chat.id, [id])
    return result?.[0] ?? null
  } catch { return null }
}
function getRepliedId(replied) {
  return replied?.id ?? replied?.raw?.id
}
function getAccountId(ctx) {
  const selfId = ctx?.self?.id
  if (!isId(selfId)) throw new Error('Sesi userbot belum teridentifikasi.')
  return cleanString(selfId)
}
function randomId() {
  let value = randomBytes(8).readBigInt64LE(0)
  if (value === 0n) value = 1n
  return value
}
function explain() {
  return `🧪 MEYMELL PREMIUM FORWARD V17\n\n` +
    `1) Owner Premium kirim pesan emoji asli ke private akun userbot.\n` +
    `2) Dari akun userbot, reply pesan itu: .premfwd set\n` +
    `3) Di grup/channel tempat akun userbot bisa menulis: .premfwd\n` +
    `4) Periksa emoji hasil forward dan reply dengan .inspect json.\n` +
    `Opsional: .premhelp akan forward template yang sama sebagai menu statis.\n\n` +
    `Perintah: .premfwd status | .premfwd clear\n\n` +
    `⚠️ Ini forwarding asli, bukan transfer status Premium. Telegram bisa mengganti custom emoji dengan Unicode pada forward akun non-Premium.`
}
async function handle(ctx) {
  const selfId = getAccountId(ctx)
  const chat = ctx?.msg?.chat?.id
  if (!isId(chat)) return reply(ctx, '❌ ID chat tidak dikenali.')
  const arg = cleanString(ctx.rawArgs).toLowerCase().split(/\s+/)[0]

  if (arg === 'help' || arg === '?') return reply(ctx, explain())
  if (arg === 'set') {
    const replied = await getReplied(ctx.client, ctx.msg)
    if (!replied) return reply(ctx, '⚠️ Reply dulu pesan sumber yang berisi emoji Premium asli, lalu ketik .premfwd set.')
    const messageId = toMessageId(getRepliedId(replied))
    const fromChat = cleanString(chat)
    persist(selfId, { fromChat, messageId, savedAt: new Date().toISOString() })
    console.info(`[PREMFWD V17] source saved self=${selfId} sourceChat=${fromChat} message=${messageId}`)
    return reply(ctx, `✅ Sumber Premium disimpan untuk akun ini.\nChat sumber: ${fromChat}\nPesan: ${messageId}\n\nSekarang ketik .premfwd di chat tujuan. Tidak perlu bot/owner masuk ke grup.`)
  }
  if (arg === 'clear' || arg === 'reset') {
    clear(selfId)
    return reply(ctx, '✅ Sumber forward dihapus untuk akun ini.')
  }
  if (arg === 'status') {
    const saved = load(selfId)
    return reply(ctx, saved
      ? `🧪 FORWARD V17 AKTIF\nSumber chat: ${saved.fromChat}\nPesan: ${saved.messageId}\nTersimpan: ${saved.savedAt || '-'}\nGunakan .premfwd di chat tujuan.`
      : 'Belum ada sumber. Reply pesan Premium asli, lalu ketik .premfwd set.')
  }
  if (arg && arg !== 'send') return reply(ctx, explain())

  const saved = load(selfId)
  if (!saved) return reply(ctx, explain())
  const toChat = cleanString(chat)
  const limitKey = `${selfId}:${toChat}`
  const now = Date.now()
  if (pending.has(limitKey)) return reply(ctx, '⏳ Forward sebelumnya masih diproses.')
  const last = cooldown.get(limitKey) || 0
  if (now - last < COOLDOWN_MS) return reply(ctx, `⏳ Tunggu ${Math.ceil((COOLDOWN_MS - (now - last)) / 1000)} detik sebelum tes lagi.`)
  pending.add(limitKey)
  cooldown.set(limitKey, now)
  try {
    const fromPeer = await ctx.client.resolvePeer(toPeerId(saved.fromChat))
    const toPeer = await ctx.client.resolvePeer(toPeerId(toChat))
    const updates = await ctx.client.call({
      _: 'messages.forwardMessages',
      fromPeer,
      id: [saved.messageId],
      randomId: [randomId()],
      toPeer,
      dropAuthor: false
    })
    ctx.client.handleClientUpdate?.(updates, true)
    console.info(`[PREMFWD V17] FORWARD OK self=${selfId} source=${saved.fromChat}:${saved.messageId} destination=${toChat} mode=messages.forwardMessages`)
    // Do not post success/failure emoji claims; Telegram decides visual rendering.
    return updates
  } catch (error) {
    cooldown.delete(limitKey)
    console.warn(`[PREMFWD V17] FORWARD ERROR self=${selfId} destination=${toChat} reason=${safeError(error)}`)
    return reply(ctx, `❌ Forward ditolak. ${safeError(error)}\n\nIni tidak berarti token bot rusak. Pastikan pesan sumber bisa diteruskan dan akun userbot boleh mengirim di chat ini.`)
  } finally {
    pending.delete(limitKey)
  }
}

export default function register({ registry }) {
  if (registry.get('premfwd') || registry.get('premforward') || registry.get('premhelp')) return
  registry.register(['premfwd', 'premforward', 'premhelp'], async ctx => {
    try { return await handle(ctx) }
    catch (error) {
      console.warn('[PREMFWD V17 ERROR]', safeError(error))
      return reply(ctx, `❌ ${safeError(error)}`)
    }
  }, {
    primary: 'premfwd', aliases: ['premforward', 'premhelp'],
    description: meta.description, usage: meta.usage, category: meta.category,
    emoji: meta.emoji, hidden: meta.hidden
  })
}
