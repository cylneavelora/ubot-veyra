import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { Bot } from 'grammy'
import { filters } from '@mtcute/dispatcher'
import { UserbotManager } from '../core/userbot-manager.js'
import { premiumEmoji, premiumButton } from '../core/helpers/rich-ui.js'

export const meta = {
  title: 'CPanel Pterodacly',
  description: 'Create/manage Pterodactyl server + role publik langsung dari userbot.',
  usage: '{prefix}cpanel <namaserver> [@username|ID|reply]',
  category: 'Panel',
  emoji: 'admin',
  aliases: [
    'create',
    'setpanel',
    'listserver',
    'listuser',
    'delserver',
    'delserveroff',
    'cadmin',
    'addrole',
    'delrole',
    'cektitle'
  ]
}

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(MODULE_DIR, '..', '..')
const DATA_FILE = path.join(ROOT_DIR, 'data', 'cpanel-module.json')

const FLOW_TTL_MS = 10 * 60 * 1000
const PAGE_SIZE = 5
const API_TIMEOUT = 25_000

const STATE_KEY = Symbol.for('raraa.cpanel.module.state.v4')
const MANAGER_PATCH_KEY = Symbol.for('raraa.cpanel.manager.patch.v4')
const BOT_PATCH_KEY = Symbol.for('raraa.cpanel.bot.patch.v4')

const state = globalThis[STATE_KEY] || (globalThis[STATE_KEY] = {
  manager: null,
  flows: new Map(),
  attachedClients: new WeakSet(),
  api: null,
  apiCache: new Map()
})

if (!(state.apiCache instanceof Map)) state.apiCache = new Map()

const ROLES = Object.freeze({
  premium: { key: 'premium', title: 'PREMIUM', rank: 10, emoji: 'premium' },
  reseller: { key: 'reseller', title: 'RESELLER', rank: 20, emoji: 'shop' },
  admin: { key: 'admin', title: 'ADMIN', rank: 30, emoji: 'admin' },
  owner: { key: 'owner', title: 'OWNER', rank: 40, emoji: 'star' },
  ceo: { key: 'ceo', title: 'CEO', rank: 50, emoji: 'check' },
  tangan_kanan: { key: 'tangan_kanan', title: 'TANGAN KANAN', rank: 60, emoji: 'shield' },
  developer: { key: 'developer', title: 'DEVELOPER', rank: 70, emoji: 'module' }
})

const ADMIN_CREATOR_ROLES = new Set(['ceo', 'tangan_kanan', 'developer'])

const OWNER_ACCESS = Object.freeze({
  key: 'userbot_owner',
  title: 'USERBOT OWNER',
  rank: 999,
  emoji: 'premium',
  owner: true
})

const EGG_CONFIG = Object.freeze({
  nodejs: { nest: 5, egg: 15, name: 'NodeJS' },
  python: { nest: 6, egg: 16, name: 'Python' }
})

const RAM_CONFIG = Object.freeze({
  '1gb': { memory: 1024, cpu: 40, disk: 1024 },
  '2gb': { memory: 2048, cpu: 60, disk: 2048 },
  '3gb': { memory: 3072, cpu: 80, disk: 3072 },
  '4gb': { memory: 4096, cpu: 100, disk: 4096 },
  '5gb': { memory: 5120, cpu: 120, disk: 5120 },
  '6gb': { memory: 6144, cpu: 140, disk: 6144 },
  '7gb': { memory: 7168, cpu: 160, disk: 7168 },
  '8gb': { memory: 8192, cpu: 180, disk: 8192 },
  '9gb': { memory: 9216, cpu: 200, disk: 9216 },
  '10gb': { memory: 10240, cpu: 230, disk: 15360 },
  unli: { memory: 0, cpu: 0, disk: 0 }
})

const COMMANDS = new Set([
  'cpanel', 'create', 'setpanel', 'listserver', 'listuser',
  'delserver', 'delserveroff', 'cadmin', 'addrole', 'delrole', 'cektitle'
])

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function errText(error) {
  return String(
    error?.response?.data?.errors?.[0]?.detail ||
    error?.response?.data?.message ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
}

function normalizeDomain(input = '') {
  let value = String(input || '').trim()
  if (!value) return ''
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`
  try {
    const url = new URL(value)
    return `${url.protocol}//${url.host}`.replace(/\/$/, '')
  } catch {
    return ''
  }
}

function cleanServerName(input = '') {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 24)
}

function randomPassword(length = 10) {
  const chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < length; i++) {
    out += chars[crypto.randomInt(0, chars.length)]
  }
  return out
}

function makeToken() {
  return crypto.randomBytes(6).toString('base64url')
}

function defaultDb() {
  return {
    version: 4,
    updatedAt: new Date().toISOString(),
    owners: {}
  }
}

function ensureStorage() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(defaultDb(), null, 2))
    try { fs.chmodSync(DATA_FILE, 0o600) } catch {}
  }
}

function readDb() {
  ensureStorage()
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
    return {
      ...defaultDb(),
      ...(raw && typeof raw === 'object' ? raw : {}),
      owners: raw?.owners && typeof raw.owners === 'object' ? raw.owners : {}
    }
  } catch {
    return defaultDb()
  }
}

