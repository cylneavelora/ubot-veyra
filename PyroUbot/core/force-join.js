/**
 * Force Join Channel/Group sebelum akses bot.
 * Dual storage: data/force-join.json + MongoDB (collection force_join)
 * Owner: /addch /addgroup /deljoin /listjoin
 */
import fs from 'node:fs'
import path from 'node:path'
import * as mongo from './mongo-backend.js'

const DATA_FILE = path.resolve(process.cwd(), 'data', 'force-join.json')
const MONGO_COLL = 'force_join'
const MONGO_ID = 'main'

function ensure() {
  const dir = path.dirname(DATA_FILE)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ channels: [], groups: [] }, null, 2))
  }
}

function readLocal() {
  try {
    ensure()
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8') || '{}')
    return {
      channels: Array.isArray(raw.channels) ? raw.channels : [],
      groups: Array.isArray(raw.groups) ? raw.groups : []
    }
  } catch {
    return { channels: [], groups: [] }
  }
}

function writeLocal(data) {
  ensure()
  fs.writeFileSync(DATA_FILE, JSON.stringify({
    channels: data.channels || [],
    groups: data.groups || []
  }, null, 2))
}

async function writeMongo(data) {
  if (!mongo.isReady()) return
  try {
    await mongo.upsert(MONGO_COLL, MONGO_ID, {
      channels: data.channels || [],
      groups: data.groups || [],
      updatedAt: Date.now()
    })
  } catch (e) {
    console.warn('[force-join] mongo save:', e?.message || e)
  }
}

export function loadForceJoin() {
  // Sync read — local file is source of truth after boot hydrate
  return readLocal()
}

export async function hydrateForceJoinFromMongo() {
  if (!mongo.isReady()) return loadForceJoin()
  try {
    const doc = await mongo.getOne(MONGO_COLL, MONGO_ID)
    if (!doc) {
      // push local → mongo if local has data
      const local = readLocal()
      if ((local.channels?.length || 0) + (local.groups?.length || 0) > 0) {
        await writeMongo(local)
      }
      return local
    }
    const data = {
      channels: Array.isArray(doc.channels) ? doc.channels : [],
      groups: Array.isArray(doc.groups) ? doc.groups : []
    }
    writeLocal(data)
    console.log(`[force-join] hydrated from mongo ch=${data.channels.length} gr=${data.groups.length}`)
    return data
  } catch (e) {
    console.warn('[force-join] hydrate:', e?.message || e)
    return loadForceJoin()
  }
}

function save(data) {
  writeLocal(data)
  // fire-and-forget mongo
  writeMongo(data).catch(() => {})
}

function normalizeEntry(input, type = 'channel') {
  let s = String(input || '').trim()
  if (!s) return null
  const m = s.match(/(?:https?:\/\/)?t\.me\/(?:\+|joinchat\/)?([A-Za-z0-9_-]+)/i)
  if (m) {
    const token = m[1]
    if (s.includes('joinchat') || s.includes('+')) {
      return { id: s, username: '', title: token, type, invite: s.startsWith('http') ? s : `https://t.me/+${token}` }
    }
    return { id: `@${token}`, username: token, title: token, type, invite: `https://t.me/${token}` }
  }
  if (s.startsWith('@')) {
    const u = s.slice(1)
    return { id: s, username: u, title: u, type, invite: `https://t.me/${u}` }
  }
  if (/^-?\d+$/.test(s)) {
    return { id: s, username: '', title: s, type, invite: '' }
  }
  return { id: `@${s}`, username: s, title: s, type, invite: `https://t.me/${s}` }
}

export function addForceJoin(input, type = 'channel') {
  const entry = normalizeEntry(input, type)
  if (!entry) throw new Error('Link/username/id tidak valid')
  const data = loadForceJoin()
  const key = type === 'group' ? 'groups' : 'channels'
  const exists = data[key].some((x) => String(x.id) === String(entry.id) || (entry.username && x.username === entry.username))
  if (exists) throw new Error('Sudah ada di list')
  data[key].push(entry)
  save(data)
  return entry
}

export function removeForceJoin(token) {
  const data = loadForceJoin()
  const t = String(token || '').trim().replace(/^@/, '')
  let removed = null
  for (const key of ['channels', 'groups']) {
    const idx = data[key].findIndex((x) =>
      String(x.id) === token ||
      String(x.id).replace(/^@/, '') === t ||
      (x.username && x.username === t)
    )
    if (idx >= 0) {
      removed = data[key].splice(idx, 1)[0]
      break
    }
  }
  if (!removed) throw new Error('Tidak ditemukan di list')
  save(data)
  return removed
}

export function listForceJoin() {
  return loadForceJoin()
}

export function allForceJoinEntries() {
  const d = loadForceJoin()
  return [...(d.channels || []), ...(d.groups || [])]
}

export async function checkUserJoined(ui, userId) {
  const entries = allForceJoinEntries()
  if (!entries.length) return { ok: true, missing: [] }
  const missing = []
  for (const e of entries) {
    try {
      const chatId = e.username ? `@${e.username}` : e.id
      const member = await ui.call('getChatMember', {
        chat_id: chatId,
        user_id: Number(userId)
      })
      const st = String(member?.status || '')
      if (!['creator', 'administrator', 'member', 'restricted'].includes(st)) {
        missing.push(e)
      }
    } catch {
      // jika bot bukan admin / chat invalid → anggap belum join
      missing.push(e)
    }
  }
  return { ok: missing.length === 0, missing }
}

export function forceJoinHtml(missing = [], thumb = '') {
  const rows = (missing || []).map((e) => {
    const label = e.username ? `@${e.username}` : (e.title || e.id)
    const link = e.invite || (e.username ? `https://t.me/${e.username}` : '')
    return `<tr><th>${e.type === 'group' ? '👥' : '📢'} ${e.type || 'channel'}</th><td>${link ? `<a href="${link}"><b>${label}</b></a>` : `<b>${label}</b>`}</td></tr>`
  }).join('')
  const media = thumb ? `<figure><img src="${String(thumb).replace(/"/g, '&quot;')}"/><figcaption>Force Join</figcaption></figure>` : ''
  return `
${media}
<h2>⛔ Akses Dibatasi</h2>
<blockquote>Join channel/group wajib dulu sebelum memakai bot.</blockquote>
<table bordered striped>
${rows || '<tr><td>Tidak ada list</td></tr>'}
<tr><th>Status</th><td><b>Belum Bergabung!</b></td></tr>
</table>
<blockquote>Setelah join, tekan <b>Sudah Join</b>.</blockquote>`
}

export function forceJoinKeyboard(ui, missing = []) {
  const rows = []
  for (const e of missing || []) {
    const url = e.invite || (e.username ? `https://t.me/${e.username}` : '')
    if (url) {
      rows.push([ui.button(`Join ${e.username ? '@' + e.username : (e.title || 'Chat')}`, { url, style: 'primary', emoji: 'channel' })])
    }
  }
  rows.push([ui.button('Sudah Join', { callbackData: 'fj:check', style: 'success', emoji: 'check' })])
  return { inline_keyboard: rows }
}
