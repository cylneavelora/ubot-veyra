import fs from 'node:fs'
import path from 'node:path'
import { config } from '../../config.js'
import * as mongo from '../mongo-backend.js'

const JSON_DB_FILE = path.resolve(
  process.cwd(),
  process.env.JSON_DB_FILE || './data/userbot-db.json'
)

const LEGACY_LOCAL_DB_FILE = path.resolve(
  process.cwd(),
  process.env.LOCAL_DB_FILE || './data/local-db.json'
)

const BACKUP_FILE = `${JSON_DB_FILE}.bak`
const MONGO_DOC_ID = 'main'

function defaultData() {
  return {
    version: 2,
    storage: mongo.isReady() ? 'mongo+json' : 'json',
    updatedAt: new Date().toISOString(),
    ubot: [],
    prefix: {},
    varsX: {},
    expired: {}
  }
}

function ensureDir() {
  fs.mkdirSync(path.dirname(JSON_DB_FILE), { recursive: true })
}

function normalizeData(raw) {
  const base = defaultData()
  const data = raw && typeof raw === 'object' ? raw : {}

  return {
    ...base,
    ...data,
    version: 2,
    storage: mongo.isReady() ? 'mongo+json' : 'json',
    ubot: Array.isArray(data.ubot) ? data.ubot : [],
    prefix: data.prefix && typeof data.prefix === 'object' && !Array.isArray(data.prefix)
      ? data.prefix
      : {},
    varsX: data.varsX && typeof data.varsX === 'object' && !Array.isArray(data.varsX)
      ? data.varsX
      : {},
    expired: data.expired && typeof data.expired === 'object' && !Array.isArray(data.expired)
      ? data.expired
      : {}
  }
}

function migrateLegacyIfNeeded() {
  ensureDir()
  if (fs.existsSync(JSON_DB_FILE)) return false
  if (!fs.existsSync(LEGACY_LOCAL_DB_FILE)) return false

  try {
    const legacy = JSON.parse(fs.readFileSync(LEGACY_LOCAL_DB_FILE, 'utf8'))
    const migrated = normalizeData(legacy)
    delete migrated.pending
    migrated.migratedFrom = path.basename(LEGACY_LOCAL_DB_FILE)
    migrated.migratedAt = new Date().toISOString()
    atomicWriteLocal(migrated)
    console.log(
      `[DB] Migrasi local-db lama -> ${path.relative(process.cwd(), JSON_DB_FILE)} ` +
      `userbots=${migrated.ubot.length}`
    )
    return true
  } catch (error) {
    console.warn(`[DB] Migrasi local-db gagal: ${error?.message || error}`)
    return false
  }
}

function ensureFile() {
  ensureDir()
  migrateLegacyIfNeeded()
  if (!fs.existsSync(JSON_DB_FILE)) {
    atomicWriteLocal(defaultData())
  }
}

function atomicWriteLocal(data) {
  ensureDir()
  const normalized = normalizeData({
    ...(data || {}),
    updatedAt: new Date().toISOString()
  })
  const tmp = `${JSON_DB_FILE}.${process.pid}.tmp`
  if (fs.existsSync(JSON_DB_FILE)) {
    try { fs.copyFileSync(JSON_DB_FILE, BACKUP_FILE) } catch {}
  }
  fs.writeFileSync(tmp, JSON.stringify(normalized, null, 2), {
    encoding: 'utf8',
    mode: 0o600
  })
  fs.renameSync(tmp, JSON_DB_FILE)
  try { fs.chmodSync(JSON_DB_FILE, 0o600) } catch {}
  try {
    if (fs.existsSync(BACKUP_FILE)) fs.chmodSync(BACKUP_FILE, 0o600)
  } catch {}
  return normalized
}

/** Write local + push to Mongo (fire-and-forget safe) */
function atomicWrite(data) {
  const normalized = atomicWriteLocal(data)
  const push = () => {
    if (!mongo.isReady()) return
    mongo.upsert('userbot_db', MONGO_DOC_ID, normalized).catch((e) => {
      console.error('[DB MONGO UPSERT]', e?.message || e)
    })
  }
  if (mongo.isReady()) {
    push()
  } else if (mongo.isEnabled?.()) {
    // Ganti server / cold start: coba connect lalu backup session
    Promise.resolve()
      .then(() => mongo.connect?.(3))
      .then(() => push())
      .catch(() => {})
  }
  return normalized
}