function writeDb(data) {
  ensureStorage()
  const next = {
    ...defaultDb(),
    ...(data || {}),
    updatedAt: new Date().toISOString()
  }
  const tmp = `${DATA_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2))
  fs.renameSync(tmp, DATA_FILE)
  try { fs.chmodSync(DATA_FILE, 0o600) } catch {}
  return next
}

function ensureOwnerBucket(db, ownerId) {
  const key = String(Number(ownerId || 0))
  if (!db.owners[key] || typeof db.owners[key] !== 'object') {
    db.owners[key] = {
      panels: [],
      roles: {},
      servers: []
    }
  }
  const bucket = db.owners[key]
  if (!Array.isArray(bucket.panels)) bucket.panels = []
  if (!bucket.roles || typeof bucket.roles !== 'object') bucket.roles = {}
  if (!Array.isArray(bucket.servers)) bucket.servers = []
  return bucket
}

function normalizeRole(input = '') {
  const value = String(input || '').trim().toLowerCase().replace(/[\s_-]+/g, '')
  if (['premium', 'prem'].includes(value)) return 'premium'
  if (['reseller', 'resel', 'seller'].includes(value)) return 'reseller'
  if (['admin', 'administrator'].includes(value)) return 'admin'
  if (['owner'].includes(value)) return 'owner'
  if (['ceo'].includes(value)) return 'ceo'
  if (['tangankanan', 'righthand', 'right'].includes(value)) return 'tangan_kanan'
  if (['developer', 'dev'].includes(value)) return 'developer'
  return ''
}

function storedRoleKey(row = {}) {
  const role = String(row?.role || '').trim().toLowerCase()
  const title = String(row?.title || '').trim().toUpperCase()

  // Migrasi otomatis data module versi lama yang masih menggabungkan 2 title.
  if (role === 'premium' && title === 'PREMIUM RESELLER') return 'reseller'
  if (role === 'admin' && title === 'ADMIN OWNER') return 'owner'
  if (role === 'ceo' && title === 'CEO TANGAN KANAN') return 'tangan_kanan'
  return normalizeRole(role || title)
}

function roleInfo(role) {
  return ROLES[normalizeRole(role)] || null
}

function roleRecord(ownerId, userId) {
  const oid = Number(ownerId || 0)
  const uid = Number(userId || 0)
  if (!oid || !uid) return null
  if (uid === oid) return { ...OWNER_ACCESS, userId: uid, active: true }

  const db = readDb()
  const bucket = ensureOwnerBucket(db, oid)
  const row = bucket.roles[String(uid)]
  if (!row) return null
  const info = roleInfo(storedRoleKey(row))
  if (!info) return null
  return { ...row, ...info, active: true }
}

function canGrant(actor, targetRole) {
  const info = roleInfo(targetRole)
  if (!actor || !info) return false
  return Number(actor.rank || 0) > Number(info.rank || 0)
}

function canManageRole(actor, target) {
  if (!actor || !target || target.owner) return false
  if (actor.owner) return true
  return Number(actor.rank || 0) > Number(target.rank || 0)
}

function actorAccess(ownerId, actorId) {
  return roleRecord(ownerId, actorId)
}

function mention(info = {}) {
  const id = Number(info.id || info.userId || 0)
  const label = info.username
    ? `@${String(info.username).replace(/^@/, '')}`
    : (info.displayName || info.firstName || info.first_name || `User ${id}`)
  return id
    ? `<a href="tg://user?id=${id}">${esc(label)}</a>`
    : `<b>${esc(label)}</b>`
}

function cleanupFlows() {
  const now = Date.now()
  for (const [token, flow] of state.flows) {
    if (!flow || Number(flow.expiresAt || 0) <= now) state.flows.delete(token)
  }
}

function saveFlow(flow = {}) {
  cleanupFlows()
  const token = makeToken()
  state.flows.set(token, {
    ...flow,
    token,
    createdAt: Date.now(),
    expiresAt: Date.now() + FLOW_TTL_MS
  })
  return token
}

function getFlow(token) {
  cleanupFlows()
  const row = state.flows.get(String(token || ''))
  if (!row) return null
  if (Number(row.expiresAt || 0) <= Date.now()) {
    state.flows.delete(String(token || ''))
    return null
  }
  return row
}

function updateFlow(token, patch = {}) {
  const row = getFlow(token)
  if (!row) return null
  Object.assign(row, patch)
  state.flows.set(token, row)
  return row
}

function roleButtons(token, actor) {
  const allowed = Object.values(ROLES)
    .sort((a, b) => a.rank - b.rank)
    .filter((info) => canGrant(actor, info.key))

  const rows = []
  for (let i = 0; i < allowed.length; i += 2) {
    const row = []
    for (const info of allowed.slice(i, i + 2)) {
      const style = ['developer', 'tangan_kanan'].includes(info.key)
        ? 'danger'
        : (['admin', 'owner', 'ceo'].includes(info.key) ? 'success' : 'primary')
      row.push(premiumButton(info.title, {
        callbackData: `cp:r:${token}:${info.key}`,
        style,
        emoji: info.emoji
      }))
    }
    rows.push(row)
  }

  rows.push([
    premiumButton('KEMBALI', {
      callbackData: `cp:rb:${token}`,
      style: 'primary',
      emoji: 'back'
    }),
    premiumButton('BATALKAN', {
      callbackData: `cp:rx:${token}`,
      style: 'danger',
      emoji: 'cancel'
    })
  ])
  return { inline_keyboard: rows }
}

function eggButtons(token) {
  return {
    inline_keyboard: [
      [
        premiumButton('SERVER NODEJS', {
          callbackData: `cp:e:${token}:nodejs`,
          style: 'primary',
          emoji: 'rocket'
        }),
        premiumButton('SERVER PYTHON', {
          callbackData: `cp:e:${token}:python`,
          style: 'primary',
          emoji: 'module'
        })
      ],
      [
        premiumButton('KEMBALI', {
          callbackData: `cp:b:${token}:start`,
          style: 'primary',
          emoji: 'back'
        }),
        premiumButton('BATALKAN', {
          callbackData: `cp:x:${token}`,
          style: 'danger',
          emoji: 'cancel'
        })
      ]
    ]
  }
}

function ramButtons(token) {
  const values = Object.keys(RAM_CONFIG)
  const rows = []
  for (let i = 0; i < values.length; i += 2) {
    const row = [premiumButton(`${values[i].toUpperCase()} RAM`, {
      callbackData: `cp:m:${token}:${values[i]}`,
      style: 'primary',
      emoji: 'chart'
    })]
    if (values[i + 1]) {
      row.push(premiumButton(`${values[i + 1].toUpperCase()} RAM`, {
        callbackData: `cp:m:${token}:${values[i + 1]}`,
        style: 'primary',
        emoji: 'chart'
      }))
    }
    rows.push(row)
  }
  rows.push([
    premiumButton('KEMBALI', {
      callbackData: `cp:b:${token}:egg`,
      style: 'primary',
      emoji: 'back'
    }),
    premiumButton('BATALKAN', {
      callbackData: `cp:x:${token}`,
      style: 'danger',
      emoji: 'cancel'
    })
  ])
  return { inline_keyboard: rows }
}

function confirmButtons(token) {
  return {
    inline_keyboard: [
      [premiumButton('LANJUTKAN', {
        callbackData: `cp:c:${token}:yes`,
        style: 'success',
        emoji: 'check'
      })],
      [
        premiumButton('KEMBALI', {
          callbackData: `cp:b:${token}:ram`,
          style: 'primary',
          emoji: 'back'
        }),
        premiumButton('BATALKAN', {
          callbackData: `cp:c:${token}:no`,
          style: 'danger',
          emoji: 'cancel'
        })
      ]
    ]
  }
}

function adminConfirmButtons(token) {
  return {
    inline_keyboard: [
      [premiumButton('BUAT ADMIN PANEL', {
        callbackData: `cp:a:${token}:yes`,
        style: 'success',
        emoji: 'admin'
      })],
      [
        premiumButton('KEMBALI', {
          callbackData: `cp:a:${token}:back`,
          style: 'primary',
          emoji: 'back'
        }),
        premiumButton('BATALKAN', {
          callbackData: `cp:a:${token}:no`,
          style: 'danger',
          emoji: 'cancel'
        })
      ]
    ]
  }
}

function credentialButtons(username, password, domain) {
  return {
    inline_keyboard: [
      [
        premiumButton('COPY USERNAME', {
          copyText: username,
          style: 'primary',
          emoji: 'user'
        }),
        premiumButton('COPY PASSWORD', {
          copyText: password,
          style: 'danger',
          emoji: 'lock'
        })
      ],
      [premiumButton('LOGIN DASHBOARD PANEL', {
        url: domain,
        style: 'success',
        emoji: 'check'
      })]
    ]
  }
}

function pageButtons(kind, ownerId, actorId, page, totalPages) {
  const row = []
  if (page > 0) {
    row.push(premiumButton('◀ KIRI', {
      callbackData: `cp:${kind}:${ownerId}:${actorId}:${page - 1}`,
      style: 'primary',
      emoji: 'previous'
    }))
  }
  if (page < totalPages - 1) {
    row.push(premiumButton('KANAN ▶', {
      callbackData: `cp:${kind}:${ownerId}:${actorId}:${page + 1}`,
      style: 'primary',
      emoji: 'next'
    }))
  }
  return row.length ? { inline_keyboard: [row] } : undefined
}

async function apiRequest(url, {
  method = 'GET',
  token = '',
  body,
  timeout = API_TIMEOUT
} = {}) {
  const response = await fetch(url, {
    method,
    signal: AbortSignal.timeout(timeout),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  })

  let data = null
  const text = await response.text()
  if (text) {
    try { data = JSON.parse(text) } catch { data = text }
  }

  if (!response.ok) {
    const detail = data?.errors?.[0]?.detail || data?.message || `HTTP_${response.status}`
    const error = new Error(String(detail))
    error.status = response.status
    error.data = data
    throw error
  }

  return data
}


const PANEL_LIST_CACHE_MS = 15_000

function hideDomain() {
  return '***'
}

function cacheKey(ownerId, type) {
  return `${Number(ownerId || 0)}:${String(type || '')}`
}

function clearPanelCache(ownerId) {
  const prefix = `${Number(ownerId || 0)}:`
  for (const key of state.apiCache.keys()) {
    if (String(key).startsWith(prefix)) state.apiCache.delete(key)
  }
}

async function applicationList(panel, resource) {
  const rows = []
  let page = 1
  let totalPages = 1

  do {
    const data = await apiRequest(
      `${panel.domain}/api/application/${resource}?per_page=100&page=${page}`,
      { token: panel.plta }
    )
    const pageRows = Array.isArray(data?.data) ? data.data : []
    rows.push(...pageRows.map((row) => row?.attributes || row).filter(Boolean))
    totalPages = Math.max(1, Number(data?.meta?.pagination?.total_pages || 1))
    page++
  } while (page <= totalPages && page <= 100)

  return rows
}

async function getAllPanelObjects(ownerId, type, { force = false } = {}) {
  const key = cacheKey(ownerId, type)
  const cached = state.apiCache.get(key)
  if (!force && cached && Date.now() - cached.at < PANEL_LIST_CACHE_MS) {
    return cached.value
  }

  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  const resource = type === 'users' ? 'users' : 'servers'
  const all = []
  const errors = []

  for (let index = 0; index < bucket.panels.length; index++) {
    const panel = bucket.panels[index]
    try {
      const rows = await applicationList(panel, resource)
      for (const attrs of rows) {
        all.push({
          attrs,
          panel,
          panelIndex: index,
          panelNumber: index + 1
        })
      }
    } catch (error) {
      errors.push({ panelIndex: index, error: errText(error) })
    }
  }

  const value = { rows: all, errors, panelCount: bucket.panels.length }
  state.apiCache.set(key, { at: Date.now(), value })
  return value
}

async function getAllPteroServers(ownerId, options) {
  return getAllPanelObjects(ownerId, 'servers', options)
}

async function getAllPteroUsers(ownerId, options) {
  return getAllPanelObjects(ownerId, 'users', options)
}

function canCreateAdminUser(actor) {
  return Boolean(actor?.owner || ADMIN_CREATOR_ROLES.has(String(actor?.key || '')))
}

async function createAdminOnPanel(panel, name, password) {
  const email = `${name}_${Date.now()}@mail.com`
  const res = await apiRequest(`${panel.domain}/api/application/users`, {
    method: 'POST',
    token: panel.plta,
    body: {
      username: name,
      email,
      first_name: name,
      last_name: 'Admin',
      password,
      root_admin: true
    }
  })

  const attrs = res?.attributes || {}
  if (!attrs.id) throw new Error('PTERO_ADMIN_USER_ID_EMPTY')
  return {
    username: String(attrs.username || name),
    password,
    pteroUserId: Number(attrs.id),
    email: String(attrs.email || email),
    panelId: String(panel.id),
    panelDomain: panel.domain
  }
}

async function createAdminForOwner(ownerId, name) {
  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  if (!bucket.panels.length) throw new Error('PANEL_BELUM_DISET')

  const remoteUsers = await getAllPteroUsers(ownerId, { force: true })
  if (remoteUsers.rows.some((entry) => String(entry.attrs?.username || '').toLowerCase() === String(name || '').toLowerCase())) {
    throw new Error('USERNAME_ADMIN_SUDAH_ADA')
  }

  const password = randomPassword()
  let lastError = null
  for (const panel of bucket.panels) {
    try {
      const created = await createAdminOnPanel(panel, name, password)
      clearPanelCache(ownerId)
      return created
    } catch (error) {
      lastError = error
    }
  }
  throw lastError || new Error('SEMUA_PANEL_GAGAL')
}

async function getEgg(panel, eggCfg) {
  const data = await apiRequest(
    `${panel.domain}/api/application/nests/${eggCfg.nest}/eggs/${eggCfg.egg}?include=variables`,
    { token: panel.plta }
  )
  const attrs = data?.attributes
  if (!attrs) throw new Error('EGG_DATA_INVALID')
  return attrs
}

async function findFreeAllocation(panel) {
  const nodesRes = await apiRequest(
    `${panel.domain}/api/application/nodes?per_page=100`,
    { token: panel.plta }
  )
  const nodes = Array.isArray(nodesRes?.data) ? nodesRes.data : []
  const targetLocation = Number(panel.location || 1)

  for (const node of nodes) {
    const attrs = node?.attributes || {}
    if (targetLocation && Number(attrs.location_id) !== targetLocation) continue

    const allocRes = await apiRequest(
      `${panel.domain}/api/application/nodes/${attrs.id}/allocations?per_page=100`,
      { token: panel.plta }
    )
    const allocations = Array.isArray(allocRes?.data) ? allocRes.data : []
    const free = allocations.find((x) => x?.attributes?.assigned === false)
    if (free?.attributes?.id) return Number(free.attributes.id)
  }

  throw new Error(`PORT_ALLOCATION_PENUH_LOCATION_${targetLocation}`)
}

async function createOnPanel(panel, {
  name,
  eggType,
  ramCfg,
  password
}) {
  const eggCfg = EGG_CONFIG[eggType]
  if (!eggCfg) throw new Error('EGG_INVALID')

  let pteroUserId = null
  try {
    const email = `${name}_${Date.now()}@mail.com`
    const userRes = await apiRequest(`${panel.domain}/api/application/users`, {
      method: 'POST',
      token: panel.plta,
      body: {
        username: name,
        email,
        first_name: name,
        last_name: 'User',
        password
      }
    })

    pteroUserId = Number(userRes?.attributes?.id || 0)
    if (!pteroUserId) throw new Error('PTERO_USER_ID_EMPTY')

    const [eggAttrs, allocationId] = await Promise.all([
      getEgg(panel, eggCfg),
      findFreeAllocation(panel)
    ])

    const environment = {}
    for (const row of eggAttrs?.relationships?.variables?.data || []) {
      const attrs = row?.attributes || {}
      if (attrs.env_variable) {
        environment[attrs.env_variable] = attrs.default_value ?? ''
      }
    }

    const serverRes = await apiRequest(`${panel.domain}/api/application/servers`, {
      method: 'POST',
      token: panel.plta,
      body: {
        name,
        user: pteroUserId,
        egg: eggCfg.egg,
        docker_image: eggAttrs.docker_image,
        startup: eggAttrs.startup,
        environment,
        limits: {
          memory: ramCfg.memory,
          disk: ramCfg.disk,
          cpu: ramCfg.cpu,
          swap: 0,
          io: 500
        },
        feature_limits: {
          databases: 1,
          allocations: 1,
          backups: 1
        },
        allocation: { default: allocationId }
      }
    })

    const server = serverRes?.attributes || {}
    if (!server.id || !server.identifier) throw new Error('PTERO_SERVER_DATA_INVALID')

    return {
      username: name,
      password,
      pteroUserId,
      pteroServerId: Number(server.id),
      identifier: String(server.identifier),
      uuid: String(server.uuid || ''),
      panelId: String(panel.id),
      panelDomain: panel.domain
    }
  } catch (error) {
    if (pteroUserId) {
      await apiRequest(`${panel.domain}/api/application/users/${pteroUserId}`, {
        method: 'DELETE',
        token: panel.plta,
        timeout: 12_000
      }).catch(() => {})
    }
    throw error
  }
}

async function createServerForOwner(ownerId, flow) {
  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  if (!bucket.panels.length) throw new Error('PANEL_BELUM_DISET')

  const duplicate = bucket.servers.some(
    (x) => String(x.serverName || '').toLowerCase() === String(flow.name || '').toLowerCase()
  )
  if (duplicate) throw new Error('NAMA_SERVER_SUDAH_DIPAKAI')

  const remote = await getAllPteroServers(ownerId, { force: true })
  if (remote.rows.some((entry) => String(entry.attrs?.name || '').toLowerCase() === String(flow.name || '').toLowerCase())) {
    throw new Error('NAMA_SERVER_SUDAH_ADA_DI_PTERODACTYL')
  }

  const ramCfg = RAM_CONFIG[flow.ram]
  if (!ramCfg) throw new Error('RAM_INVALID')
  const password = randomPassword()

  let lastError = null
  for (const panel of bucket.panels) {
    try {
      const created = await createOnPanel(panel, {
        name: flow.name,
        eggType: flow.egg,
        ramCfg,
        password
      })

      const serverRow = {
        id: crypto.randomUUID(),
        ownerUserId: Number(flow.target.id),
        ownerUsername: String(flow.target.username || ''),
        ownerName: String(flow.target.displayName || flow.target.id),
        createdBy: Number(flow.actorId),
        serverName: flow.name,
        username: created.username,
        pteroUserId: created.pteroUserId,
        pteroServerId: created.pteroServerId,
        identifier: created.identifier,
        uuid: created.uuid,
        panelId: created.panelId,
        panelDomain: created.panelDomain,
        eggType: flow.egg,
        ramLabel: flow.ram,
        createdAt: Date.now(),
        offlineSince: null
      }

      bucket.servers.push(serverRow)
      writeDb(db)
      clearPanelCache(ownerId)
      return { ...created, serverRow }
    } catch (error) {
      lastError = error
    }
  }

  throw lastError || new Error('SEMUA_PANEL_GAGAL')
}

function panelForServer(ownerId, serverRow) {
  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  return bucket.panels.find((p) => String(p.id) === String(serverRow.panelId)) ||
    bucket.panels.find((p) => p.domain === serverRow.panelDomain) ||
    null
}

async function serverState(ownerId, serverRow) {
  const panel = panelForServer(ownerId, serverRow)
  if (!panel) throw new Error('PANEL_SERVER_TIDAK_DITEMUKAN')
  const identifier = String(serverRow.identifier || serverRow.uuid || '')
  if (!identifier) throw new Error('SERVER_IDENTIFIER_EMPTY')

  const res = await apiRequest(
    `${panel.domain}/api/client/servers/${identifier}/resources`,
    { token: panel.pltc, timeout: 12_000 }
  )
  return String(res?.attributes?.current_state || '').toLowerCase() || 'unknown'
}

async function deleteTrackedServer(ownerId, serverRow) {
  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  const panel = bucket.panels.find((p) => String(p.id) === String(serverRow.panelId)) ||
    bucket.panels.find((p) => p.domain === serverRow.panelDomain)
  if (!panel) throw new Error('PANEL_SERVER_TIDAK_DITEMUKAN')

  let serverDeleted = false
  try {
    await apiRequest(`${panel.domain}/api/application/servers/${serverRow.pteroServerId}`, {
      method: 'DELETE',
      token: panel.plta,
      timeout: 15_000
    })
    serverDeleted = true
  } catch (error) {
    if (Number(error.status) === 404) serverDeleted = true
    else throw error
  }

  let userDeleted = false
  let userDeleteError = ''
  if (serverDeleted && serverRow.pteroUserId) {
    try {
      await apiRequest(`${panel.domain}/api/application/users/${serverRow.pteroUserId}`, {
        method: 'DELETE',
        token: panel.plta,
        timeout: 15_000
      })
      userDeleted = true
    } catch (error) {
      if (Number(error.status) === 404) userDeleted = true
      else userDeleteError = errText(error)
    }
  }

  const fresh = readDb()
  const freshBucket = ensureOwnerBucket(fresh, ownerId)
  freshBucket.servers = freshBucket.servers.filter((x) => x.id !== serverRow.id)
  writeDb(fresh)

  return { serverDeleted, userDeleted, userDeleteError }
}


function trackedRowForEntry(ownerId, entry) {
  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  const sid = Number(entry?.attrs?.id || 0)
  const panelId = String(entry?.panel?.id || '')
  return bucket.servers.find((row) =>
    Number(row.pteroServerId || 0) === sid &&
    (!panelId || String(row.panelId || '') === panelId)
  ) || null
}

function canDeleteEntry(ownerId, actor, actorId, entry) {
  if (!actor) return false
  if (actor.owner) return true
  const tracked = trackedRowForEntry(ownerId, entry)
  if (tracked) return canDeleteServer(actor, actorId, tracked, ownerId)
  return Number(actor.rank || 0) >= Number(ROLES.admin.rank)
}

async function applicationServerState(entry) {
  const panel = entry?.panel
  const identifier = String(entry?.attrs?.identifier || entry?.attrs?.uuid || '')
  if (!panel || !identifier) throw new Error('SERVER_IDENTIFIER_EMPTY')
  const res = await apiRequest(
    `${panel.domain}/api/client/servers/${identifier}/resources`,
    { token: panel.pltc, timeout: 12_000 }
  )
  return String(res?.attributes?.current_state || '').toLowerCase() || 'unknown'
}

async function deleteApplicationEntry(ownerId, entry) {
  const panel = entry?.panel
  const attrs = entry?.attrs || {}
  const serverId = Number(attrs.id || 0)
  const userId = Number(attrs.user || 0)
  if (!panel || !serverId) throw new Error('SERVER_DATA_INVALID')

  let serverDeleted = false
  try {
    await apiRequest(`${panel.domain}/api/application/servers/${serverId}`, {
      method: 'DELETE',
      token: panel.plta,
      timeout: 15_000
    })
    serverDeleted = true
  } catch (error) {
    if (Number(error.status) === 404) serverDeleted = true
    else throw error
  }

  let userDeleted = false
  let userDeleteError = ''
  if (serverDeleted && userId) {
    try {
      const remaining = await applicationList(panel, 'servers')
      const stillUsed = remaining.some((row) => Number(row?.user || 0) === userId)
      if (!stillUsed) {
        try {
          await apiRequest(`${panel.domain}/api/application/users/${userId}`, {
            method: 'DELETE',
            token: panel.plta,
            timeout: 15_000
          })
          userDeleted = true
        } catch (error) {
          if (Number(error.status) === 404) userDeleted = true
          else userDeleteError = errText(error)
        }
      } else {
        userDeleteError = 'USER_MASIH_MEMILIKI_SERVER_LAIN'
      }
    } catch (error) {
      userDeleteError = errText(error)
    }
  }

  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  bucket.servers = bucket.servers.filter((row) =>
    !(Number(row.pteroServerId || 0) === serverId && String(row.panelId || '') === String(panel.id || ''))
  )
  writeDb(db)
  clearPanelCache(ownerId)
  return { serverDeleted, userDeleted, userDeleteError }
}

async function resolveUser(client, msg, token = '', fallback = null) {
  const raw = String(token || '').trim()

  if (raw) {
    try {
      const value = /^\d+$/.test(raw) ? Number(raw) : raw.replace(/^@/, '')
      let user = await client.getUser(value)
      if (!user?.id && typeof value === 'string') user = await client.getUser(`@${value}`)
      if (user?.id) return normalizeTelegramUser(user)
    } catch {}
  }

  try {
    const replied = await client.getReplyTo(msg)
    if (replied) {
      let user = null
      try { user = await replied.getCompleteSender() } catch {}
      user ||= replied.sender || null
      if (user?.id) return normalizeTelegramUser(user)
    }
  } catch {}

  return fallback ? { ...fallback } : null
}

function normalizeTelegramUser(user = {}) {
  const id = Number(user.id || 0)
  const username = String(user.username || '').replace(/^@/, '')
  const displayName = String(
    user.displayName ||
    [user.firstName, user.lastName].filter(Boolean).join(' ') ||
    [user.first_name, user.last_name].filter(Boolean).join(' ') ||
    username ||
    id
  )
  return { id, username, displayName, peer: user }
}

async function messageActor(msg) {
  let user = null
  try { user = await msg.getCompleteSender() } catch {}
  user ||= msg.sender || null
  if (!user?.id) return null
  return normalizeTelegramUser(user)
}

function parseTargetAndRole(args = [], hasReply = false) {
  const list = [...args].map((x) => String(x || '').trim()).filter(Boolean)
  let targetToken = ''
  const roleParts = []

  for (const item of list) {
    if (!targetToken && (/^@/.test(item) || /^\d+$/.test(item))) {
      targetToken = item
    } else {
      roleParts.push(item)
    }
  }

  if (!targetToken && !hasReply && list[0] && !normalizeRole(list.join(' '))) {
    targetToken = list.shift() || ''
    roleParts.length = 0
    roleParts.push(...list)
  }

  const role = normalizeRole(roleParts.join(' ')) || normalizeRole(roleParts[0] || '')
  return { targetToken, role }
}

async function hasReply(client, msg) {
  try { return Boolean(await client.getReplyTo(msg)) } catch { return false }
}

async function sendRich(ctx, html, options = {}) {
  if (ctx.rich?.reply) return ctx.rich.reply(html, options)
  return ctx.manager.sendInlineRich(
    ctx.client,
    ctx.msg,
    Number(ctx.self.id),
    html,
    options
  )
}


async function sendPrivateRich(ownerId, runtime, target, html, options = {}) {
  if (!runtime?.client || !state.manager) throw new Error('USERBOT_RUNTIME_NOT_READY')
  const peerLike = target?.peer?.inputPeer || target?.peer || target?.id
  if (!peerLike) throw new Error('TARGET_PRIVATE_PEER_EMPTY')

  const fakeMsg = {
    chat: { id: peerLike },
    replyText: async (text) => runtime.client.sendText(peerLike, String(text || ''))
  }

  return state.manager.sendInlineRich(
    runtime.client,
    fakeMsg,
    Number(ownerId),
    html,
    options
  )
}

function credentialHtml({ title = 'AKSES PANEL', username, password, kind = 'SERVER PANEL' } = {}) {
  return `
<h2>${premiumEmoji('admin')} ${esc(title)}</h2>
<table bordered striped>
<tr><th>${premiumEmoji('check')} Status</th><td><b>AKTIF</b></td></tr>
<tr><th>${premiumEmoji('module')} Tipe</th><td><b>${esc(kind)}</b></td></tr>
<tr><th>${premiumEmoji('user')} Username</th><td><code>${esc(username)}</code></td></tr>
<tr><th>${premiumEmoji('lock')} Password</th><td><code>${esc(password)}</code></td></tr>
<tr><th>${premiumEmoji('link')} Domain</th><td><b>*** PRIVATE ***</b></td></tr>
</table>
<blockquote>${premiumEmoji('shield')} Simpan credential ini dengan aman. Domain tidak ditampilkan sebagai teks; gunakan tombol LOGIN DASHBOARD PANEL.</blockquote>`
}

function accessDeniedHtml(actor) {
  return `
<h2>${premiumEmoji('cancel')} AKSES CPANEL DITOLAK</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td>${mention(actor)}</td></tr>
<tr><th>${premiumEmoji('star')} Title</th><td><b>NONE</b></td></tr>
<tr><th>${premiumEmoji('lock')} Status</th><td><b>ROLE WAJIB</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Minta user dengan title lebih tinggi memakai <code>addrole</code>. Tidak ada syarat join channel.</blockquote>`
}

function roleTitleHtml(ownerId, user) {
  const access = actorAccess(ownerId, user.id)
  const allAccess = access?.owner
    ? 'PREMIUM • RESELLER • ADMIN • OWNER • CEO • TANGAN KANAN • DEVELOPER'
    : (access?.title || 'NONE')
  return `
<h2>${premiumEmoji('star')} TITLE CPANEL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td>${mention(user)}</td></tr>
<tr><th>${premiumEmoji('id')} ID</th><td><code>${user.id}</code></td></tr>
<tr><th>${premiumEmoji('admin')} Title</th><td><b>${esc(access?.title || 'NONE')}</b></td></tr>
<tr><th>${premiumEmoji('status')} Rank</th><td><b>${access?.rank ?? 0}</b></td></tr>
<tr><th>${premiumEmoji('check')} Akses</th><td><b>${esc(allAccess)}</b></td></tr>
</table>
<blockquote>${premiumEmoji(access ? 'check' : 'info')} ${access ? 'Akses CPanel aktif.' : 'Belum memiliki role CPanel.'}</blockquote>`
}

async function commandSetPanel(ctx) {
  const ownerId = Number(ctx.self.id)
  if (Number(ctx.actor.id) !== ownerId) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} SETPANEL OWNER ONLY</h2>
<blockquote>${premiumEmoji('lock')} PLTA/PLTC hanya dapat diubah oleh akun userbot pemilik.</blockquote>`, {
      title: 'SetPanel Ditolak',
      description: 'Owner only'
    })
  }

  const raw = String(ctx.rawArgs || '').trim()
  let parts = raw.includes('|')
    ? raw.split('|').map((x) => x.trim())
    : raw.split(/\s+/).filter(Boolean)

  if (parts.length < 3) {
    return sendRich(ctx, `
<h2>${premiumEmoji('admin')} SET PANEL PTERODACTYL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('code')} Format</th><td><code>${esc(ctx.prefix)}setpanel domain|PLTA|PLTC|location</code></td></tr>
<tr><th>${premiumEmoji('info')} Location</th><td><b>Opsional • default 1</b></td></tr>
<tr><th>${premiumEmoji('check')} Update</th><td><b>DOMAIN SAMA = UPDATE, BUKAN DOUBLE</b></td></tr>
</table>
<blockquote>${premiumEmoji('lock')} Tidak ada syarat join channel. Simpan API key hanya di chat yang aman.</blockquote>`, {
      title: 'Set Panel',
      description: 'Pterodactyl configuration'
    })
  }

  const domain = normalizeDomain(parts[0])
  const plta = String(parts[1] || '').trim()
  const pltc = String(parts[2] || '').trim()
  const location = Math.max(1, Number(parts[3] || 1) || 1)

  if (!domain || !plta || !pltc) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} DATA PANEL INVALID</h2>
