/**
 * MongoDB Atlas backend (ESM) — dual storage dengan JSON lokal.
 *
 * ENV:
 *   MONGODB_URI  — connection string Atlas (WAJIB 1 baris)
 *   MONGODB_DB   — nama database (default: ubot_meymel)
 *
 * Fix v18.2:
 * - Force IPv4 (dns + family:4) cegah ENOTFOUND di Pterodactyl/Node 17+
 * - Retry connect + auto-reconnect saat topology close / network drop
 * - Heartbeat ping periodik agar pool tidak “mati diam”
 * - upsert/getOne auto-retry sekali setelah reconnect
 * - Jangan set ready=true sampai ping sukses
 */
import { MongoClient } from 'mongodb'
import dns from 'node:dns'

try {
  dns.setDefaultResultOrder('ipv4first')
} catch (_) {}

let client = null
let dbi = null
let ready = false
let lastError = null
let connecting = null
let heartbeatTimer = null
let reconnectTimer = null
let closedIntentionally = false
let lastConnectFailAt = 0
const CONNECT_COOLDOWN_MS = Math.max(5000, Number(process.env.MONGO_CONNECT_COOLDOWN_MS || 20000))

function getUri() {
  // Bersihkan URI yang terlanjur putus baris di panel
  return String(process.env.MONGODB_URI || '')
    .replace(/[\r\n\t]+/g, '')
    .trim()
}

function getDbName() {
  return String(process.env.MONGODB_DB || 'ubot_meymel').trim() || 'ubot_meymel'
}

export function isEnabled() {
  return Boolean(getUri())
}

export function isReady() {
  return ready && Boolean(client) && Boolean(dbi)
}

export function getLastError() {
  return lastError
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

function stopHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
}

function startHeartbeat() {
  stopHeartbeat()
  heartbeatTimer = setInterval(async () => {
    if (!client || !dbi || !ready) return
    try {
      await dbi.command({ ping: 1 })
    } catch (e) {
      console.warn('[mongo] heartbeat gagal:', e?.message || e)
      ready = false
      scheduleReconnect('heartbeat-fail')
    }
  }, 45_000)
  heartbeatTimer.unref?.()
}

function scheduleReconnect(reason = 'unknown') {
  if (closedIntentionally) return
  if (!isEnabled()) return
  if (reconnectTimer) return
  console.warn(`[mongo] schedule reconnect reason=${reason}`)
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null
    try {
      await connect(3)
    } catch (e) {
      console.warn('[mongo] reconnect gagal:', e?.message || e)
      scheduleReconnect('retry-after-fail')
    }
  }, 2500)
  reconnectTimer.unref?.()
}

function attachTopologyHandlers(c) {
  try {
    c.on('topologyClosed', () => {
      if (closedIntentionally) return
      console.warn('[mongo] topologyClosed — siap reconnect')
      ready = false
      scheduleReconnect('topologyClosed')
    })
    c.on('close', () => {
      if (closedIntentionally) return
      console.warn('[mongo] client close — siap reconnect')
      ready = false
      scheduleReconnect('client-close')
    })
    c.on('error', (err) => {
      if (closedIntentionally) return
      console.warn('[mongo] client error:', err?.message || err)
      lastError = err
      ready = false
      scheduleReconnect('client-error')
    })
  } catch (_) {}
}

async function tryConnectOnce(URI, DBNAME) {
  if (client) {
    try { await client.close() } catch (_) {}
    client = null
    dbi = null
  }

  const opts = {
    serverSelectionTimeoutMS: Math.max(3000, Number(process.env.MONGO_SELECTION_TIMEOUT_MS || 10000)),
    connectTimeoutMS: Math.max(3000, Number(process.env.MONGO_CONNECT_TIMEOUT_MS || 10000)),
    socketTimeoutMS: 0, // 0 = no timeout (driver default for long-lived)
    family: 4,
    maxPoolSize: 10,
    minPoolSize: 1,
    maxIdleTimeMS: 0, // jangan putus pool karena idle
    heartbeatFrequencyMS: 10000,
    retryWrites: true,
    retryReads: true
  }

  const c = new MongoClient(URI, opts)
  attachTopologyHandlers(c)
  await c.connect()
  const db = c.db(DBNAME)
  await db.command({ ping: 1 })
  client = c
  dbi = db
  return true
}

