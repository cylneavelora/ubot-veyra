import fs from 'node:fs'
import path from 'node:path'
import * as mongo from './mongo-backend.js'

export const ROLE_INFO = Object.freeze({
  // Urutan grant: premium < seller < admin < owner < developer
  premium: { title: 'PREMIUM', rank: 10 },
  seller: { title: 'RESELLER', rank: 20 },
  admin: { title: 'ADMIN', rank: 30 },
  owner: { title: 'OWNER', rank: 40 },
  developer: { title: 'DEVELOPER', rank: 50 }
})

/** Siapa boleh memberikan role apa (bukan rank mentah saja) */
export const ROLE_CAN_GRANT = Object.freeze({
  premium: [],
  seller: ['premium'],
  admin: ['premium', 'seller'],
  owner: ['premium', 'seller', 'admin'],
  developer: ['premium', 'seller', 'admin', 'owner']
})

export const TRIAL_DAYS = 3
export const TRIAL_MS = TRIAL_DAYS * 86_400_000
export const TRIAL_TITLE = 'Akses Trial'
export const TRIAL_WARN_MS = 24 * 3_600_000

/**
 * Hitung status akses sebuah row — SATU sumber kebenaran (get/list/prune/hydrate).
 * Trial TIDAK PERNAH permanen & tidak pernah "aktif karena expiresAt kosong":
 * masa berlaku trial = mulai claim + 3 hari, dan diambil yang paling awal.
 */
export function resolveAccessState(row = {}, now = Date.now()) {
  const src = String(row?.source || '').toLowerCase()
  const isTrial = Boolean(row?.isTrial) || src === 'trial'
  const rawExp = Number(row?.expiresAt || 0)
  if (isTrial) {
    const started = Number(row?.trialStartedAt || 0) || Number(row?.addedAt || 0) || Date.parse(row?.updatedAt || '') || 0
    const candidates = []
    const stored = Number(row?.trialExpiresAt || 0)
    if (stored > 0) candidates.push(stored)
    if (rawExp > 0) candidates.push(rawExp)
    if (started > 0) candidates.push(started + TRIAL_MS)
    // tanpa data waktu sama sekali → anggap sudah habis (aman: tidak memberi akses gratis selamanya)
    const expiresAt = candidates.length ? Math.min(...candidates) : 1
    return { isTrial: true, permanent: false, expiresAt, active: expiresAt > now, remainingMs: Math.max(0, expiresAt - now) }
  }
  const permanent = Boolean(row?.permanent) || rawExp === 0 || src === 'permanent'
  const active = permanent || rawExp > now
  return { isTrial: false, permanent, expiresAt: permanent ? null : rawExp, active, remainingMs: permanent ? Infinity : Math.max(0, rawExp - now) }
}

export function normalizeRole(role = '') {
  const value = String(role || '').trim().toLowerCase()
  if (value === 'prem' || value === 'premium') return 'premium'
  if (value === 'seles' || value === 'seller' || value === 'reseller') return 'seller'
  if (value === 'admin') return 'admin'
  if (value === 'owner') return 'owner'
  if (value === 'dev' || value === 'developer') return 'developer'
  return ''
}

export function roleTitle(role = '') {
  return ROLE_INFO[normalizeRole(role)]?.title || 'NONE'
}

export function roleRank(role = '') {
  return ROLE_INFO[normalizeRole(role)]?.rank || 0
}

export function parseDuration(input = '30d') {
  const raw = String(input || '30d').trim().toLowerCase()
  const m = raw.match(/^(\d+(?:\.\d+)?)(s|m|h|d|w|mo|y)$/i)
  if (!m) return null

  const value = Number(m[1])
  if (!Number.isFinite(value) || value <= 0) return null

  const unit = m[2].toLowerCase()
  const unitMs = {
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
    w: 7 * 86_400_000,
    mo: 30 * 86_400_000,
    y: 365 * 86_400_000
  }[unit]

  const ms = Math.round(value * unitMs)
  if (!Number.isFinite(ms) || ms < 1000) return null

  return { raw, value, unit, ms }
}

