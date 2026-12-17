import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import zlib from 'node:zlib'
import { promisify } from 'node:util'

const gzip = promisify(zlib.gzip)
const gunzip = promisify(zlib.gunzip)

const DEFAULT_COLLECTION = 'meymell_userbot_backups'
const DEFAULT_CHUNK_CHARS = 450_000
const SNAPSHOT_MAGIC_PLAIN = Buffer.from('MFB0')
const SNAPSHOT_MAGIC_ENCRYPTED = Buffer.from('MFB1')

const state = {
  enabled: true,
  initialized: false,
  online: false,
  db: null,
  dataDir: '',
  credentialPath: '',
  serviceAccount: null,
  encryptionKey: null,
  encryptionFingerprint: '',
  collection: DEFAULT_COLLECTION,
  lastError: '',
  lastBackupAt: '',
  lastBackupHash: '',
  lastRestoreAt: '',
  lastRestoreFiles: 0,
  lastBackupFiles: 0,
  lastBackupBytes: 0,
  watcher: null,
  debounceTimer: null,
  periodicTimer: null,
  backupPromise: null,
  dirty: false,
  suppressWatchUntil: 0,
  stopping: false
}

function boolEnv(name, fallback = true) {
  const raw = String(process.env[name] ?? '').trim().toLowerCase()
  if (!raw) return fallback
  return !['0', 'false', 'off', 'no', 'disable', 'disabled'].includes(raw)
}

function intEnv(name, fallback, min, max) {
  const value = Number(process.env[name] || fallback)
  if (!Number.isFinite(value)) return fallback
  return Math.max(min, Math.min(max, Math.floor(value)))
}

function safeError(error) {
  return String(
    error?.details ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/g, '[PRIVATE_KEY]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500)
}

function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

function normalizeRelative(rel = '') {
  return String(rel || '')
    .replaceAll('\\', '/')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
}

function isSafeJsonRelative(rel = '') {
  const value = normalizeRelative(rel)
  if (!value || !value.toLowerCase().endsWith('.json')) return false
  if (value.includes('\0')) return false
  if (value.split('/').includes('..')) return false
  if (value.endsWith('.bak') || value.includes('.json.bak')) return false
  if (value.endsWith('.tmp') || value.includes('.tmp/')) return false
  return true
}

function excludedDirNames() {
  const configured = String(process.env.FIREBASE_SYNC_EXCLUDE_DIRS || 'papayang-cache')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
  return new Set(configured)
}

function excludedPathPrefixes() {
  // WA MultiFileAuthState dapat menghasilkan puluhan ribu pre-key JSON.
  // Folder ini sengaja tidak dibackup Firebase karena credential/session WA
  // dikelola langsung oleh Baileys dan scanning subtree ini dapat memenuhi CPU.
  const configured = String(
    process.env.FIREBASE_SYNC_EXCLUDE_PATHS || 'wa-sender/sessions'
  )
    .split(',')
    .map(normalizeRelative)
    .filter(Boolean)
  return configured
}

function isExcludedRelative(rel = '') {
  const normalized = normalizeRelative(rel)
  if (!normalized) return false

  const parts = normalized.split('/').filter(Boolean)
  const excluded = excludedDirNames()
  if (parts.some((part) => excluded.has(part))) return true

  return excludedPathPrefixes().some((prefix) =>
    normalized === prefix || normalized.startsWith(`${prefix}/`)
  )
}

function snapshotContentHash(files = {}) {
  const hash = crypto.createHash('sha256')
  for (const name of Object.keys(files).sort()) {
    hash.update(name)
    hash.update('\0')
    hash.update(String(files[name] ?? ''))
    hash.update('\0')
  }
  return hash.digest('hex')
}

async function walkJsonFiles(rootDir) {
  const root = path.resolve(rootDir)
  const maxFileBytes = intEnv(
    'FIREBASE_SYNC_MAX_FILE_BYTES',
    8 * 1024 * 1024,
    64 * 1024,
    50 * 1024 * 1024
  )

  const out = []

  async function walk(current) {
    let entries = []
    try {
      entries = await fsp.readdir(current, { withFileTypes: true })
    } catch {
      return
    }

    entries.sort((a, b) => a.name.localeCompare(b.name))

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const abs = path.join(current, entry.name)

      if (entry.isDirectory()) {
        // Skip SEBELUM masuk/readdir subtree. Ini yang mencegah ribuan
        // getdents64/statx pada data/wa-sender/sessions/**.
        const relDir = normalizeRelative(path.relative(root, abs))
        if (isExcludedRelative(relDir)) continue
        await walk(abs)
        continue
      }

      if (!entry.isFile()) continue

      const rel = normalizeRelative(path.relative(root, abs))
      if (!isSafeJsonRelative(rel)) continue

      let info
      try {
        info = await fsp.stat(abs)
      } catch {
        continue
      }

      if (info.size > maxFileBytes) {
        console.warn(
          `[FIREBASE SYNC] skip-large file=${rel} bytes=${info.size} ` +
          `limit=${maxFileBytes}`
        )
        continue
      }

      out.push({ abs, rel, size: info.size })
    }
  }

  await walk(root)
  return out
}