<blockquote>${premiumEmoji('info')} Pastikan domain, PLTA, dan PLTC terisi.</blockquote>`)
  }

  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  const existingIndex = bucket.panels.findIndex((x) => normalizeDomain(x.domain) === domain)
  const now = Date.now()

  let mode = 'DITAMBAHKAN'
  let panel
  if (existingIndex >= 0) {
    panel = {
      ...bucket.panels[existingIndex],
      domain,
      plta,
      pltc,
      location,
      updatedAt: now
    }
    bucket.panels[existingIndex] = panel
    mode = 'DIUPDATE'
  } else {
    panel = {
      id: crypto.randomUUID(),
      domain,
      plta,
      pltc,
      location,
      createdAt: now,
      updatedAt: now
    }
    bucket.panels.push(panel)
  }

  // Dedupe defensif berdasarkan domain agar data lama yang dobel ikut dibersihkan.
  const seen = new Set()
  bucket.panels = bucket.panels.filter((x) => {
    const key = normalizeDomain(x.domain)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })

  writeDb(db)
  clearPanelCache(ownerId)

  return sendRich(ctx, `
<h2>${premiumEmoji('check')} SETPANEL ${mode}</h2>
<table bordered striped>
<tr><th>${premiumEmoji('link')} Domain</th><td><b>*** PRIVATE ***</b></td></tr>
<tr><th>${premiumEmoji('id')} Location</th><td><code>${location}</code></td></tr>
<tr><th>${premiumEmoji('database')} Total Panel</th><td><b>${bucket.panels.length}</b></td></tr>
<tr><th>${premiumEmoji('status')} Mode</th><td><b>UPSERT / ANTI DOUBLE</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Domain yang sama selalu diperbarui, tidak dibuat duplikat.</blockquote>`, {
    title: 'SetPanel Berhasil',
    description: `Panel • ${mode}`
  })
}

async function commandCheckTitle(ctx) {
  const ownerId = Number(ctx.self.id)
  let target = ctx.actor

  const token = String(ctx.args?.[0] || '').trim()
  if (token && (Number(ctx.actor.id) === ownerId || actorAccess(ownerId, ctx.actor.id))) {
    target = await resolveUser(ctx.client, ctx.msg, token, ctx.actor) || ctx.actor
  }

  return sendRich(ctx, roleTitleHtml(ownerId, target), {
    title: 'Cek Title',
    description: target.displayName
  })
}

async function commandAddRole(ctx) {
  const ownerId = Number(ctx.self.id)
  const actor = actorAccess(ownerId, ctx.actor.id)
  if (!actor) return sendRich(ctx, accessDeniedHtml(ctx.actor))

  const replied = await hasReply(ctx.client, ctx.msg)
  const parsed = parseTargetAndRole(ctx.args, replied)
  const target = await resolveUser(ctx.client, ctx.msg, parsed.targetToken, null)

  if (!target?.id) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} TARGET ROLE TIDAK DITEMUKAN</h2>
<table bordered striped>
<tr><th>${premiumEmoji('code')} Tag/ID</th><td><code>${esc(ctx.prefix)}addrole @username</code></td></tr>
<tr><th>${premiumEmoji('user')} Reply</th><td><b>Reply pesan target lalu ${esc(ctx.prefix)}addrole</b></td></tr>
</table>`)
  }

  if (Number(target.id) === ownerId) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} ROLE OWNER TETAP</h2>