export async function connect(maxAttempts = 3) {
  const URI = getUri()
  const DBNAME = getDbName()
  if (!URI) {
    console.log('[mongo] MONGODB_URI belum diset — data disimpan ke file JSON lokal.')
    return false
  }
  if (ready && client && dbi) return true
  if (connecting) return connecting

  closedIntentionally = false
  connecting = (async () => {
    let lastErr = null
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await tryConnectOnce(URI, DBNAME)
        ready = true
        lastError = null
        lastConnectFailAt = 0
        startHeartbeat()
        if (attempt > 1) {
          console.log(`[mongo] Terkoneksi ke database "${DBNAME}" (percobaan ke-${attempt})`)
        } else {
          console.log(`[mongo] Terkoneksi ke database "${DBNAME}"`)
        }
        return true
      } catch (e) {
        lastErr = e
        lastError = e
        ready = false
        const msg = e?.message || String(e)
        if (attempt < maxAttempts) {
          console.warn(`[mongo] Gagal konek (attempt ${attempt}/${maxAttempts}): ${msg} — retry...`)
          await sleep(1500 * attempt)
        } else {
          console.error(`[mongo] GAGAL konek setelah ${maxAttempts} percobaan: ${msg}`)
          console.error('   → Cek MONGODB_URI (1 baris), whitelist Atlas 0.0.0.0/0, DNS, network.')
        }
      }
    }
    lastConnectFailAt = Date.now()
    return false
  })()

  try {
    return await connecting
  } finally {
    connecting = null
  }
}

/** Pastikan ready; kalau putus coba reconnect sekali */
export async function ensureReady() {
  if (isReady()) return true
  if (!isEnabled()) return false
  // Cooldown: jika Mongo baru saja gagal konek, JANGAN blok command user
  // menunggu timeout puluhan detik di setiap panggilan (penyebab bot lemot).
  if (lastConnectFailAt && Date.now() - lastConnectFailAt < CONNECT_COOLDOWN_MS) return false
  return connect(2)
}

/** Insert hanya jika dokumen belum ada ($setOnInsert) — first-start tidak tertimpa. */
export async function insertIfMissing(name, id, doc = {}) {
  if (!(await ensureReady())) return false
  try {
    const clean = { ...doc }
    delete clean._id
    const r = await dbi.collection(name).updateOne(
      { _id: String(id) },
      { $setOnInsert: { __type: 'object', ...clean } },
      { upsert: true }
    )
    return Boolean(r?.upsertedCount)
  } catch (e) {
    console.error(`[mongo] insertIfMissing(${name}):`, e?.message || e)
    return false
  }
}

/** Insert banyak dokumen yang belum ada, batch (untuk backfill). Return jumlah baru. */
export async function bulkInsertMissing(name, docs = []) {
  if (!docs.length || !(await ensureReady())) return 0
  let created = 0
  try {
    for (let i = 0; i < docs.length; i += 500) {
      const chunk = docs.slice(i, i + 500)
      const ops = chunk.map(({ id, doc }) => {
        const clean = { ...(doc || {}) }
        delete clean._id
        return {
          updateOne: {
            filter: { _id: String(id) },
            update: { $setOnInsert: { __type: 'object', ...clean } },
            upsert: true
          }
        }
      })
      const r = await dbi.collection(name).bulkWrite(ops, { ordered: false })
      created += Number(r?.upsertedCount || 0)
    }
  } catch (e) {
    console.error(`[mongo] bulkInsertMissing(${name}):`, e?.message || e)
  }
  return created
}

/** Update sebagian field ($set) tanpa menyentuh field lain. */
export async function patch(name, id, fields = {}) {
  if (!(await ensureReady())) return false
  try {
    await dbi.collection(name).updateOne({ _id: String(id) }, { $set: fields })
    return true
  } catch (e) {
    console.error(`[mongo] patch(${name}):`, e?.message || e)
    return false
  }
}

/**
 * Lease antar-proses: cegah dua panel/server menjalankan session yang sama.
 * Return { acquired, holder }.
 */
export async function acquireLease(name, id, owner, ttlMs = 60_000) {
  if (!(await ensureReady())) return { acquired: true, holder: null, offline: true }
  try {
    const now = Date.now()
    const r = await dbi.collection(name).findOneAndUpdate(
      {
        _id: String(id),
        $or: [{ owner }, { expiresAt: { $lt: now } }, { owner: { $exists: false } }]
      },
      { $set: { owner, expiresAt: now + ttlMs, heartbeatAt: now, host: process.env.HOSTNAME || '' } },
      { upsert: false, returnDocument: 'after' }
    )
    const doc = r?.value !== undefined ? r.value : r
    if (doc && doc.owner === owner) return { acquired: true, holder: owner }
    // dokumen belum ada → buat
    try {
      await dbi.collection(name).insertOne({
        _id: String(id), owner, expiresAt: now + ttlMs, heartbeatAt: now, host: process.env.HOSTNAME || ''
      })
      return { acquired: true, holder: owner }
    } catch {
      const cur = await dbi.collection(name).findOne({ _id: String(id) })
      return { acquired: cur?.owner === owner, holder: cur?.owner || null, expiresAt: cur?.expiresAt || 0 }
    }
  } catch (e) {
    console.warn('[mongo] acquireLease:', e?.message || e)
    return { acquired: true, holder: null, offline: true }
  }
}