function tryReadFile(file) {
  try {
    if (!fs.existsSync(file)) return null
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    return normalizeData(parsed)
  } catch {
    return null
  }
}

function readData() {
  ensureFile()
  const primary = tryReadFile(JSON_DB_FILE)
  if (primary) return primary
  const backup = tryReadFile(BACKUP_FILE)
  if (backup) {
    console.warn('[DB] JSON utama rusak. Memulihkan dari backup.')
    atomicWriteLocal(backup)
    return backup
  }
  console.warn('[DB] JSON utama + backup tidak dapat dibaca. Membuat database baru.')
  const fresh = defaultData()
  atomicWriteLocal(fresh)
  return fresh
}

function updateData(mutator) {
  const data = readData()
  mutator(data)
  return atomicWrite(data)
}

function clone(value) {
  return value === undefined
    ? undefined
    : JSON.parse(JSON.stringify(value))
}

function findUserbotIndex(data, id) {
  return (data.ubot || []).findIndex((row) => Number(row?.user_id) === Number(id))
}

/**
 * Hydrate dari Mongo ke JSON lokal (pola Celine).
 * Local menang jika updatedAt lebih baru.
 */
async function hydrateFromMongo() {
  if (!mongo.isReady()) return 0
  try {
    const raw = await mongo.getOne('userbot_db', MONGO_DOC_ID)
    let doc = raw
    if (raw && typeof raw === 'object') {
      if (raw.__type === 'object') {
        const { _id, __type, ...rest } = raw
        doc = rest
      } else if (raw.__type === 'array') {
        doc = { ubot: raw.data || [] }
      } else if (raw.ubot || raw.prefix || raw.version) {
        const { _id, __type, ...rest } = raw
        doc = rest
      }
    }
    const local = readData()
    if (!doc || typeof doc !== 'object') {
      // Mongo kosong → seed dari lokal (JANGAN kosongkan lokal)
      await mongo.upsert('userbot_db', MONGO_DOC_ID, local)
      console.log(`[DB MONGO] Seed awal ke Atlas userbots=${local.ubot.length}`)
      return local.ubot.length
    }
    const fromMongo = normalizeData(doc)
    const localCount = (local.ubot || []).length
    const mongoCount = (fromMongo.ubot || []).length

    // SAFETY: mongo kosong / jauh lebih sedikit JANGAN menimpa lokal yang berisi data
    if (mongoCount === 0 && localCount > 0) {
      await mongo.upsert('userbot_db', MONGO_DOC_ID, local)
      console.log(`[DB MONGO] Atlas kosong — push lokal userbots=${localCount} (lindungi data lokal)`)
      return localCount
    }

    // Merge ubot by user_id — selalu pertahankan session terpanjang
    const byId = new Map()
    for (const row of fromMongo.ubot || []) {
      const id = Number(row?.user_id)
      if (id) byId.set(id, row)
    }
    for (const row of local.ubot || []) {
      const id = Number(row?.user_id)
      if (!id) continue
      const cur = byId.get(id)
      if (!cur) {
        byId.set(id, row)
      } else {
        const curS = String(cur.node_session || '').length
        const newS = String(row.node_session || '').length
        // Prefer row dengan session string lebih panjang (valid)
        byId.set(id, newS >= curS ? { ...cur, ...row } : { ...row, ...cur })
      }
    }

    const lt = Date.parse(local.updatedAt || 0) || 0
    const mt = Date.parse(fromMongo.updatedAt || 0) || 0
    // Base meta: yang lebih baru, tapi ubot SELALU hasil merge di atas
    const baseMeta = mt > lt ? fromMongo : local
    const merged = normalizeData({
      ...baseMeta,
      ubot: [...byId.values()],
      prefix: { ...(fromMongo.prefix || {}), ...(local.prefix || {}) },
      varsX: deepMergeVars(fromMongo.varsX || {}, local.varsX || {}),
      expired: { ...(fromMongo.expired || {}), ...(local.expired || {}) },
      updatedAt: new Date().toISOString()
    })

    atomicWriteLocal(merged)
    await mongo.upsert('userbot_db', MONGO_DOC_ID, merged)
    console.log(
      `[DB MONGO] Hydrate merge userbots=${merged.ubot.length} ` +
      `(local=${localCount} mongo=${mongoCount})`
    )
    return (merged.ubot || []).length
  } catch (e) {
    console.error('[DB MONGO HYDRATE]', e?.message || e)
    return 0
  }
}