export function formatDuration(ms = 0) {
  let left = Math.max(0, Number(ms) || 0)
  const days = Math.floor(left / 86_400_000)
  left %= 86_400_000
  const hours = Math.floor(left / 3_600_000)
  left %= 3_600_000
  const minutes = Math.floor(left / 60_000)
  const seconds = Math.floor((left % 60_000) / 1000)

  const parts = []
  if (days) parts.push(`${days} hari`)
  if (hours) parts.push(`${hours} jam`)
  if (minutes) parts.push(`${minutes} menit`)
  if (seconds || !parts.length) parts.push(`${seconds} detik`)
  return parts.slice(0, 2).join(' ')
}

function normalizeUser(user = {}) {
  const id = Number(user.id || user.user_id || user.userId || 0)
  const username = String(user.username || '').replace(/^@/, '').trim()
  const first = String(user.first_name || user.firstName || '').trim()
  const last = String(user.last_name || user.lastName || '').trim()
  const displayName = String(
    user.displayName ||
    [first, last].filter(Boolean).join(' ') ||
    username ||
    (id || '')
  ).trim()

  return { id, username, displayName }
}

export class AccessManager {
  constructor({ file, ownerId }) {
    this.file = path.resolve(file)
    this.backupFile = `${this.file}.bak`
    this.ownerId = Number(ownerId || 0)
    /** Cache memori — cegah hilang role saat file corrupt / disk panel reset */
    this._cache = null
    this._ensure()
    // Load awal ke cache
    try {
      this._cache = this._readFromDisk()
    } catch {
      this._cache = this._default()
    }
  }

  _default() {
    return {
      version: 2,
      updatedAt: new Date().toISOString(),
      users: {},
      knownUsers: {}
    }
  }

  _userCount(data) {
    return Object.keys(data?.users || {}).length
  }