<blockquote>${premiumEmoji('star')} Akun userbot adalah USERBOT OWNER dan otomatis memiliki semua akses.</blockquote>`)
  }

  if (parsed.role) {
    if (!canGrant(actor, parsed.role)) {
      return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} ROLE TERLALU TINGGI</h2>
<blockquote>${premiumEmoji('info')} ${esc(actor.title)} hanya boleh memberi title di bawah rank dirinya.</blockquote>`)
    }
    setRole(ownerId, target, parsed.role, ctx.actor.id)
    return sendRich(ctx, roleSuccessHtml(target, parsed.role, ctx.actor))
  }

  const allowed = Object.values(ROLES).filter((r) => canGrant(actor, r.key))
  if (!allowed.length) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} TIDAK ADA ROLE DI BAWAHMU</h2>
<blockquote>${premiumEmoji('info')} Title ${esc(actor.title)} tidak memiliki role yang lebih rendah untuk diberikan.</blockquote>`)
  }

  const token = saveFlow({
    kind: 'role',
    ownerId,
    actorId: Number(ctx.actor.id),
    actor: ctx.actor,
    target
  })

  return sendRich(ctx, `
<h2>${premiumEmoji('admin')} PILIH TITLE USER</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Target</th><td>${mention(target)}</td></tr>
<tr><th>${premiumEmoji('star')} Pemberi</th><td><b>${esc(actor.title)}</b></td></tr>
<tr><th>${premiumEmoji('status')} Aturan</th><td><b>HANYA ROLE DI BAWAH PEMBERI</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Semua title dipisah satu per satu. Pilih role melalui tombol premium di bawah.</blockquote>`, {
    title: 'Add Role',
    description: target.displayName,
    replyMarkup: roleButtons(token, actor)
  })
}

function setRole(ownerId, target, role, addedBy) {
  const info = roleInfo(role)
  if (!info) throw new Error('ROLE_INVALID')
  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  bucket.roles[String(target.id)] = {
    userId: Number(target.id),
    username: String(target.username || ''),
    displayName: String(target.displayName || target.id),
    role: info.key,
    title: info.title,
    rank: info.rank,
    addedBy: Number(addedBy || 0),
    addedAt: Date.now(),
    updatedAt: Date.now()
  }
  writeDb(db)
  return bucket.roles[String(target.id)]
}

function roleSuccessHtml(target, role, actor) {
  const info = roleInfo(role)
  return `
<h2>${premiumEmoji('check')} ROLE BERHASIL DITAMBAHKAN</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td>${mention(target)}</td></tr>
<tr><th>${premiumEmoji('admin')} Title</th><td><b>${esc(info?.title || role)}</b></td></tr>
<tr><th>${premiumEmoji('star')} Added By</th><td>${mention(actor)}</td></tr>
<tr><th>${premiumEmoji('status')} Akses CPanel</th><td><b>AKTIF</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} User sekarang dapat memakai command CPanel secara public.</blockquote>`
}

async function commandDelRole(ctx) {
  const ownerId = Number(ctx.self.id)
  const actor = actorAccess(ownerId, ctx.actor.id)
  if (!actor) return sendRich(ctx, accessDeniedHtml(ctx.actor))

  const token = String(ctx.args?.[0] || '').trim()
  const target = await resolveUser(ctx.client, ctx.msg, token, ctx.actor)
  if (!target?.id) return

  if (Number(target.id) === ownerId) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} OWNER TIDAK BISA DIHAPUS</h2>
<blockquote>${premiumEmoji('star')} USERBOT OWNER adalah akses permanen.</blockquote>`)
  }

  const targetAccess = actorAccess(ownerId, target.id)
  if (!targetAccess) {
    return sendRich(ctx, `
<h2>${premiumEmoji('info')} ROLE TIDAK ADA</h2>
<blockquote>${mention(target)} memang belum memiliki role CPanel.</blockquote>`)
  }

  const selfRemove = Number(target.id) === Number(ctx.actor.id)
  if (!selfRemove && !canManageRole(actor, targetAccess)) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} TIDAK BISA HAPUS ROLE</h2>
<blockquote>${premiumEmoji('lock')} Kamu hanya boleh menghapus role yang rank-nya di bawahmu.</blockquote>`)
  }

  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  delete bucket.roles[String(target.id)]
  writeDb(db)

  return sendRich(ctx, `
<h2>${premiumEmoji('check')} ROLE DIHAPUS</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td>${mention(target)}</td></tr>
<tr><th>${premiumEmoji('admin')} Sebelumnya</th><td><b>${esc(targetAccess.title)}</b></td></tr>
<tr><th>${premiumEmoji('status')} Sekarang</th><td><b>NONE</b></td></tr>
</table>`)
}

function validateCreateTarget(ownerId, actor, target) {
  if (!target?.id) return { ok: false, reason: 'TARGET_INVALID' }
  if (actor?.owner) return { ok: true }
  if (Number(actor.userId || actor.id) === Number(target.id)) return { ok: true }
  if (Number(target.id) === Number(ownerId)) return { ok: true }

  const targetAccess = actorAccess(ownerId, target.id)
  if (!targetAccess) return { ok: false, reason: 'TARGET_BELUM_PUNYA_ROLE' }
  if (Number(actor.rank || 0) < Number(targetAccess.rank || 0)) {
    return { ok: false, reason: 'TARGET_ROLE_LEBIH_TINGGI' }
  }
  return { ok: true }
}

async function commandCreate(ctx) {
  const ownerId = Number(ctx.self.id)
  const actor = actorAccess(ownerId, ctx.actor.id)
  if (!actor) return sendRich(ctx, accessDeniedHtml(ctx.actor))

  const name = cleanServerName(ctx.args?.[0] || '')
  if (name.length < 3) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} FORMAT CPANEL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('code')} Create</th><td><code>${esc(ctx.prefix)}cpanel namaserver</code></td></tr>
<tr><th>${premiumEmoji('tag')} Target</th><td><code>${esc(ctx.prefix)}cpanel namaserver @username</code></td></tr>
<tr><th>${premiumEmoji('user')} Reply</th><td><b>Reply user + ${esc(ctx.prefix)}cpanel namaserver</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Nama server minimal 3 karakter huruf/angka.</blockquote>`)
  }

  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  if (!bucket.panels.length) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} PANEL BELUM DISET</h2>