/** Merge varsX per-user tanpa menghapus key lokal */
function deepMergeVars(a = {}, b = {}) {
  const out = { ...a }
  for (const [uid, row] of Object.entries(b || {})) {
    if (!row || typeof row !== 'object') {
      out[uid] = row
      continue
    }
    const base = out[uid] && typeof out[uid] === 'object' ? out[uid] : {}
    const merged = { ...base, ...row }
    for (const [q, bag] of Object.entries(row)) {
      if (bag && typeof bag === 'object' && !Array.isArray(bag) && base[q] && typeof base[q] === 'object') {
        merged[q] = { ...base[q], ...bag }
      }
    }
    out[uid] = merged
  }
  return out
}

export async function connectDatabase() {
  ensureFile()
  // Connect Mongo first (optional)
  if (mongo.isEnabled()) {
    const ok = await mongo.connect()
    if (ok) {
      await hydrateFromMongo()
    }
  } else {
    console.log('[DB] MONGODB_URI kosong — mode JSON lokal saja.')
  }
  const data = readData()
  console.log(
    `[DB] ONLINE mode=${mongo.isReady() ? 'mongo+json' : 'json'} ` +
    `file=${path.relative(process.cwd(), JSON_DB_FILE)} ` +
    `userbots=${data.ubot.length}`
  )
  return true
}

export async function retryDatabaseConnection() {
  if (mongo.isEnabled() && !mongo.isReady()) {
    await mongo.connect()
    if (mongo.isReady()) await hydrateFromMongo()
  }
  return getDatabaseStatus()
}

export function startDatabaseRecovery(onOnline) {
  if (typeof onOnline === 'function') {
    Promise.resolve(onOnline(getDatabaseStatus())).catch((error) => {
      console.error('[DB CALLBACK]', error)
    })
  }
  // Periodic re-sync ke Mongo tiap 5 menit
  if (mongo.isEnabled()) {
    const t = setInterval(async () => {
      try {
        if (!mongo.isReady()) await mongo.connect()
        if (mongo.isReady()) {
          const data = readData()
          await mongo.upsert('userbot_db', MONGO_DOC_ID, data)
        }
      } catch (e) {
        console.warn('[DB MONGO PERIODIC]', e?.message || e)
      }
    }, 5 * 60_000)
    t.unref?.()
    return () => clearInterval(t)
  }
  return () => {}
}

export function getDatabaseStatus() {
  ensureFile()
  const data = readData()
  let sizeBytes = 0
  try { sizeBytes = fs.statSync(JSON_DB_FILE).size } catch {}
  return {
    mode: mongo.isReady() ? 'mongo+json' : 'json',
    online: true,
    mongo: mongo.isReady(),
    mongoEnabled: mongo.isEnabled(),
    localFallback: !mongo.isReady(),
    localFile: JSON_DB_FILE,
    backupFile: BACKUP_FILE,
    lastError: '',
    lastConnectedAt: null,
    retryMs: 0,
    networkStrategy: mongo.isReady() ? 'MONGO ATLAS + JSON' : 'LOCAL JSON',
    userbots: data.ubot.length,
    sizeBytes
  }
}

export async function closeDatabase() {
  try { await mongo.close?.() } catch {}
  return true
}

export async function getUserbots() {
  return clone(readData().ubot || [])
}