  _ensure() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true })
    if (!fs.existsSync(this.file)) {
      // Jangan buat file kosong jika ada backup
      if (fs.existsSync(this.backupFile)) {
        try {
          fs.copyFileSync(this.backupFile, this.file)
          return
        } catch {}
      }
      fs.writeFileSync(this.file, JSON.stringify(this._default(), null, 2))
    }
  }

  _parseAccessRaw(raw) {
    if (!raw || typeof raw !== 'object') return null
    return {
      ...this._default(),
      ...raw,
      users: raw.users && typeof raw.users === 'object' && !Array.isArray(raw.users)
        ? raw.users
        : {},
      knownUsers: raw.knownUsers && typeof raw.knownUsers === 'object' && !Array.isArray(raw.knownUsers)
        ? raw.knownUsers
        : {}
    }
  }

  _readFromDisk() {
    this._ensure()
    const tryFile = (file) => {
      try {
        if (!fs.existsSync(file)) return null
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
        return this._parseAccessRaw(raw)
      } catch {
        return null
      }
    }
    const primary = tryFile(this.file)
    if (primary && this._userCount(primary) > 0) return primary
    const bak = tryFile(this.backupFile)
    if (bak && this._userCount(bak) > 0) {
      // Pulihkan dari backup tanpa mengosongkan
      try {
        fs.writeFileSync(this.file, JSON.stringify(bak, null, 2))
      } catch {}
      return bak
    }
    // Primary ada tapi kosong — tetap pakai (hydrate Mongo bisa isi)
    if (primary) return primary
    // JANGAN overwrite file dengan empty saat parse gagal (bisa wipe role)
    console.warn('[access] read gagal — pakai cache/default TANPA menimpa file')
    return this._cache ? { ...this._cache, users: { ...(this._cache.users || {}) }, knownUsers: { ...(this._cache.knownUsers || {}) } } : this._default()
  }

  _read() {
    // Selalu prioritaskan cache memori jika sudah terisi (lebih aman dari race disk)
    if (this._cache && this._userCount(this._cache) > 0) {
      // Gabungkan disk jika disk lebih baru/lebih banyak user
      try {
        const disk = this._readFromDisk()
        if (this._userCount(disk) > this._userCount(this._cache)) {
          this._cache = disk
        }
      } catch {}
      return {
        ...this._default(),
        ...this._cache,
        users: { ...(this._cache.users || {}) },
        knownUsers: { ...(this._cache.knownUsers || {}) }
      }
    }
    const disk = this._readFromDisk()
    this._cache = disk
    return {
      ...this._default(),
      ...disk,
      users: { ...(disk.users || {}) },
      knownUsers: { ...(disk.knownUsers || {}) }
    }
  }

  _write(data) {
    const incoming = {
      ...this._default(),
      ...(data || {}),
      updatedAt: new Date().toISOString(),
      users: data?.users && typeof data.users === 'object' ? data.users : {},
      knownUsers: data?.knownUsers && typeof data.knownUsers === 'object' ? data.knownUsers : {}
    }

    // PROTEKSI: jangan biarkan write kosong menimpa cache yang berisi role
    const incomingCount = this._userCount(incoming)
    const cacheCount = this._userCount(this._cache)
    if (incomingCount === 0 && cacheCount > 0) {
      console.warn(
        `[access] BLOCK empty write (cache users=${cacheCount}) — role tidak dihapus`
      )
      return this._cache
    }

    // Merge safety: jika incoming kehilangan user yang ada di cache, gabungkan kembali
    if (cacheCount > 0 && incomingCount < cacheCount) {
      const mergedUsers = { ...(this._cache.users || {}), ...(incoming.users || {}) }
      // incoming menang untuk id yang ada di incoming (update/hapus eksplisit via removeRole)
      for (const id of Object.keys(incoming.users || {})) {
        mergedUsers[id] = incoming.users[id]
      }
      // User yang hanya di cache dan TIDAK dihapus eksplisit: pertahankan
      // (removeRole sudah delete key di incoming.users — key hilang dari incoming)
      // Deteksi hapus eksplisit: jika incomingCount lebih kecil tapi ini removeRole,
      // incoming.users tidak punya key itu. Kita izinkan hapus hanya jika selisih 1
      // atau dipanggil dari removeRole (deteksi: 1 key hilang).
      const cacheIds = new Set(Object.keys(this._cache.users || {}))
      const incomingIds = new Set(Object.keys(incoming.users || {}))
      const removed = [...cacheIds].filter((id) => !incomingIds.has(id))
      if (removed.length <= 3) {
        // Izinkan hapus terbatas (removeRole / prune)
        incoming.users = { ...incoming.users }
      } else {
        // Hilang massal — kemungkinan bug/corrupt, pertahankan cache users
        console.warn(
          `[access] BLOCK mass role drop removed=${removed.length} — merge keep cache`
        )
        incoming.users = mergedUsers
      }
    }

    this._cache = {
      ...incoming,
      users: { ...(incoming.users || {}) },
      knownUsers: { ...(incoming.knownUsers || {}) }
    }

    try {
      // Backup file lama sebelum tulis
      if (fs.existsSync(this.file)) {
        try { fs.copyFileSync(this.file, this.backupFile) } catch {}
      }
      const tmp = `${this.file}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(this._cache, null, 2))
      fs.renameSync(tmp, this.file)
    } catch (e) {
      console.warn('[access] write disk gagal (cache tetap aman):', e?.message || e)
    }

    // Dual-write ke Mongo — JANGAN push jika users kosong
    this._syncMongo(this._cache)
    return this._cache
  }

  /** Pastikan role tersimpan di Mongo (connect dulu jika perlu). */
  _syncMongo(next) {
    try {
      if (!mongo?.isEnabled?.()) return
      // JANGAN pernah push dokumen kosong ke Mongo (bisa wipe backup)
      if (this._userCount(next) === 0) {
        console.warn('[access] skip mongo push: users kosong')
        return
      }
      const push = () => {
        try {
          if (!mongo.isReady()) return
          mongo.upsert('access_roles', 'main', next).catch((e) => {
            console.warn('[access] mongo upsert:', e?.message || e)
          })
          // Backup per-user (pola Celine) biar 1 dokumen rusak tidak hilangkan semua
          for (const [uid, row] of Object.entries(next.users || {})) {
            if (!row || typeof row !== 'object') continue
            mongo.upsert('access_roles', `user:${uid}`, {
              userId: String(uid),
              ...row,
              updatedAt: new Date().toISOString()
            }).catch(() => {})
          }
        } catch (e) {
          console.warn('[access] mongo sync:', e?.message || e)
        }
      }
      if (mongo.isReady()) {
        push()
        return
      }
      Promise.resolve()
        .then(() => mongo.connect?.(3))
        .then(() => push())
        .catch(() => {})
    } catch (_) {}
  }

  observeUser(user = {}) {
    const info = normalizeUser(user)
    if (!info.id) return null

    const data = this._read()
    const old = data.knownUsers[String(info.id)] || {}
    data.knownUsers[String(info.id)] = {
      ...old,
      ...info,
      updatedAt: new Date().toISOString()
    }

    const access = data.users[String(info.id)]
    if (access) {
      if (info.username) access.username = info.username
      if (info.displayName) access.displayName = info.displayName
    }

    this._write(data)
    return data.knownUsers[String(info.id)]
  }

  resolveKnownUsername(username = '') {
    const needle = String(username || '').replace(/^@/, '').trim().toLowerCase()
    if (!needle) return null

    const data = this._read()
    for (const row of Object.values(data.knownUsers || {})) {
      if (String(row?.username || '').toLowerCase() === needle) return row
    }
    for (const row of Object.values(data.users || {})) {
      if (String(row?.username || '').toLowerCase() === needle) return row
    }
    return null
  }

  get(userId) {
    const id = Number(userId || 0)
    if (!id) return null

    if (id === this.ownerId) {
      const known = this._read().knownUsers?.[String(id)] || {}
      return {
        userId: id,
        role: 'developer',
        title: 'DEVELOPER',
        permanent: true,
        active: true,
        expiresAt: null,
        username: known.username || '',
        displayName: known.displayName || 'Developer',
        isPrimaryOwner: true
      }
    }

    const row = this._read().users?.[String(id)]
    if (!row) return null

    const st = resolveAccessState(row)
    return {
      ...row,
      userId: id,
      role: normalizeRole(row.role),
      // Trial tampil sebagai "Akses Trial" (aktif maupun habis), bukan PREMIUM
      title: st.isTrial ? TRIAL_TITLE : (row.title || roleTitle(row.role)),
      isTrial: st.isTrial,
      source: st.isTrial ? 'trial' : (row.source || 'manual'),
      permanent: st.permanent,
      active: st.active,
      expiresAt: st.permanent ? null : (st.expiresAt || null),
      remainingMs: st.remainingMs
    }
  }

  hasAccess(userId) {
    return Boolean(this.get(userId)?.active)
  }

  /**
   * Panel / control-bot "owner" = HANYA OWNER_ID di .env (role Developer).
   * Role "owner" yang dibeli TIDAK dapat akses panel.
   */
  isOwner(userId) {
    return Number(userId || 0) === Number(this.ownerId || 0)
  }

  /** Role dibeli: owner/admin dll — tanpa akses panel */
  hasPurchasedRole(userId, minRole = 'premium') {
    const row = this.get(userId)
    if (!row?.active) return false
    if (Number(userId) === Number(this.ownerId)) return true
    return roleRank(row.role) >= roleRank(minRole)
  }

  roleManagementDecision(actorId, requestedRole, targetUserId = 0) {
    const actor = Number(actorId || 0)
    const targetId = Number(targetUserId || 0)
    const normalizedRequested = normalizeRole(requestedRole)

    if (!actor) return { ok: false, reason: 'ACTOR_ID_INVALID' }
    if (!normalizedRequested) return { ok: false, reason: 'ROLE_INVALID' }

    // OWNER_ID adalah superadmin/bootstrap satu-satunya yang boleh membuat
    // role tertinggi. Role biasa wajib mengikuti hierarki ketat.
    if (targetId && targetId === this.ownerId) {
      return { ok: false, reason: 'PRIMARY_OWNER_PROTECTED' }
    }
    if (targetId && targetId === actor) {
      return { ok: false, reason: 'SELF_ROLE_MANAGEMENT_DENIED' }
    }

    if (actor === this.ownerId) {
      return {
        ok: true,
        primaryOwner: true,
        actorRole: 'primary_owner',
        actorRank: Number.MAX_SAFE_INTEGER,
        requestedRole: normalizedRequested,
        requestedRank: roleRank(normalizedRequested)
      }
    }

    const actorRow = this.get(actor)
    if (!actorRow?.active) {
      return { ok: false, reason: 'ACTOR_ACCESS_INACTIVE' }
    }

    const actorRole = normalizeRole(actorRow.role)
    const actorRank = roleRank(actorRole)
    const requestedRank = roleRank(normalizedRequested)

    // Grant matrix (bukan sekadar rank):
    // premium: tidak bisa grant
    // seller: premium saja
    // admin: premium, seller
            // owner: premium, seller, admin
    // developer (OWNER_ID): semua kecuali developer
    const grantList = ROLE_CAN_GRANT[actorRole] || []
    const canGrant = actor === this.ownerId
      ? (normalizedRequested !== 'developer')
      : grantList.includes(normalizedRequested)

    if (!canGrant) {
      return {
        ok: false,
        reason: 'ROLE_NOT_BELOW_ACTOR',
        actorRole,
        actorRank,
        requestedRole: normalizedRequested,
        requestedRank,
        allowed: grantList
      }
    }

    if (targetId) {
      const targetRow = this.get(targetId)
      if (targetRow?.active) {
        const currentRole = normalizeRole(targetRow.role)
        const currentRank = roleRank(currentRole)

        // Cegah bypass downgrade: actor tidak boleh mengubah target yang
        // role-nya sama atau lebih tinggi dari dirinya.
        if (currentRank >= actorRank) {
          return {
            ok: false,
            reason: 'TARGET_NOT_BELOW_ACTOR',
            actorRole,
            actorRank,
            targetRole: currentRole,
            targetRank: currentRank,
            requestedRole: normalizedRequested,
            requestedRank
          }
        }
      }
    }

    return {
      ok: true,
      primaryOwner: false,
      actorRole,
      actorRank,
      requestedRole: normalizedRequested,
      requestedRank
    }
  }

  canManageRole(actorId, requestedRole, targetUserId = 0) {
    return this.roleManagementDecision(actorId, requestedRole, targetUserId).ok
  }

  setRole({ userId, role, durationMs, addedBy = 0, username = '', displayName = '', source = '', isTrial = false }) {
    const id = Number(userId || 0)
    const normalized = normalizeRole(role)
    if (!id) throw new Error('TARGET_ID_INVALID')
    if (!normalized) throw new Error('ROLE_INVALID')

    const actor = Number(addedBy || 0)
    if (actor) {
      const decision = this.roleManagementDecision(actor, normalized, id)
      if (!decision.ok) {
        const error = new Error(decision.reason || 'ROLE_MANAGEMENT_DENIED')
        error.code = decision.reason || 'ROLE_MANAGEMENT_DENIED'
        error.decision = decision
        throw error
      }
    }

    const now = Date.now()
    // permanent: durationMs === 0 atau source permanent/lifetime
    // undefined → default 30 hari; angka kecil typo → min 1 menit (bukan 1 detik)
    const src = String(source || '').toLowerCase()
    const trialFlag = Boolean(isTrial) || src === 'trial'
    const wantPermanent = !trialFlag && (durationMs === 0 ||
      src === 'permanent' ||
      src === 'lifetime')
    let ms
    let expiresAt
    if (wantPermanent) {
      ms = 0
      expiresAt = 0 // 0 = tidak pernah expire
    } else {
      const rawMs = Number(durationMs)
      ms = Number.isFinite(rawMs) && rawMs > 0
        ? Math.max(60_000, rawMs)
        : 30 * 86_400_000
      expiresAt = now + ms
    }
    // Trial: durasi tetap 3 hari sejak claim, tidak bisa diperpanjang / dijadikan permanen lewat jalur ini
    if (trialFlag) {
      ms = TRIAL_MS
      expiresAt = now + TRIAL_MS
    }

    const data = this._read()
    const known = data.knownUsers[String(id)] || {}
    // Jangan turunkan role yang masih aktif lebih lama tanpa sengaja
    const existing = data.users[String(id)]
    if (existing && !trialFlag && !wantPermanent && expiresAt) {
      const oldExp = Number(existing.expiresAt || 0)
      // Jika role sama dan masih lebih lama, perpanjang saja
      if (normalizeRole(existing.role) === normalized && oldExp > expiresAt) {
        expiresAt = oldExp
        ms = Math.max(ms, Number(existing.durationMs || 0))
      }
    }

    const row = {
      userId: id,
      role: normalized,
      title: trialFlag ? TRIAL_TITLE : roleTitle(normalized),
      username: String(username || known.username || '').replace(/^@/, ''),
      displayName: String(displayName || known.displayName || id),
      addedBy: Number(addedBy || 0),
      addedAt: existing?.addedAt || now,
      expiresAt,
      durationMs: ms,
      permanent: Boolean(wantPermanent && !expiresAt),
      source: trialFlag ? 'trial' : (wantPermanent ? 'permanent' : (source || 'manual')),
      isTrial: trialFlag,
      ...(trialFlag ? { trialStartedAt: now, trialExpiresAt: now + TRIAL_MS, warned24h: false } : {}),
      updatedAt: new Date().toISOString()
    }

    data.users[String(id)] = row
    data.knownUsers[String(id)] = {
      ...(known || {}),
      id,
      username: row.username,
      displayName: row.displayName,
      updatedAt: row.updatedAt
    }
    this._write(data)
    return { ...row, active: true }
  }

  removeRole(userId, expectedRole = '', removedBy = 0) {
    const id = Number(userId || 0)
    if (!id) return { ok: false, reason: 'TARGET_ID_INVALID' }
    if (id === this.ownerId) return { ok: false, reason: 'PRIMARY_OWNER_PROTECTED' }

    const data = this._read()
    const current = data.users[String(id)]
    if (!current) return { ok: false, reason: 'ACCESS_NOT_FOUND' }

    const expected = normalizeRole(expectedRole)
    if (expected && normalizeRole(current.role) !== expected) {
      return { ok: false, reason: 'ROLE_MISMATCH', current: { ...current, title: roleTitle(current.role) } }
    }

    const actor = Number(removedBy || 0)
    if (actor) {
      const decision = this.roleManagementDecision(
        actor,
        expected || normalizeRole(current.role),
        id
      )
      if (!decision.ok) {
        return { ok: false, reason: decision.reason || 'ROLE_MANAGEMENT_DENIED', decision, current }
      }
    }

    delete data.users[String(id)]
    this._write(data)
    return { ok: true, removed: current }
  }

  list({ includeExpired = false } = {}) {
    const data = this._read()
    const rows = Object.values(data.users || {}).map((row) => {
      const st = resolveAccessState(row)
      return {
        ...row,
        userId: Number(row?.userId || 0),
        role: normalizeRole(row?.role),
        title: st.isTrial ? TRIAL_TITLE : roleTitle(row?.role),
        isTrial: st.isTrial,
        permanent: st.permanent,
        expiresAt: st.permanent ? null : (st.expiresAt || null),
        remainingMs: st.remainingMs,
        active: st.active
      }
    })

    if (this.ownerId) rows.unshift(this.get(this.ownerId))
    return includeExpired ? rows : rows.filter((x) => x?.active)
  }

  /**
   * Soft-prune: TANPA menghapus data role dari disk/Mongo.
   * Role expired hanya ditandai — tetap bisa di-restore / dilihat di accesslist.
   * Hapus permanen hanya lewat removeRole / perintah del* eksplisit.
   */
  pruneExpired() {
    const data = this._read()
    const expired = []
    const now = Date.now()
    let changed = false

    for (const [id, row] of Object.entries(data.users || {})) {
      const st = resolveAccessState(row, now)
      if (st.active) continue
      // Hanya laporkan SEKALI (saat pertama kali ditandai) — tidak spam notif tiap menit
      if (row.expiredMarked) continue
      expired.push({
        ...row,
        userId: Number(id),
        role: normalizeRole(row?.role),
        title: st.isTrial ? TRIAL_TITLE : roleTitle(row?.role),
        isTrial: st.isTrial,
        active: false
      })
      // Soft mark saja — JANGAN delete data.users[id]
      data.users[id] = {
        ...row,
        expiredMarked: true,
        expiredAt: now,
        updatedAt: new Date().toISOString()
      }
      changed = true
    }

    if (changed) this._write(data)
    return expired
  }

  /** Trial yang sisa waktunya <= 24 jam dan belum diberi peringatan. Ditandai agar hanya 1x. */
  trialWarnings() {
    const data = this._read()
    const now = Date.now()
    const out = []
    let changed = false
    for (const [id, row] of Object.entries(data.users || {})) {
      const st = resolveAccessState(row, now)
      if (!st.isTrial || !st.active || row.warned24h) continue
      if (st.remainingMs > TRIAL_WARN_MS) continue
      data.users[id] = { ...row, warned24h: true, updatedAt: new Date().toISOString() }
      out.push({ userId: Number(id), username: row.username || '', displayName: row.displayName || '', expiresAt: st.expiresAt, remainingMs: st.remainingMs })
      changed = true
    }
    if (changed) this._write(data)
    return out
  }
}


/** Hydrate access-roles dari Mongo (panggil setelah mongo.connect) */
export async function hydrateAccessFromMongo(accessManager) {
  if (!mongo?.isEnabled?.()) return false
  if (!mongo.isReady()) {
    try { await mongo.connect?.(3) } catch {}
  }
  if (!mongo.isReady() || !accessManager) return false
  try {
    const raw = await mongo.getOne('access_roles', 'main')
    let docUsers = {}
    let docKnown = {}
    let docVersion = 1

    if (raw && typeof raw === 'object') {
      const { _id, __type, ...rest } = raw
      const doc = __type === 'object' ? rest : raw
      if (doc.users && typeof doc.users === 'object') docUsers = { ...doc.users }
      if (doc.knownUsers && typeof doc.knownUsers === 'object') docKnown = { ...doc.knownUsers }
      docVersion = Number(doc.version) || 1
    }

    // Pulihkan juga backup per-user (jika main kosong/rusak)
    try {
      const all = await mongo.loadAsObject?.('access_roles')
      if (all && typeof all === 'object') {
        for (const [key, rec] of Object.entries(all)) {
          if (key === 'main') continue
          const uid = key.startsWith('user:') ? key.slice(5) : (rec?.userId ? String(rec.userId) : '')
          if (!uid || !rec || typeof rec !== 'object') continue
          if (!docUsers[uid] && (rec.role || rec.userId)) {
            const { _id, __type, ...clean } = rec
            docUsers[uid] = clean
          }
        }
      }
    } catch {}

    const mongoUsers = Object.keys(docUsers).length
    const local = accessManager._read?.() || { users: {}, knownUsers: {} }
    const localUsers = Object.keys(local.users || {}).length

    // Seed Mongo dari lokal jika Mongo kosong
    if (mongoUsers === 0 && localUsers > 0) {
      await mongo.upsert('access_roles', 'main', local)
      for (const [uid, row] of Object.entries(local.users || {})) {
        await mongo.upsert('access_roles', `user:${uid}`, {
          userId: String(uid),
          ...row,
          updatedAt: new Date().toISOString()
        }).catch(() => {})
      }
      console.log(`[access] hydrate: seed mongo dari lokal users=${localUsers}`)
      return false
    }

    if (mongoUsers === 0 && localUsers === 0) return false

    // Panel baru: restore penuh dari Mongo
    if (localUsers === 0 && mongoUsers > 0) {
      const restored = {
        version: docVersion,
        updatedAt: new Date().toISOString(),
        users: { ...docUsers },
        knownUsers: { ...docKnown }
      }
      accessManager._write?.(restored)
      console.log(`[access] hydrate RESTORE from mongo users=${mongoUsers} (local kosong)`)
      return true
    }

    // Merge: prioritaskan yang masih aktif / expires lebih lama
    const merged = {
      version: Math.max(Number(local.version) || 1, docVersion),
      updatedAt: new Date().toISOString(),
      users: {},
      knownUsers: { ...(docKnown || {}), ...(local.knownUsers || {}) }
    }
    const allIds = new Set([
      ...Object.keys(docUsers),
      ...Object.keys(local.users || {})
    ])
    const now = Date.now()
    for (const id of allIds) {
      const a = (local.users || {})[id]
      const b = docUsers[id]
      if (a && b) {
        const sa = resolveAccessState(a, now)
        const sb = resolveAccessState(b, now)
        // Upgrade dari trial ke role berbayar menang atas record trial lama
        if (sa.isTrial !== sb.isTrial) merged.users[id] = sa.isTrial ? { ...a, ...b } : { ...b, ...a }
        else if (sa.permanent || sb.permanent) {
          merged.users[id] = sa.permanent ? { ...b, ...a, permanent: true, expiresAt: 0 } : { ...a, ...b, permanent: true, expiresAt: 0 }
        } else if (sa.active && !sb.active) merged.users[id] = { ...b, ...a }
        else if (sb.active && !sa.active) merged.users[id] = { ...a, ...b }
        else merged.users[id] = (sa.expiresAt || 0) >= (sb.expiresAt || 0) ? { ...b, ...a } : { ...a, ...b }
      } else {
        merged.users[id] = a || b
      }
    }

    // Jangan tulis jika hasil merge kosong sementara local ada data
    if (Object.keys(merged.users).length === 0 && localUsers > 0) {
      console.warn('[access] hydrate merge kosong — keep local')
      return false
    }

    accessManager._write?.(merged)
    const activeCount = Object.values(merged.users || {}).filter((u) => resolveAccessState(u).active).length
    console.log(
      `[access] hydrate mongo users=${Object.keys(merged.users || {}).length} active=${activeCount}`
    )
    return true
  } catch (e) {
    console.warn('[access] hydrate:', e?.message || e)
    return false
  }
}