<blockquote>${premiumEmoji('info')} USERBOT OWNER harus menjalankan <code>${esc(ctx.prefix)}setpanel domain|PLTA|PLTC|1</code>.</blockquote>`)
  }

  if (bucket.servers.some((x) => String(x.serverName).toLowerCase() === name)) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} NAMA SERVER SUDAH ADA</h2>
<blockquote>${premiumEmoji('info')} Server <code>${esc(name)}</code> sudah tersimpan. Gunakan nama lain.</blockquote>`)
  }

  const targetToken = String(ctx.args?.[1] || '').trim()
  const target = await resolveUser(ctx.client, ctx.msg, targetToken, ctx.actor)
  const check = validateCreateTarget(ownerId, { ...actor, id: ctx.actor.id, userId: ctx.actor.id }, target)
  if (!check.ok) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} TARGET TIDAK DIIZINKAN</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Target</th><td>${target ? mention(target) : '<b>-</b>'}</td></tr>
<tr><th>${premiumEmoji('warning')} Alasan</th><td><code>${esc(check.reason)}</code></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Target selain USERBOT OWNER wajib memiliki role CPanel dan tidak boleh lebih tinggi dari pembuat.</blockquote>`)
  }

  const token = saveFlow({
    kind: 'create',
    ownerId,
    actorId: Number(ctx.actor.id),
    actor: ctx.actor,
    target,
    name
  })

  return sendRich(ctx, `
<h2>${premiumEmoji('rocket')} PILIH PLATFORM EGG</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Pembuat</th><td>${mention(ctx.actor)}</td></tr>
<tr><th>${premiumEmoji('tag')} Target</th><td>${mention(target)}</td></tr>
<tr><th>${premiumEmoji('module')} Server</th><td><code>${esc(name)}</code></td></tr>
<tr><th>${premiumEmoji('admin')} Title</th><td><b>${esc(actor.title)}</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Pilih platform server yang akan dipasang.</blockquote>`, {
    title: 'Create CPanel',
    description: `${name} • ${target.displayName}`,
    replyMarkup: eggButtons(token)
  })
}

async function renderServerList(ownerId, actorId, requestedPage = 0) {
  const access = actorAccess(ownerId, actorId)
  if (!access) return { denied: true }

  const result = await getAllPteroServers(ownerId)
  const all = result.rows
    .slice()
    .sort((a, b) => String(a.attrs?.name || '').localeCompare(String(b.attrs?.name || '')))

  const totalPages = Math.max(1, Math.ceil(all.length / PAGE_SIZE))
  const page = Math.max(0, Math.min(totalPages - 1, Number(requestedPage) || 0))
  const rows = all.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  const body = rows.length
    ? rows.map((row, index) => {
        const srv = row.attrs || {}
        const limits = srv.limits || {}
        const identifier = String(srv.identifier || srv.uuid || '-')
        return `
<tr><th>${premiumEmoji('module')} ${page * PAGE_SIZE + index + 1}. ${esc(srv.name || 'SERVER')}</th><td>
${premiumEmoji('id')} <code>${esc(identifier)}</code><br>
${premiumEmoji('user')} Ptero User <code>${esc(srv.user ?? '-')}</code><br>
${premiumEmoji('chart')} RAM <b>${esc(limits.memory ?? '-')} MB</b> • CPU <b>${esc(limits.cpu ?? '-')}%</b><br>
${premiumEmoji('database')} Panel <b>#${row.panelNumber}</b> • ${premiumEmoji('lock')} <b>${hideDomain()}</b>
</td></tr>`
      }).join('')
    : `<tr><th>${premiumEmoji('info')} Data</th><td><b>Belum ada server Pterodactyl.</b></td></tr>`

  return {
    page,
    totalPages,
    total: all.length,
    html: `
<h2>${premiumEmoji('module')} LIST SERVER PTERODACTYL</h2>
<table bordered striped>${body}</table>
<blockquote>${premiumEmoji('chart')} Page <b>${page + 1}/${totalPages}</b> • Total semua server panel <b>${all.length}</b> • Panel aktif <b>${result.panelCount}</b>${result.errors.length ? ` • ${premiumEmoji('warning')} Panel gagal dibaca <b>${result.errors.length}</b>` : ''}</blockquote>`,
    replyMarkup: pageButtons('ls', ownerId, actorId, page, totalPages)
  }
}

async function renderUserList(ownerId, actorId, requestedPage = 0) {
  const access = actorAccess(ownerId, actorId)
  if (!access) return { denied: true }

  const result = await getAllPteroUsers(ownerId)
  const visible = result.rows
    .slice()
    .sort((a, b) => String(a.attrs?.username || '').localeCompare(String(b.attrs?.username || '')))

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const page = Math.max(0, Math.min(totalPages - 1, Number(requestedPage) || 0))
  const rows = visible.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  const body = rows.length
    ? rows.map((row, index) => {
        const user = row.attrs || {}
        return `
<tr><th>${premiumEmoji('user')} ${page * PAGE_SIZE + index + 1}. ${esc(user.username || 'USER')}</th><td>
${premiumEmoji('id')} ID <code>${esc(user.id ?? '-')}</code><br>
${premiumEmoji('tag')} ${esc(user.first_name || '-')} ${esc(user.last_name || '')}<br>
${premiumEmoji('admin')} Root Admin <b>${user.root_admin ? 'YES' : 'NO'}</b><br>
${premiumEmoji('database')} Panel <b>#${row.panelNumber}</b> • ${premiumEmoji('lock')} <b>${hideDomain()}</b>
</td></tr>`
      }).join('')
    : `<tr><th>${premiumEmoji('info')} Data</th><td><b>Belum ada user Pterodactyl.</b></td></tr>`

  return {
    page,
    totalPages,
    total: visible.length,
    html: `
<h2>${premiumEmoji('group')} LIST USER PTERODACTYL</h2>
<table bordered striped>${body}</table>
<blockquote>${premiumEmoji('chart')} Page <b>${page + 1}/${totalPages}</b> • Total semua user panel <b>${visible.length}</b> • Panel aktif <b>${result.panelCount}</b>${result.errors.length ? ` • ${premiumEmoji('warning')} Panel gagal dibaca <b>${result.errors.length}</b>` : ''}</blockquote>`,
    replyMarkup: pageButtons('lu', ownerId, actorId, page, totalPages)
  }
}

async function commandListServer(ctx) {
  const ownerId = Number(ctx.self.id)
  const view = await renderServerList(ownerId, ctx.actor.id, Number(ctx.args?.[0] || 1) - 1)
  if (view.denied) return sendRich(ctx, accessDeniedHtml(ctx.actor))
  return sendRich(ctx, view.html, {
    title: 'List Server',
    description: `${view.total} server`,
    replyMarkup: view.replyMarkup
  })
}

async function commandListUser(ctx) {
  const ownerId = Number(ctx.self.id)
  const view = await renderUserList(ownerId, ctx.actor.id, Number(ctx.args?.[0] || 1) - 1)
  if (view.denied) return sendRich(ctx, accessDeniedHtml(ctx.actor))
  return sendRich(ctx, view.html, {
    title: 'List User',
    description: `${view.total} user`,
    replyMarkup: view.replyMarkup
  })
}

function canDeleteServer(actor, actorId, serverRow, ownerId) {
  if (!actor) return false
  if (actor.owner) return true
  if (Number(serverRow.ownerUserId) === Number(actorId)) return true
  const target = actorAccess(ownerId, serverRow.ownerUserId)
  return Boolean(target && Number(actor.rank) > Number(target.rank))
}

async function commandDelServer(ctx) {
  const ownerId = Number(ctx.self.id)
  const actor = actorAccess(ownerId, ctx.actor.id)
  if (!actor) return sendRich(ctx, accessDeniedHtml(ctx.actor))

  const query = String(ctx.args?.[0] || '').trim().toLowerCase()
  if (!query) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} FORMAT DELSERVER</h2>
<blockquote>${premiumEmoji('code')} <code>${esc(ctx.prefix)}delserver namaserver</code> atau <code>${esc(ctx.prefix)}delserver identifier</code></blockquote>`)
  }

  try {
    const result = await getAllPteroServers(ownerId, { force: true })
    const matches = result.rows.filter((entry) => {
      const attrs = entry.attrs || {}
      return String(attrs.name || '').toLowerCase() === query ||
        String(attrs.identifier || '').toLowerCase() === query
    })

    if (!matches.length) {
      return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} SERVER TIDAK DITEMUKAN</h2>
<blockquote>${premiumEmoji('info')} Tidak ada server Pterodactyl dengan nama/identifier <code>${esc(query)}</code>.</blockquote>`)
    }

    if (matches.length > 1) {
      return sendRich(ctx, `
<h2>${premiumEmoji('warning')} NAMA SERVER AMBIGU</h2>
<table bordered striped>
${matches.slice(0, 8).map((entry, i) => `<tr><th>${premiumEmoji('module')} ${i + 1}</th><td><b>${esc(entry.attrs?.name || '-')}</b> • <code>${esc(entry.attrs?.identifier || '-')}</code> • ${premiumEmoji('lock')} Panel #${entry.panelNumber} ${hideDomain()}</td></tr>`).join('')}
</table>
<blockquote>${premiumEmoji('info')} Gunakan identifier server supaya tepat.</blockquote>`)
    }

    const entry = matches[0]
    if (!canDeleteEntry(ownerId, actor, ctx.actor.id, entry)) {
      return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} TIDAK BOLEH DELETE SERVER</h2>
<blockquote>${premiumEmoji('lock')} Server milik sendiri boleh dihapus. Server yang bukan milikmu membutuhkan minimal role <b>ADMIN</b>.</blockquote>`)
    }

    const deleted = await deleteApplicationEntry(ownerId, entry)
    return sendRich(ctx, `
<h2>${premiumEmoji('check')} SERVER DIHAPUS</h2>
<table bordered striped>
<tr><th>${premiumEmoji('module')} Server</th><td><code>${esc(entry.attrs?.name || query)}</code></td></tr>
<tr><th>${premiumEmoji('id')} Identifier</th><td><code>${esc(entry.attrs?.identifier || '-')}</code></td></tr>
<tr><th>${premiumEmoji('database')} Panel</th><td><b>#${entry.panelNumber}</b> • ${premiumEmoji('lock')} <b>${hideDomain()}</b></td></tr>
<tr><th>${premiumEmoji('check')} Delete Server</th><td><b>${deleted.serverDeleted ? 'SUKSES' : 'GAGAL'}</b></td></tr>
<tr><th>${premiumEmoji('user')} Delete User</th><td><b>${deleted.userDeleted ? 'SUKSES' : 'TIDAK DIHAPUS'}</b></td></tr>
</table>
${deleted.userDeleteError ? `<blockquote>${premiumEmoji('info')} User: <code>${esc(deleted.userDeleteError)}</code></blockquote>` : ''}`)
  } catch (error) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} DELSERVER GAGAL</h2>