export async function releaseLease(name, id, owner) {
  if (!isReady()) return false
  try {
    await dbi.collection(name).updateOne({ _id: String(id), owner }, { $set: { expiresAt: 0 } })
    return true
  } catch { return false }
}

export function coll(name) {
  if (!isReady()) return null
  return dbi.collection(name)
}

export async function all(name) {
  if (!(await ensureReady())) return []
  try {
    return await dbi.collection(name).find({}).toArray()
  } catch (e) {
    console.error(`[mongo] all(${name}):`, e?.message || e)
    ready = false
    scheduleReconnect('all-fail')
    return []
  }
}

export async function upsert(name, id, doc) {
  if (!(await ensureReady())) return
  try {
    let payload
    if (doc === null || doc === undefined) {
      payload = { __type: 'null', data: null }
    } else if (Array.isArray(doc)) {
      payload = { __type: 'array', data: doc }
    } else if (typeof doc !== 'object') {
      payload = { __type: 'primitive', data: doc }
    } else {
      const clean = { ...doc }
      delete clean._id
      if (clean.__type === 'array' || clean.__type === 'primitive' || clean.__type === 'null') {
        payload = clean
      } else {
        payload = { __type: 'object', ...clean }
      }
    }
    await dbi.collection(name).updateOne(
      { _id: String(id) },
      { $set: payload },
      { upsert: true }
    )
  } catch (e) {
    console.error(`[mongo] upsert(${name}):`, e?.message || e)
    ready = false
    scheduleReconnect('upsert-fail')
    // satu kali retry cepat
    try {
      if (await connect(2)) {
        await dbi.collection(name).updateOne(
          { _id: String(id) },
          { $set: typeof doc === 'object' && doc && !Array.isArray(doc)
            ? { __type: 'object', ...(() => { const c = { ...doc }; delete c._id; return c })() }
            : { __type: Array.isArray(doc) ? 'array' : 'primitive', data: doc } },
          { upsert: true }
        )
      }
    } catch (e2) {
      console.error(`[mongo] upsert retry gagal:`, e2?.message || e2)
    }
  }
}

export async function del(name, id) {
  if (!(await ensureReady())) return
  try {
    await dbi.collection(name).deleteOne({ _id: String(id) })
  } catch (e) {
    console.error(`[mongo] del(${name}):`, e?.message || e)
    ready = false
    scheduleReconnect('del-fail')
  }
}

export async function getOne(name, id) {
  if (!(await ensureReady())) return null
  try {
    return await dbi.collection(name).findOne({ _id: String(id) })
  } catch (e) {
    console.error(`[mongo] getOne(${name}):`, e?.message || e)
    ready = false
    scheduleReconnect('getOne-fail')
    return null
  }
}

export async function loadAsObject(name) {
  if (!(await ensureReady())) return {}
  try {
    const rows = await dbi.collection(name).find({}).toArray()
    const out = {}
    for (const row of rows) {
      const id = String(row._id)
      if (row.__type === 'array') out[id] = row.data
      else if (row.__type === 'primitive' || row.__type === 'null') out[id] = row.data
      else {
        const { _id, __type, ...rest } = row
        out[id] = rest
      }
    }
    return out
  } catch (e) {
    console.error(`[mongo] loadAsObject(${name}):`, e?.message || e)
    return {}
  }
}

export async function listCollections() {
  if (!(await ensureReady())) return []
  try {
    const cols = await dbi.listCollections().toArray()
    return cols.map((c) => c.name)
  } catch (e) {
    console.error('[mongo] listCollections:', e?.message || e)
    return []
  }
}

export async function close() {
  closedIntentionally = true
  stopHeartbeat()
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  if (client) {
    try { await client.close() } catch (_) {}
  }
  client = null
  dbi = null
  ready = false
}

export default {
  connect,
  ensureReady,
  isEnabled,
  isReady,
  getLastError,
  coll,
  all,
  upsert,
  del,
  getOne,
  insertIfMissing,
  bulkInsertMissing,
  patch,
  acquireLease,
  releaseLease,
  loadAsObject,
  listCollections,
  close,
  get DBNAME() {
    return getDbName()
  }
}