async function buildSnapshotObject(dataDir) {
  const rows = await walkJsonFiles(dataDir)
  const files = {}

  for (const row of rows) {
    try {
      files[row.rel] = await fsp.readFile(row.abs, 'utf8')
    } catch (error) {
      console.warn(`[FIREBASE SYNC] read-skip file=${row.rel}: ${safeError(error)}`)
    }
  }

  return {
    schema: 1,
    kind: 'celine-userbot-json-snapshot',
    createdAt: new Date().toISOString(),
    files
  }
}

function deriveEncryptionKey(serviceAccount = null) {
  const explicit = String(process.env.FIREBASE_BACKUP_SECRET || '')

  if (explicit) {
    return crypto.createHash('sha256').update(`env:${explicit}`).digest()
  }

  const privateKey = String(serviceAccount?.private_key || '')
  const projectId = String(serviceAccount?.project_id || '')

  if (privateKey && projectId) {
    return crypto
      .createHash('sha256')
      .update(`service:${projectId}:${privateKey}`)
      .digest()
  }

  return null
}

function encryptPayload(buffer, key) {
  if (!key) {
    return Buffer.concat([SNAPSHOT_MAGIC_PLAIN, buffer])
  }

  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()])
  const tag = cipher.getAuthTag()

  return Buffer.concat([
    SNAPSHOT_MAGIC_ENCRYPTED,
    iv,
    tag,
    encrypted
  ])
}

function decryptPayload(buffer, key) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    throw new Error('FIREBASE_BACKUP_PAYLOAD_INVALID')
  }

  const magic = buffer.subarray(0, 4)

  if (magic.equals(SNAPSHOT_MAGIC_PLAIN)) {
    return buffer.subarray(4)
  }

  if (!magic.equals(SNAPSHOT_MAGIC_ENCRYPTED)) {
    throw new Error('FIREBASE_BACKUP_MAGIC_INVALID')
  }

  if (!key) {
    throw new Error('FIREBASE_BACKUP_KEY_REQUIRED')
  }

  if (buffer.length < 4 + 12 + 16) {
    throw new Error('FIREBASE_BACKUP_ENCRYPTED_PAYLOAD_INVALID')
  }

  const iv = buffer.subarray(4, 16)
  const tag = buffer.subarray(16, 32)
  const ciphertext = buffer.subarray(32)
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)

  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final()
  ])
}

async function packDataDir(dataDir, key) {
  const snapshot = await buildSnapshotObject(dataDir)
  const json = Buffer.from(JSON.stringify(snapshot), 'utf8')
  // Level 1 jauh lebih ringan CPU. Backup ini JSON dan berjalan berkala, jadi
  // rasio maksimum level 9 tidak sebanding dengan beban pada satu core panel.
  const gzipLevel = intEnv('FIREBASE_GZIP_LEVEL', 1, 0, 9)
  const compressed = await gzip(json, { level: gzipLevel })
  const payload = encryptPayload(compressed, key)
  // Hindari JSON.stringify kedua atas seluruh snapshot; ini memangkas peak RAM.
  const contentHash = snapshotContentHash(snapshot.files)

  return {
    snapshot,
    payload,
    payloadHash: sha256Buffer(payload),
    contentHash,
    compressedBytes: compressed.length,
    payloadBytes: payload.length,
    fileCount: Object.keys(snapshot.files).length
  }
}

async function unpackPayload(payload, key) {
  const decrypted = decryptPayload(payload, key)
  const json = await gunzip(decrypted)
  const parsed = JSON.parse(json.toString('utf8'))

  if (
    !parsed ||
    parsed.schema !== 1 ||
    parsed.kind !== 'celine-userbot-json-snapshot' ||
    !parsed.files ||
    typeof parsed.files !== 'object'
  ) {
    throw new Error('FIREBASE_BACKUP_SCHEMA_INVALID')
  }

  return parsed
}