<blockquote>${premiumEmoji('warning')} <code>${esc(errText(error))}</code></blockquote>`)
  }
}

async function commandDelServerOff(ctx) {
  const ownerId = Number(ctx.self.id)
  const actor = actorAccess(ownerId, ctx.actor.id)
  if (!actor) return sendRich(ctx, accessDeniedHtml(ctx.actor))
  let checked = 0
  let offline = 0
  let deleted = 0
  let skipped = 0
  const details = []

  try {
    const all = await getAllPteroServers(ownerId, { force: true })
    const candidates = all.rows.filter((entry) => canDeleteEntry(ownerId, actor, ctx.actor.id, entry))

    for (const entry of candidates) {
      checked++
      try {
        const status = await applicationServerState(entry)
        if (!['offline', 'stopped'].includes(status)) {
          skipped++
          continue
        }
        offline++
        await deleteApplicationEntry(ownerId, entry)
        deleted++
        details.push(`${entry.attrs?.name || entry.attrs?.identifier || 'server'} (${status})`)
      } catch {
        skipped++
      }
    }

    return sendRich(ctx, `
<h2>${premiumEmoji('check')} DELSERVEROFF SELESAI</h2>
<table bordered striped>
<tr><th>${premiumEmoji('module')} Total Pterodactyl</th><td><b>${all.rows.length}</b></td></tr>
<tr><th>${premiumEmoji('chart')} Dicek</th><td><b>${checked}</b></td></tr>
<tr><th>${premiumEmoji('status')} Offline/Stopped</th><td><b>${offline}</b></td></tr>
<tr><th>${premiumEmoji('cancel')} Dihapus</th><td><b>${deleted}</b></td></tr>
<tr><th>${premiumEmoji('info')} Running/Skip</th><td><b>${skipped}</b></td></tr>
<tr><th>${premiumEmoji('lock')} Domain</th><td><b>${hideDomain()}</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Scan memakai daftar server Application API. Hanya server yang Client API berhasil membaca state <b>offline/stopped</b> yang dihapus.${details.length ? `<br>${premiumEmoji('check')} ${esc(details.join(', '))}` : ''}</blockquote>`)
  } catch (error) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} DELSERVEROFF GAGAL</h2>
<blockquote>${premiumEmoji('warning')} <code>${esc(errText(error))}</code></blockquote>`)
  }
}


async function commandCreateAdmin(ctx) {
  const ownerId = Number(ctx.self.id)
  const actor = actorAccess(ownerId, ctx.actor.id)
  if (!actor) return sendRich(ctx, accessDeniedHtml(ctx.actor))

  if (!canCreateAdminUser(actor)) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} CADMIN DITOLAK</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} User</th><td>${mention(ctx.actor)}</td></tr>
<tr><th>${premiumEmoji('admin')} Title</th><td><b>${esc(actor.title)}</b></td></tr>
<tr><th>${premiumEmoji('lock')} Syarat</th><td><b>CEO / TANGAN KANAN / DEVELOPER</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Hanya tiga role tersebut dan USERBOT OWNER yang dapat membuat user admin Pterodactyl.</blockquote>`)
  }

  const name = cleanServerName(ctx.args?.[0] || '')
  if (name.length < 3) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} FORMAT CADMIN</h2>
<table bordered striped>
<tr><th>${premiumEmoji('code')} Command</th><td><code>${esc(ctx.prefix)}cadmin nama</code></td></tr>
<tr><th>${premiumEmoji('tag')} Target</th><td><code>${esc(ctx.prefix)}cadmin nama @username</code></td></tr>
<tr><th>${premiumEmoji('user')} Reply</th><td><b>Reply target + ${esc(ctx.prefix)}cadmin nama</b></td></tr>
</table>`)
  }

  const db = readDb()
  const bucket = ensureOwnerBucket(db, ownerId)
  if (!bucket.panels.length) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} PANEL BELUM DISET</h2>
<blockquote>${premiumEmoji('info')} USERBOT OWNER harus mengisi <code>${esc(ctx.prefix)}setpanel</code> terlebih dahulu.</blockquote>`)
  }

  const targetToken = String(ctx.args?.[1] || '').trim()
  const target = await resolveUser(ctx.client, ctx.msg, targetToken, ctx.actor)
  if (!target?.id) {
    return sendRich(ctx, `
<h2>${premiumEmoji('cancel')} TARGET TIDAK DITEMUKAN</h2>
<blockquote>${premiumEmoji('info')} Gunakan reply, @username, ID, atau biarkan kosong untuk membuat admin bagi dirimu sendiri.</blockquote>`)
  }

  const token = saveFlow({
    kind: 'cadmin',
    ownerId,
    actorId: Number(ctx.actor.id),
    actor: ctx.actor,
    target,
    name
  })

  return sendRich(ctx, `
<h2>${premiumEmoji('admin')} KONFIRMASI ADMIN PANEL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Pembuat</th><td>${mention(ctx.actor)}</td></tr>
<tr><th>${premiumEmoji('tag')} Penerima</th><td>${mention(target)}</td></tr>
<tr><th>${premiumEmoji('admin')} Username</th><td><code>${esc(name)}</code></td></tr>
<tr><th>${premiumEmoji('star')} Title</th><td><b>${esc(actor.title)}</b></td></tr>
<tr><th>${premiumEmoji('lock')} Domain</th><td><b>${hideDomain()}</b></td></tr>
</table>
<blockquote>${premiumEmoji('warning')} User yang dibuat akan memiliki <b>ROOT ADMIN</b> Pterodactyl.</blockquote>`, {
    title: 'Create Admin Panel',
    description: `${name} • ROOT ADMIN`,
    replyMarkup: adminConfirmButtons(token)
  })
}

async function dispatchCommand(ctx) {
  if (ctx.manager) {
    state.manager = ctx.manager
    const runtime = ctx.manager.get?.(Number(ctx.self?.id || 0))
    if (runtime) await attachRuntime(ctx.manager, runtime).catch(() => {})
  }

  const cmd = String(ctx.command || '').toLowerCase()
  if (cmd === 'setpanel') return commandSetPanel(ctx)
  if (cmd === 'cektitle') return commandCheckTitle(ctx)
  if (cmd === 'addrole') return commandAddRole(ctx)
  if (cmd === 'delrole') return commandDelRole(ctx)
  if (cmd === 'listserver') return commandListServer(ctx)
  if (cmd === 'listuser') return commandListUser(ctx)
  if (cmd === 'delserver') return commandDelServer(ctx)
  if (cmd === 'delserveroff') return commandDelServerOff(ctx)
  if (cmd === 'cadmin') return commandCreateAdmin(ctx)
  if (cmd === 'cpanel' || cmd === 'create') return commandCreate(ctx)
}

function parseIncomingCommand(text, prefixes = []) {
  const source = String(text || '')
  const list = [...new Set((prefixes || []).map((x) => String(x ?? '')))]
    .sort((a, b) => b.length - a.length)

  for (const prefix of list) {
    if (prefix && !source.startsWith(prefix)) continue
    const body = prefix ? source.slice(prefix.length).trim() : source.trim()
    if (!body) continue
    const match = body.match(/^(\S+)(?:\s+([\s\S]*))?$/)
    if (!match) continue
    const command = String(match[1] || '').toLowerCase()
    if (!COMMANDS.has(command)) continue
    const rawArgs = String(match[2] || '').trim()
    return {
      prefix,
      command,
      rawArgs,
      args: rawArgs ? rawArgs.split(/\s+/).filter(Boolean) : []
    }
  }
  return null
}

async function handleIncoming({ manager, client, self, msg }) {
  const actor = await messageActor(msg)
  if (!actor?.id || Number(actor.id) === Number(self.id)) return false

  const prefixes = await manager.prefixes(self.id)
  const parsed = parseIncomingCommand(msg.text, prefixes)
  if (!parsed) return false

  const ctx = {
    manager,
    client,
    self,
    msg,
    actor,
    prefix: parsed.prefix,
    command: parsed.command,
    rawArgs: parsed.rawArgs,
    args: parsed.args,
    rich: null,
    isPublic: true
  }

  try {
    await dispatchCommand(ctx)
  } catch (error) {
    console.error('[CPANEL PUBLIC]', error)
    await sendRich(ctx, `
<h2>${premiumEmoji('cancel')} CPANEL ERROR</h2>
<blockquote><code>${esc(errText(error))}</code></blockquote>`).catch(() => {})
  }
  return true
}

async function attachRuntime(manager, runtime) {
  if (!runtime?.client || !runtime?.dp || !runtime?.self) return false
  if (state.attachedClients.has(runtime.client)) return true

  state.attachedClients.add(runtime.client)
  state.manager = manager

  runtime.dp.onNewMessage(filters.and(filters.incoming, filters.text), async (msg) => {
    try {
      await globalThis[STATE_KEY]?.api?.handleIncoming?.({
        manager,
        client: runtime.client,
        self: runtime.self,
        msg
      })
    } catch (error) {
      console.error('[CPANEL INCOMING HANDLER]', error)
    }
  })

  return true
}

async function attachAll(manager) {
  state.manager = manager
  for (const runtime of manager.clients?.values?.() || []) {
    await attachRuntime(manager, runtime)
  }
}

async function answerCallback(callbackId, text = '', showAlert = false) {
  const manager = state.manager
  if (!manager?.controlUI) return false
  await manager.controlUI.call('answerCallbackQuery', {
    callback_query_id: callbackId,
    ...(text ? { text } : {}),
    ...(showAlert ? { show_alert: true } : {})
  }).catch(() => {})
  return true
}

async function editInline(inlineMessageId, html, replyMarkup) {
  const manager = state.manager
  if (!manager?.controlUI) throw new Error('CONTROL_UI_NOT_READY')

  try {
    return await manager.controlUI.call('editMessageText', {
      inline_message_id: inlineMessageId,
      rich_message: { html: String(html || '').trim() },
      ...(replyMarkup ? { reply_markup: replyMarkup } : { reply_markup: { inline_keyboard: [] } })
    })
  } catch (richError) {
    return manager.controlUI.call('editMessageText', {
      inline_message_id: inlineMessageId,
      text: manager.controlUI.toBasicHtml(html),
      parse_mode: 'HTML',
      ...(replyMarkup
        ? { reply_markup: manager.controlUI.basicReplyMarkup(replyMarkup) }
        : { reply_markup: { inline_keyboard: [] } })
    })
  }
}

async function handleRoleCallback(parts, query) {
  const token = parts[2]
  const role = normalizeRole(parts[3])
  const flow = getFlow(token)
  if (!flow || flow.kind !== 'role') {
    await answerCallback(query.id, 'Sesi role expired. Jalankan addrole lagi.', true)
    return true
  }

  if (Number(query.from?.id) !== Number(flow.actorId)) {
    await answerCallback(query.id, 'Button ini bukan milik kamu.', true)
    return true
  }

  const actor = actorAccess(flow.ownerId, flow.actorId)
  if (!actor || !canGrant(actor, role)) {
    await answerCallback(query.id, 'Akses role sudah berubah / tidak cukup.', true)
    return true
  }

  setRole(flow.ownerId, flow.target, role, flow.actorId)
  state.flows.delete(token)
  await answerCallback(query.id, 'Role berhasil ditambahkan.')

  if (query.inline_message_id) {
    await editInline(
      query.inline_message_id,
      roleSuccessHtml(flow.target, role, flow.actor || { id: flow.actorId, displayName: actor.title }),
      undefined
    ).catch(() => {})
  }
  return true
}


async function handleRoleBack(parts, query) {
  const token = parts[2]
  const flow = getFlow(token)
  if (!flow || flow.kind !== 'role') {
    await answerCallback(query.id, 'Sesi role expired.', true)
    return true
  }
  if (Number(query.from?.id) !== Number(flow.actorId)) {
    await answerCallback(query.id, 'Button ini bukan milik kamu.', true)
    return true
  }
  const actor = actorAccess(flow.ownerId, flow.actorId)
  if (!actor) {
    await answerCallback(query.id, 'Role pemberi sudah tidak aktif.', true)
    return true
  }
  await answerCallback(query.id)
  if (query.inline_message_id) {
    await editInline(query.inline_message_id, `