export async function saveUserbot(record = {}) {
  const id = Number(record.user_id || record.userId)
  if (!id) throw new Error('USER_ID_INVALID')

  const patch = {
    ...record,
    user_id: id,
    api_id: Number(record.api_id || config.apiId),
    api_hash: String(record.api_hash || config.apiHash || ''),
    node_session: String(record.node_session || ''),
    node_session_format: String(record.node_session_format || 'mtcute'),
    username: String(record.username || ''),
    display_name: String(record.display_name || record.username || id),
    updatedAt: new Date().toISOString()
  }

  updateData((data) => {
    const idx = findUserbotIndex(data, id)
    if (idx >= 0) data.ubot[idx] = { ...data.ubot[idx], ...patch }
    else data.ubot.push(patch)
  })

  return patch
}


export async function saveNodeSession(userId, nodeSession) {
  const id = Number(userId)
  if (!id) throw new Error('USER_ID_INVALID')

  const session = String(nodeSession || '')
  if (!session) throw new Error('NODE_SESSION_EMPTY')

  updateData((data) => {
    const index = findUserbotIndex(data, id)
    const patch = {
      user_id: id,
      node_session: session,
      node_session_format: 'mtcute',
      node_migrated_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    if (index >= 0) data.ubot[index] = { ...data.ubot[index], ...patch }
    else data.ubot.push({
      ...patch,
      api_id: Number(config.apiId),
      api_hash: String(config.apiHash || '')
    })
  })

  return { acknowledged: true, json: true }
}

export async function removeUserbot(userId) {
  const id = Number(userId)
  updateData((data) => {
    data.ubot = (data.ubot || []).filter((row) => Number(row?.user_id) !== id)
  })
  return { acknowledged: true, deletedCount: 1 }
}

export async function getPrefix(userId) {
  const id = Number(userId)
  const raw = readData().prefix?.[String(id)]
  if (Array.isArray(raw) && raw.length) return clone(raw)
  if (typeof raw === 'string' && raw) return [raw]
  return [config.defaultPrefix || '.']
}

export async function setPrefix(userId, prefixes) {
  const id = Number(userId)
  if (!id) throw new Error('USER_ID_INVALID')
  const list = Array.isArray(prefixes) ? prefixes : [prefixes]
  updateData((data) => {
    data.prefix ||= {}
    data.prefix[String(id)] = list.map(String)
  })
  return list
}

export async function getVars(userId, name, query = 'vars') {
  const id = Number(userId)
  return clone(readData().varsX?.[String(id)]?.[query]?.[name] ?? null)
}

export async function setVars(userId, name, value, query = 'vars') {
  const id = Number(userId)
  if (!id) throw new Error('USER_ID_INVALID')
  updateData((data) => {
    data.varsX ||= {}
    const row = data.varsX[String(id)] || { _id: id }
    row[query] ||= {}
    row[query][name] = value
    data.varsX[String(id)] = row
  })
  return { acknowledged: true }
}

export async function removeVars(userId, name, query = 'vars') {
  const id = Number(userId)
  updateData((data) => {
    const row = data.varsX?.[String(id)]
    if (row?.[query]) {
      delete row[query][name]
      if (!Object.keys(row[query]).length) delete row[query]
    }
  })
  return { acknowledged: true }
}

export async function getExpiredDate(userId) {
  const id = Number(userId)
  const raw = readData().expired?.[String(id)]
  return raw ? new Date(raw) : null
}

export async function setExpiredDate(userId, date) {
  const id = Number(userId)
  if (!id) throw new Error('USER_ID_INVALID')
  const value = date ? new Date(date).toISOString() : null
  updateData((data) => {
    data.expired ||= {}
    if (value) data.expired[String(id)] = value
    else delete data.expired[String(id)]
  })
  return value
}

export function backupJsonDatabase() {
  ensureFile()
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const target = path.join(path.dirname(JSON_DB_FILE), `userbot-db-backup-${stamp}.json`)
  fs.copyFileSync(JSON_DB_FILE, target)
  if (mongo.isReady()) {
    const data = readData()
    mongo.upsert('userbot_db', MONGO_DOC_ID, data).catch(() => {})
  }
  return target
}

export { hydrateFromMongo }