async function atomicWriteText(file, text) {
  await fsp.mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.firebase.tmp`
  await fsp.writeFile(tmp, String(text ?? ''), { encoding: 'utf8', mode: 0o600 })
  await fsp.rename(tmp, file)
  try { await fsp.chmod(file, 0o600) } catch {}
}

async function restoreSnapshotToDataDir(snapshot, dataDir, { backupExisting = true } = {}) {
  const root = path.resolve(dataDir)
  let restored = 0

  for (const [relRaw, content] of Object.entries(snapshot?.files || {})) {
    const rel = normalizeRelative(relRaw)
    if (!isSafeJsonRelative(rel)) continue

    const target = path.resolve(root, rel)
    const prefix = `${root}${path.sep}`
    if (target !== root && !target.startsWith(prefix)) continue

    if (backupExisting && fs.existsSync(target)) {
      try {
        await fsp.copyFile(target, `${target}.firebase-restore.bak`)
      } catch {}
    }

    await atomicWriteText(target, content)
    restored += 1
  }

  return restored
}

function resolveCredentialPath() {
  const candidates = [
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    process.env.FIREBASE_SERVICE_ACCOUNT_FILE,
    path.join(process.cwd(), 'firebase-service-account.json'),
    '/home/container/firebase-service-account.json'
  ]
    .map((x) => String(x || '').trim())
    .filter(Boolean)

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return path.resolve(candidate)
      }
    } catch {}
  }

  return ''
}

async function loadServiceAccount(file) {
  if (!file) return null
  const raw = JSON.parse(await fsp.readFile(file, 'utf8'))
  if (raw?.type !== 'service_account' || !raw?.project_id || !raw?.client_email) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_INVALID')
  }
  return raw
}

async function initializeAdmin() {
  const appMod = await import('firebase-admin/app')
  const firestoreMod = await import('firebase-admin/firestore')

  const credentialPath = resolveCredentialPath()
  const serviceAccount = credentialPath
    ? await loadServiceAccount(credentialPath)
    : null

  let app = appMod.getApps()[0]

  if (!app) {
    if (serviceAccount) {
      app = appMod.initializeApp({
        credential: appMod.cert(serviceAccount),
        projectId: serviceAccount.project_id
      })
    } else {
      app = appMod.initializeApp({
        credential: appMod.applicationDefault()
      })
    }
  }

  const db = firestoreMod.getFirestore(app)
  try { db.settings({ ignoreUndefinedProperties: true }) } catch {}

  return {
    db,
    credentialPath,
    serviceAccount
  }
}

function collectionRef() {
  if (!state.db) throw new Error('FIREBASE_NOT_INITIALIZED')
  return state.db.collection(state.collection)
}

function chunkString(input, size = DEFAULT_CHUNK_CHARS) {
  const text = String(input || '')
  const out = []
  for (let i = 0; i < text.length; i += size) {
    out.push(text.slice(i, i + size))
  }
  return out.length ? out : ['']
}

async function writeSnapshotToFirestore(packed, reason = 'change') {
  const coll = collectionRef()
  const snapshotId = `snap_${Date.now()}_${packed.payloadHash.slice(0, 12)}`
  const snapshotRef = coll.doc(snapshotId)
  const chunks = chunkString(
    packed.payload.toString('base64'),
    intEnv('FIREBASE_SYNC_CHUNK_CHARS', DEFAULT_CHUNK_CHARS, 100_000, 700_000)
  )

  const batch = state.db.batch()

  for (let index = 0; index < chunks.length; index++) {
    batch.set(
      snapshotRef.collection('chunks').doc(String(index).padStart(4, '0')),
      {
        index,
        data: chunks[index]
      }
    )
  }

  const manifest = {
    kind: 'snapshot',
    schema: 1,
    createdAt: new Date().toISOString(),
    createdAtMs: Date.now(),
    reason: String(reason || 'change').slice(0, 100),
    fileCount: packed.fileCount,
    payloadBytes: packed.payloadBytes,
    compressedBytes: packed.compressedBytes,
    chunks: chunks.length,
    payloadHash: packed.payloadHash,
    contentHash: packed.contentHash,
    encrypted: Boolean(state.encryptionKey),
    keyFingerprint: state.encryptionFingerprint,
    node: process.version
  }

  batch.set(snapshotRef, manifest)
  await batch.commit()

  // Pointer latest ditulis TERAKHIR. Jadi restore tidak pernah membaca snapshot
  // setengah jadi apabila panel mati di tengah upload chunks.
  await coll.doc('state').set({
    kind: 'state',
    latestSnapshotId: snapshotId,
    ...manifest
  }, { merge: true })

  await cleanupOldSnapshots(snapshotId).catch((error) => {
    console.warn(`[FIREBASE SYNC] cleanup warning: ${safeError(error)}`)
  })

  return { snapshotId, ...manifest }
}

async function cleanupOldSnapshots(latestId = '') {
  const keep = intEnv('FIREBASE_BACKUP_KEEP', 3, 1, 10)
  const snap = await collectionRef().get()

  const rows = snap.docs
    .map((doc) => ({ id: doc.id, ref: doc.ref, ...doc.data() }))
    .filter((row) => row.kind === 'snapshot' && row.id !== latestId)
    .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0))

  const remove = rows.slice(Math.max(0, keep - 1))

  for (const row of remove) {
    const chunks = await row.ref.collection('chunks').get()
    let batch = state.db.batch()
    let ops = 0

    for (const chunk of chunks.docs) {
      batch.delete(chunk.ref)
      ops += 1
      if (ops >= 400) {
        await batch.commit()
        batch = state.db.batch()
        ops = 0
      }
    }

    batch.delete(row.ref)
    ops += 1
    if (ops) await batch.commit()
  }
}

async function readLatestPayload() {
  const coll = collectionRef()
  const stateSnap = await coll.doc('state').get()

  if (!stateSnap.exists) return null

  const latestId = String(stateSnap.data()?.latestSnapshotId || '')
  if (!latestId) return null

  const snapshotRef = coll.doc(latestId)
  const manifestSnap = await snapshotRef.get()
  if (!manifestSnap.exists) return null

  const manifest = manifestSnap.data() || {}
  const count = Number(manifest.chunks || 0)
  if (!count || count > 1000) throw new Error('FIREBASE_BACKUP_CHUNK_COUNT_INVALID')

  const refs = []
  for (let index = 0; index < count; index++) {
    refs.push(snapshotRef.collection('chunks').doc(String(index).padStart(4, '0')))
  }

  const docs = await state.db.getAll(...refs)
  const base64 = docs
    .map((doc, index) => {
      if (!doc.exists) throw new Error(`FIREBASE_BACKUP_CHUNK_MISSING_${index}`)
      return String(doc.data()?.data || '')
    })
    .join('')

  const payload = Buffer.from(base64, 'base64')
  const hash = sha256Buffer(payload)

  if (manifest.payloadHash && hash !== manifest.payloadHash) {
    throw new Error('FIREBASE_BACKUP_HASH_MISMATCH')
  }

  return {
    snapshotId: latestId,
    manifest,
    payload
  }
}

function criticalLocalFileExists() {
  const file = path.join(state.dataDir, 'userbot-db.json')
  try {
    return fs.existsSync(file) && fs.statSync(file).isFile()
  } catch {
    return false
  }
}

async function maybeRestoreOnBoot() {
  const mode = String(process.env.FIREBASE_RESTORE_MODE || 'missing').trim().toLowerCase()

  if (mode === 'never' || mode === 'off' || mode === '0') {
    return { restored: false, reason: 'disabled' }
  }

  if (mode !== 'always' && criticalLocalFileExists()) {
    return { restored: false, reason: 'local-present' }
  }

  const latest = await readLatestPayload()
  if (!latest) return { restored: false, reason: 'cloud-empty' }

  const snapshot = await unpackPayload(latest.payload, state.encryptionKey)

  state.suppressWatchUntil = Date.now() + 5000
  const restored = await restoreSnapshotToDataDir(snapshot, state.dataDir, {
    backupExisting: mode === 'always'
  })

  state.lastRestoreAt = new Date().toISOString()
  state.lastRestoreFiles = restored
  state.lastBackupHash = String(latest.manifest?.contentHash || '')

  console.log(
    `[FIREBASE RESTORE] snapshot=${latest.snapshotId} files=${restored} ` +
    `mode=${mode}`
  )

  return {
    restored: true,
    files: restored,
    snapshotId: latest.snapshotId
  }
}

export async function initFirebaseSync({ dataDir } = {}) {
  state.enabled = boolEnv('FIREBASE_SYNC_ENABLED', true)
  state.dataDir = path.resolve(dataDir || path.join(process.cwd(), 'data'))
  state.collection = String(process.env.FIREBASE_BACKUP_COLLECTION || DEFAULT_COLLECTION).trim() || DEFAULT_COLLECTION

  if (!state.enabled) {
    console.log('[FIREBASE SYNC] disabled by FIREBASE_SYNC_ENABLED')
    return getFirebaseSyncStatus()
  }

  if (state.initialized && state.online && state.db) return getFirebaseSyncStatus()

  try {
    const result = await initializeAdmin()
    state.db = result.db
    state.credentialPath = result.credentialPath
    state.serviceAccount = result.serviceAccount
    state.encryptionKey = deriveEncryptionKey(result.serviceAccount)
    state.encryptionFingerprint = state.encryptionKey
      ? sha256Buffer(state.encryptionKey).slice(0, 16)
      : ''

    // Probe Firestore dengan satu read kecil. Jika service account/permission salah,
    // bot tetap lanjut memakai JSON lokal, tidak crash.
    const remoteState = await collectionRef().doc('state').get()
    const remoteData = remoteState.exists ? (remoteState.data() || {}) : {}
    state.lastBackupHash = String(remoteData.contentHash || state.lastBackupHash || '')
    state.lastBackupAt = String(remoteData.createdAt || state.lastBackupAt || '')

    state.initialized = true
    state.online = true
    state.lastError = ''

    console.log(
      `[FIREBASE SYNC] ONLINE collection=${state.collection} ` +
      `credential=${state.credentialPath ? path.basename(state.credentialPath) : 'ADC'} ` +
      `encrypted=${state.encryptionKey ? 'YES' : 'NO'}`
    )

    const restore = await maybeRestoreOnBoot().catch((error) => {
      state.lastError = safeError(error)
      console.error(`[FIREBASE RESTORE] ${state.lastError}`)
      return { restored: false, reason: 'error' }
    })

    return {
      ...getFirebaseSyncStatus(),
      restore
    }
  } catch (error) {
    state.initialized = true
    state.online = false
    state.lastError = safeError(error)

    console.warn(
      `[FIREBASE SYNC] OFFLINE fallback=LOCAL_JSON error=${state.lastError}`
    )

    return getFirebaseSyncStatus()
  }
}

export async function backupFirebaseNow(reason = 'manual') {
  if (!state.enabled || !state.online || !state.db || state.stopping) {
    return { ok: false, skipped: true, reason: 'firebase-offline' }
  }

  if (state.backupPromise) return state.backupPromise

  state.backupPromise = (async () => {
    state.dirty = false

    try {
      const packed = await packDataDir(state.dataDir, state.encryptionKey)

      // payload AES-GCM memiliki IV random sehingga hash encrypted selalu berbeda.
      // Dedup memakai fingerprint isi file yang stabil.
      const contentHash = packed.contentHash

      if (contentHash === state.lastBackupHash && reason !== 'force') {
        return { ok: true, skipped: true, reason: 'unchanged', hash: contentHash }
      }

      const uploaded = await writeSnapshotToFirestore(packed, reason)

      state.online = true
      state.lastError = ''
      state.lastBackupAt = uploaded.createdAt
      state.lastBackupHash = contentHash
      state.lastBackupFiles = packed.fileCount
      state.lastBackupBytes = packed.payloadBytes

      console.log(
        `[FIREBASE BACKUP] OK reason=${reason} files=${packed.fileCount} ` +
        `payload=${packed.payloadBytes} chunks=${uploaded.chunks}`
      )

      return { ok: true, ...uploaded, contentHash }
    } catch (error) {
      state.lastError = safeError(error)
      // Jangan matikan sync permanen hanya karena network/Firestore sempat gagal.
      // Timer periodic berikutnya akan mencoba lagi otomatis.
      state.online = Boolean(state.db)
      console.error(`[FIREBASE BACKUP] FAIL reason=${reason}: ${state.lastError}`)
      return { ok: false, error: state.lastError }
    } finally {
      state.backupPromise = null

      if (state.dirty && !state.stopping) {
        scheduleFirebaseBackup('dirty-after-backup')
      }
    }
  })()

  return state.backupPromise
}

export function scheduleFirebaseBackup(reason = 'change', delayMs = null) {
  if (!state.enabled || !state.online || state.stopping) return false

  state.dirty = true
  if (state.debounceTimer || state.backupPromise) return true

  const delay = delayMs == null
    ? intEnv('FIREBASE_SYNC_DEBOUNCE_MS', 60_000, 5_000, 15 * 60_000)
    : Math.max(1000, Number(delayMs) || 1000)

  state.debounceTimer = setTimeout(() => {
    state.debounceTimer = null
    backupFirebaseNow(reason).catch((error) => {
      console.error('[FIREBASE BACKUP TIMER]', safeError(error))
    })
  }, delay)

  state.debounceTimer.unref?.()
  return true
}

export function startFirebaseSync() {
  if (!state.enabled || state.watcher || state.stopping) {
    return getFirebaseSyncStatus()
  }

  // Jika Firebase sedang offline saat boot, retry init berkala tanpa mengganggu
  // JSON lokal. Begitu koneksi kembali, watcher normal otomatis dimulai.
  if (!state.online) {
    if (!state.periodicTimer) {
      const retryMs = intEnv('FIREBASE_RECOVERY_MS', 60_000, 15_000, 15 * 60_000)
      state.periodicTimer = setInterval(async () => {
        if (state.stopping || state.online) return
        const status = await initFirebaseSync({ dataDir: state.dataDir })
        if (status.online) {
          clearInterval(state.periodicTimer)
          state.periodicTimer = null
          startFirebaseSync()
        }
      }, retryMs)
      state.periodicTimer.unref?.()
      console.log(`[FIREBASE SYNC] recovery=ON every=${retryMs}ms`)
    }
    return getFirebaseSyncStatus()
  }

  try {
    fs.mkdirSync(state.dataDir, { recursive: true })

    state.watcher = fs.watch(
      state.dataDir,
      { recursive: true },
      (_eventType, filename) => {
        if (Date.now() < state.suppressWatchUntil) return
        const rel = normalizeRelative(String(filename || ''))
        if (!isSafeJsonRelative(rel)) return
        // Session WA berisi ribuan file key kecil yang sangat sering berubah.
        // Jangan biarkan perubahan itu memicu snapshot Firebase terus-menerus.
        if (isExcludedRelative(rel)) return
        scheduleFirebaseBackup(`fs:${rel}`)
      }
    )

    state.watcher.on('error', (error) => {
      console.warn(`[FIREBASE WATCH] ${safeError(error)}`)
    })
  } catch (error) {
    console.warn(`[FIREBASE WATCH] unavailable: ${safeError(error)}`)
  }

  const interval = intEnv(
    'FIREBASE_SYNC_INTERVAL_MS',
    15 * 60_000,
    60_000,
    6 * 60 * 60_000
  )

  state.periodicTimer = setInterval(() => {
    backupFirebaseNow('periodic').catch((error) => {
      console.error('[FIREBASE PERIODIC]', safeError(error))
    })
  }, interval)
  state.periodicTimer.unref?.()

  // Initial snapshot dibuat sesudah aplikasi boot, supaya semua migrasi JSON lokal
  // sudah selesai terlebih dahulu.
  scheduleFirebaseBackup('startup', 8000)

  console.log(
    `[FIREBASE SYNC] watcher=ON debounce=${intEnv('FIREBASE_SYNC_DEBOUNCE_MS', 60_000, 5_000, 15 * 60_000)}ms ` +
    `interval=${interval}ms`
  )

  return getFirebaseSyncStatus()
}

export async function stopFirebaseSync({ flush = true } = {}) {
  state.stopping = true

  if (state.debounceTimer) {
    clearTimeout(state.debounceTimer)
    state.debounceTimer = null
  }

  if (state.periodicTimer) {
    clearInterval(state.periodicTimer)
    state.periodicTimer = null
  }

  if (state.watcher) {
    try { state.watcher.close() } catch {}
    state.watcher = null
  }

  let result = null

  if (flush && state.online) {
    // sementara izinkan backup final walau stopping=true
    state.stopping = false
    result = await backupFirebaseNow('shutdown')
    state.stopping = true
  }

  return result || { ok: true }
}

export function getFirebaseSyncStatus() {
  return {
    enabled: state.enabled,
    initialized: state.initialized,
    online: state.online,
    collection: state.collection,
    credentialPath: state.credentialPath,
    encrypted: Boolean(state.encryptionKey),
    encryptionFingerprint: state.encryptionFingerprint,
    lastError: state.lastError,
    lastBackupAt: state.lastBackupAt,
    lastBackupHash: state.lastBackupHash,
    lastBackupFiles: state.lastBackupFiles,
    lastBackupBytes: state.lastBackupBytes,
    lastRestoreAt: state.lastRestoreAt,
    lastRestoreFiles: state.lastRestoreFiles
  }
}