<h2>${premiumEmoji('admin')} PILIH TITLE USER</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Target</th><td>${mention(flow.target)}</td></tr>
<tr><th>${premiumEmoji('star')} Pemberi</th><td><b>${esc(actor.title)}</b></td></tr>
<tr><th>${premiumEmoji('status')} Role</th><td><b>PREMIUM • RESELLER • ADMIN • OWNER • CEO • TANGAN KANAN • DEVELOPER</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Pilih role. Semua title dipisah satu per satu.</blockquote>`, roleButtons(token, actor)).catch(() => {})
  }
  return true
}

async function handleRoleCancel(parts, query) {
  const token = parts[2]
  const flow = getFlow(token)
  if (!flow || flow.kind !== 'role') {
    await answerCallback(query.id, 'Sesi role expired.', true)
    return true
  }
  if (Number(query.from?.id) !== Number(flow.actorId)) {
    await answerCallback(query.id, 'Button ini bukan milik kamu.', true)
    return true
  }
  state.flows.delete(token)
  await answerCallback(query.id, 'Add role dibatalkan.')
  if (query.inline_message_id) {
    await editInline(query.inline_message_id, `
<h2>${premiumEmoji('cancel')} ADD ROLE DIBATALKAN</h2>
<blockquote>${premiumEmoji('info')} Tidak ada role yang diubah.</blockquote>`).catch(() => {})
  }
  return true
}

async function handleCreateCallback(action, parts, query) {
  const token = parts[2]
  const flow = getFlow(token)
  if (!flow || flow.kind !== 'create') {
    await answerCallback(query.id, 'Sesi create expired. Jalankan cpanel lagi.', true)
    return true
  }

  if (Number(query.from?.id) !== Number(flow.actorId)) {
    await answerCallback(query.id, 'Button ini bukan milik kamu.', true)
    return true
  }

  const actor = actorAccess(flow.ownerId, flow.actorId)
  if (!actor) {
    await answerCallback(query.id, 'Role CPanel kamu sudah tidak aktif.', true)
    return true
  }

  const runtime = state.manager?.get?.(flow.ownerId)
  if (!runtime?.client) {
    await answerCallback(query.id, 'Userbot sedang offline.', true)
    return true
  }

  const showEgg = async () => {
    if (!query.inline_message_id) return
    await editInline(query.inline_message_id, `
<h2>${premiumEmoji('rocket')} PILIH PLATFORM EGG</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Pembuat</th><td>${mention(flow.actor || { id: flow.actorId, displayName: actor.title })}</td></tr>
<tr><th>${premiumEmoji('tag')} Target</th><td>${mention(flow.target)}</td></tr>
<tr><th>${premiumEmoji('module')} Server</th><td><code>${esc(flow.name)}</code></td></tr>
<tr><th>${premiumEmoji('admin')} Title</th><td><b>${esc(actor.title)}</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Pilih platform server. Tombol KEMBALI dan BATALKAN selalu tersedia.</blockquote>`, eggButtons(token)).catch(() => {})
  }

  const showRam = async () => {
    const fresh = getFlow(token)
    if (!fresh?.egg) return showEgg()
    if (!query.inline_message_id) return
    await editInline(query.inline_message_id, `
<h2>${premiumEmoji('chart')} PILIH KAPASITAS RAM</h2>
<table bordered striped>
<tr><th>${premiumEmoji('module')} Server</th><td><code>${esc(fresh.name)}</code></td></tr>
<tr><th>${premiumEmoji('rocket')} Platform</th><td><b>${esc(fresh.egg.toUpperCase())}</b></td></tr>
<tr><th>${premiumEmoji('user')} Target</th><td>${mention(fresh.target)}</td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Pilih RAM server.</blockquote>`, ramButtons(token)).catch(() => {})
  }

  if (action === 'b') {
    const stage = String(parts[3] || '').toLowerCase()
    await answerCallback(query.id)
    if (stage === 'ram') return showRam().then(() => true)
    return showEgg().then(() => true)
  }

  if (action === 'x') {
    state.flows.delete(token)
    await answerCallback(query.id, 'Dibatalkan.')
    if (query.inline_message_id) {
      await editInline(query.inline_message_id, `
<h2>${premiumEmoji('cancel')} CREATE DIBATALKAN</h2>
<blockquote>${premiumEmoji('info')} Tidak ada server yang dibuat.</blockquote>`).catch(() => {})
    }
    return true
  }

  if (action === 'e') {
    const egg = String(parts[3] || '').toLowerCase()
    if (!EGG_CONFIG[egg]) {
      await answerCallback(query.id, 'Egg tidak valid.', true)
      return true
    }
    updateFlow(token, { egg, ram: '' })
    await answerCallback(query.id)
    await showRam()
    return true
  }

  if (action === 'm') {
    const ram = String(parts[3] || '').toLowerCase()
    if (!RAM_CONFIG[ram]) {
      await answerCallback(query.id, 'RAM tidak valid.', true)
      return true
    }
    const fresh = updateFlow(token, { ram })
    if (!fresh?.egg) {
      await answerCallback(query.id, 'Pilih Egg terlebih dahulu.', true)
      return true
    }
    await answerCallback(query.id)
    if (query.inline_message_id) {
      await editInline(query.inline_message_id, `
<h2>${premiumEmoji('admin')} KONFIRMASI PEMBUATAN</h2>
<table bordered striped>
<tr><th>${premiumEmoji('module')} Server</th><td><code>${esc(fresh.name)}</code></td></tr>
<tr><th>${premiumEmoji('rocket')} Platform</th><td><b>${esc(fresh.egg.toUpperCase())}</b></td></tr>
<tr><th>${premiumEmoji('chart')} RAM</th><td><b>${esc(ram.toUpperCase())}</b></td></tr>
<tr><th>${premiumEmoji('user')} Target</th><td>${mention(fresh.target)}</td></tr>
<tr><th>${premiumEmoji('lock')} Panel</th><td><b>${hideDomain()}</b></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Lanjutkan untuk membuat user + server Pterodactyl.</blockquote>`, confirmButtons(token)).catch(() => {})
    }
    return true
  }

  if (action === 'c') {
    const decision = String(parts[3] || '').toLowerCase()
    if (decision !== 'yes') {
      state.flows.delete(token)
      await answerCallback(query.id, 'Dibatalkan.')
      if (query.inline_message_id) {
        await editInline(query.inline_message_id, `
<h2>${premiumEmoji('cancel')} CREATE DIBATALKAN</h2>
<blockquote>${premiumEmoji('info')} Tidak ada server yang dibuat.</blockquote>`).catch(() => {})
      }
      return true
    }

    const fresh = getFlow(token)
    if (!fresh?.egg || !fresh?.ram) {
      await answerCallback(query.id, 'Data flow belum lengkap.', true)
      return true
    }

    await answerCallback(query.id, 'Membuat server...')
    if (query.inline_message_id) {
      await editInline(query.inline_message_id, `
<h2>${premiumEmoji('refresh')} MEMBUAT SERVER</h2>
<table bordered striped>
<tr><th>${premiumEmoji('module')} Server</th><td><code>${esc(fresh.name)}</code></td></tr>
<tr><th>${premiumEmoji('rocket')} Platform</th><td><b>${esc(fresh.egg.toUpperCase())}</b></td></tr>
<tr><th>${premiumEmoji('chart')} RAM</th><td><b>${esc(fresh.ram.toUpperCase())}</b></td></tr>
<tr><th>${premiumEmoji('status')} Status</th><td><b>PROCESSING...</b></td></tr>
<tr><th>${premiumEmoji('lock')} Domain</th><td><b>${hideDomain()}</b></td></tr>
</table>`).catch(() => {})
    }

    try {
      const result = await createServerForOwner(fresh.ownerId, fresh)
      state.flows.delete(token)
      clearPanelCache(fresh.ownerId)

      let dmOk = true
      try {
        const dmHtml = `
<h2>${premiumEmoji('admin')} CPANEL BERHASIL DIBUAT</h2>
<table bordered striped>
<tr><th>${premiumEmoji('check')} Status</th><td><b>SERVER PANEL AKTIF</b></td></tr>
<tr><th>${premiumEmoji('module')} Server</th><td><code>${esc(fresh.name)}</code></td></tr>
<tr><th>${premiumEmoji('rocket')} Platform</th><td><b>${esc(EGG_CONFIG[fresh.egg].name)}</b></td></tr>
<tr><th>${premiumEmoji('chart')} RAM</th><td><b>${esc(fresh.ram.toUpperCase())}</b></td></tr>
<tr><th>${premiumEmoji('user')} Username</th><td><code>${esc(result.username)}</code></td></tr>
<tr><th>${premiumEmoji('lock')} Password</th><td><code>${esc(result.password)}</code></td></tr>
<tr><th>${premiumEmoji('link')} Domain</th><td><b>*** PRIVATE ***</b></td></tr>
</table>
<blockquote>${premiumEmoji('shield')} Gunakan tombol COPY untuk credential dan LOGIN DASHBOARD PANEL untuk membuka panel.</blockquote>`
        await sendPrivateRich(fresh.ownerId, runtime, fresh.target, dmHtml, {
          title: 'CPanel Credential',
          description: `${fresh.name} • ${result.username}`,
          replyMarkup: credentialButtons(result.username, result.password, result.panelDomain)
        })
      } catch (error) {
        dmOk = false
        console.warn('[CPANEL DM]', errText(error))
      }

      if (query.inline_message_id) {
        await editInline(query.inline_message_id, `
<h2>${premiumEmoji('check')} SERVER PANEL SUKSES</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Target</th><td>${mention(fresh.target)}</td></tr>
<tr><th>${premiumEmoji('module')} Server</th><td><code>${esc(fresh.name)}</code></td></tr>
<tr><th>${premiumEmoji('rocket')} Egg</th><td><b>${esc(EGG_CONFIG[fresh.egg].name)}</b></td></tr>
<tr><th>${premiumEmoji('chart')} RAM</th><td><b>${esc(fresh.ram.toUpperCase())}</b></td></tr>
<tr><th>${premiumEmoji('link')} Panel</th><td>${premiumEmoji('lock')} <b>${hideDomain()}</b></td></tr>
<tr><th>${premiumEmoji(dmOk ? 'check' : 'warning')} Credential</th><td><b>${dmOk ? 'TERKIRIM KE PRIVATE CHAT + BUTTON' : 'GAGAL DIKIRIM KE DM'}</b></td></tr>
</table>
<blockquote>${premiumEmoji('sparkle')} Domain, username, dan password tidak dibocorkan ke group.</blockquote>`).catch(() => {})
      }
    } catch (error) {
      state.flows.delete(token)
      if (query.inline_message_id) {
        await editInline(query.inline_message_id, `
<h2>${premiumEmoji('cancel')} GAGAL CREATE PANEL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('module')} Server</th><td><code>${esc(fresh.name)}</code></td></tr>
<tr><th>${premiumEmoji('warning')} Error</th><td><code>${esc(errText(error))}</code></td></tr>
</table>
<blockquote>${premiumEmoji('info')} Jika user Pterodactyl sempat dibuat tetapi server gagal, module mencoba membersihkan user orphan otomatis.</blockquote>`).catch(() => {})
      }
    }
    return true
  }

  return false
}

async function handleAdminCallback(parts, query) {
  const token = parts[2]
  const decision = String(parts[3] || '').toLowerCase()
  const flow = getFlow(token)
  if (!flow || flow.kind !== 'cadmin') {
    await answerCallback(query.id, 'Sesi cadmin expired. Jalankan cadmin lagi.', true)
    return true
  }

  if (Number(query.from?.id) !== Number(flow.actorId)) {
    await answerCallback(query.id, 'Button ini bukan milik kamu.', true)
    return true
  }

  const actor = actorAccess(flow.ownerId, flow.actorId)
  if (!canCreateAdminUser(actor)) {
    await answerCallback(query.id, 'Role kamu tidak boleh membuat admin panel.', true)
    return true
  }

  if (decision === 'back') {
    await answerCallback(query.id)
    if (query.inline_message_id) {
      await editInline(query.inline_message_id, `
<h2>${premiumEmoji('admin')} KONFIRMASI ADMIN PANEL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('user')} Pembuat</th><td>${mention(flow.actor || { id: flow.actorId, displayName: actor.title })}</td></tr>
<tr><th>${premiumEmoji('tag')} Penerima</th><td>${mention(flow.target)}</td></tr>
<tr><th>${premiumEmoji('admin')} Username</th><td><code>${esc(flow.name)}</code></td></tr>
<tr><th>${premiumEmoji('star')} Title</th><td><b>${esc(actor.title)}</b></td></tr>
<tr><th>${premiumEmoji('lock')} Domain</th><td><b>${hideDomain()}</b></td></tr>
</table>`, adminConfirmButtons(token)).catch(() => {})
    }
    return true
  }

  if (decision !== 'yes') {
    state.flows.delete(token)
    await answerCallback(query.id, 'CAdmin dibatalkan.')
    if (query.inline_message_id) {
      await editInline(query.inline_message_id, `
<h2>${premiumEmoji('cancel')} CADMIN DIBATALKAN</h2>
<blockquote>${premiumEmoji('info')} Tidak ada user root admin yang dibuat.</blockquote>`).catch(() => {})
    }
    return true
  }

  const runtime = state.manager?.get?.(flow.ownerId)
  if (!runtime?.client) {
    await answerCallback(query.id, 'Userbot sedang offline.', true)
    return true
  }

  await answerCallback(query.id, 'Membuat root admin...')
  if (query.inline_message_id) {
    await editInline(query.inline_message_id, `
<h2>${premiumEmoji('refresh')} MEMBUAT ADMIN PANEL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('admin')} Username</th><td><code>${esc(flow.name)}</code></td></tr>
<tr><th>${premiumEmoji('tag')} Penerima</th><td>${mention(flow.target)}</td></tr>
<tr><th>${premiumEmoji('status')} Status</th><td><b>PROCESSING...</b></td></tr>
<tr><th>${premiumEmoji('lock')} Domain</th><td><b>${hideDomain()}</b></td></tr>
</table>`).catch(() => {})
  }

  try {
    const result = await createAdminForOwner(flow.ownerId, flow.name)
    state.flows.delete(token)

    let dmOk = true
    try {
      await sendPrivateRich(flow.ownerId, runtime, flow.target, `
<h2>${premiumEmoji('admin')} ROOT ADMIN PANEL BERHASIL</h2>
<table bordered striped>
<tr><th>${premiumEmoji('check')} Status</th><td><b>ROOT ADMIN AKTIF</b></td></tr>
<tr><th>${premiumEmoji('user')} Username</th><td><code>${esc(result.username)}</code></td></tr>
<tr><th>${premiumEmoji('lock')} Password</th><td><code>${esc(result.password)}</code></td></tr>
<tr><th>${premiumEmoji('star')} Level</th><td><b>PTERODACTYL ADMIN</b></td></tr>
<tr><th>${premiumEmoji('link')} Domain</th><td><b>*** PRIVATE ***</b></td></tr>
</table>
<blockquote>${premiumEmoji('shield')} Gunakan tombol COPY USERNAME, COPY PASSWORD, dan LOGIN DASHBOARD PANEL.</blockquote>`, {
        title: 'Root Admin Pterodactyl',
        description: `${result.username} • ROOT ADMIN`,
        replyMarkup: credentialButtons(result.username, result.password, result.panelDomain)
      })
    } catch (error) {
      dmOk = false
      console.warn('[CADMIN DM]', errText(error))
    }

    if (query.inline_message_id) {
      await editInline(query.inline_message_id, `
<h2>${premiumEmoji('check')} ADMIN PANEL SUKSES</h2>
<table bordered striped>
<tr><th>${premiumEmoji('tag')} Penerima</th><td>${mention(flow.target)}</td></tr>
<tr><th>${premiumEmoji('admin')} Username</th><td><code>${esc(result.username)}</code></td></tr>
<tr><th>${premiumEmoji('star')} Akses</th><td><b>ROOT ADMIN</b></td></tr>
<tr><th>${premiumEmoji('link')} Panel</th><td>${premiumEmoji('lock')} <b>${hideDomain()}</b></td></tr>
<tr><th>${premiumEmoji(dmOk ? 'check' : 'warning')} Credential</th><td><b>${dmOk ? 'TERKIRIM KE PRIVATE CHAT + BUTTON' : 'GAGAL DIKIRIM KE DM'}</b></td></tr>
</table>`).catch(() => {})
    }
  } catch (error) {
    state.flows.delete(token)
    if (query.inline_message_id) {
      await editInline(query.inline_message_id, `
<h2>${premiumEmoji('cancel')} CADMIN GAGAL</h2>
<blockquote>${premiumEmoji('warning')} <code>${esc(errText(error))}</code></blockquote>`).catch(() => {})
    }
  }
  return true
}

async function handlePageCallback(kind, parts, query) {
  const ownerId = Number(parts[2] || 0)
  const actorId = Number(parts[3] || 0)
  const page = Number(parts[4] || 0)
  const clicker = Number(query.from?.id || 0)

  if (!ownerId || !actorId || clicker !== actorId) {
    await answerCallback(query.id, 'Button ini bukan milik kamu.', true)
    return true
  }

  const view = kind === 'ls'
    ? await renderServerList(ownerId, actorId, page)
    : await renderUserList(ownerId, actorId, page)

  if (view.denied) {
    await answerCallback(query.id, 'Role CPanel tidak aktif.', true)
    return true
  }

  await answerCallback(query.id)
  if (query.inline_message_id) {
    await editInline(query.inline_message_id, view.html, view.replyMarkup).catch(() => {})
  }
  return true
}

async function handleBotCallback(update) {
  const query = update?.callback_query
  const data = String(query?.data || '')
  if (!data.startsWith('cp:')) return false

  const parts = data.split(':')
  const action = parts[1]

  try {
    if (action === 'r') return handleRoleCallback(parts, query)
    if (action === 'rb') return handleRoleBack(parts, query)
    if (action === 'rx') return handleRoleCancel(parts, query)
    if (['e', 'm', 'c', 'x', 'b'].includes(action)) return handleCreateCallback(action, parts, query)
    if (action === 'a') return handleAdminCallback(parts, query)
    if (action === 'ls' || action === 'lu') return handlePageCallback(action, parts, query)

    await answerCallback(query.id, 'Aksi CPanel tidak dikenal.', true)
    return true
  } catch (error) {
    console.error('[CPANEL CALLBACK]', error)
    await answerCallback(query.id, errText(error).slice(0, 180), true)
    return true
  }
}

function installPatches() {
  if (!UserbotManager.prototype[MANAGER_PATCH_KEY]) {
    const originalStartOne = UserbotManager.prototype.startOne
    const originalReconnect = UserbotManager.prototype.reconnectSavedUsers

    UserbotManager.prototype.startOne = async function (...args) {
      const runtime = await originalStartOne.apply(this, args)
      state.manager = this
      await globalThis[STATE_KEY]?.api?.attachRuntime?.(this, runtime)
      return runtime
    }

    UserbotManager.prototype.reconnectSavedUsers = async function (...args) {
      const result = await originalReconnect.apply(this, args)
      state.manager = this
      await globalThis[STATE_KEY]?.api?.attachAll?.(this)
      return result
    }

    Object.defineProperty(UserbotManager.prototype, MANAGER_PATCH_KEY, {
      value: true,
      configurable: false,
      enumerable: false,
      writable: false
    })
  }

  if (!Bot.prototype[BOT_PATCH_KEY]) {
    const originalHandleUpdate = Bot.prototype.handleUpdate

    Bot.prototype.handleUpdate = async function (update, ...args) {
      const data = String(update?.callback_query?.data || '')
      if (data.startsWith('cp:')) {
        try {
          const handled = await globalThis[STATE_KEY]?.api?.handleBotCallback?.(update)
          if (handled) return
        } catch (error) {
          console.error('[CPANEL BOT PATCH]', error)
        }
      }
      return originalHandleUpdate.call(this, update, ...args)
    }

    Object.defineProperty(Bot.prototype, BOT_PATCH_KEY, {
      value: true,
      configurable: false,
      enumerable: false,
      writable: false
    })
  }
}

state.api = {
  handleIncoming,
  handleBotCallback,
  attachRuntime,
  attachAll
}
installPatches()

export default function register({ registry }) {
  registry.register(['cpanel', 'create'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    primary: 'cpanel',
    description: 'Create server Pterodactyl untuk diri sendiri / target dengan role CPanel.',
    usage: '{prefix}cpanel <namaserver> [@username|ID|reply]',
    emoji: 'admin'
  })

  registry.register(['setpanel'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    description: 'Set/update panel Pterodactyl tanpa data double.',
    usage: '{prefix}setpanel domain|PLTA|PLTC|location',
    emoji: 'settings'
  })

  registry.register(['listserver'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    description: 'List TOTAL semua server dari Application API Pterodactyl dengan pagination.',
    usage: '{prefix}listserver [page]',
    emoji: 'module'
  })

  registry.register(['listuser'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    description: 'List TOTAL semua user Pterodactyl dengan pagination.',
    usage: '{prefix}listuser [page]',
    emoji: 'group'
  })

  registry.register(['delserver'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    description: 'Hapus server lalu user Pterodactyl.',
    usage: '{prefix}delserver <namaserver>',
    emoji: 'cancel'
  })

  registry.register(['delserveroff'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    description: 'Hapus server offline/stopped tanpa menyentuh server running.',
    usage: '{prefix}delserveroff',
    emoji: 'status'
  })

  registry.register(['cadmin'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    description: 'Create user ROOT ADMIN Pterodactyl untuk CEO/TANGAN KANAN/DEVELOPER.',
    usage: '{prefix}cadmin <nama> [@username|ID|reply]',
    emoji: 'admin'
  })

  registry.register(['addrole'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    description: 'Tambah role CPanel via reply/tag/ID dengan tombol premium.',
    usage: '{prefix}addrole [@username|ID] atau reply',
    emoji: 'star'
  })

  registry.register(['delrole'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    description: 'Hapus role CPanel via reply/tag/ID.',
    usage: '{prefix}delrole [@username|ID] atau reply',
    emoji: 'cancel'
  })

  registry.register(['cektitle'], async (cmdCtx) => {
    const actor = normalizeTelegramUser(cmdCtx.self)
    return dispatchCommand({ ...cmdCtx, actor })
  }, {
    description: 'Cek title/role CPanel.',
    usage: '{prefix}cektitle',
    emoji: 'admin'
  })
}
