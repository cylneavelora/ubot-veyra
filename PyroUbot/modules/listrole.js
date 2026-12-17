export const meta = {
  title: 'LIST ROLE / CEK ROLE',
  description: 'Lihat urutan role userbot dan cek role user lewat reply.',
  usage: '{prefix}listrole | {prefix}cekrole (reply user)',
  category: 'Role',
  emoji: 'premium',
  aliases: ['cekrole']
}

const ROLES = Object.freeze([
  { key: 'premium', title: 'PREMIUM', alias: 'PREM', emoji: 'premium' },
  { key: 'seller', title: 'RESELLER', alias: 'SELES', emoji: 'shop' },
  { key: 'admin', title: 'ADMIN', alias: 'ADMIN', emoji: 'admin' },
  { key: 'owner', title: 'OWNER', alias: 'OWNER', emoji: 'star' },
  { key: 'developer', title: 'DEVELOPER', alias: 'DEV', emoji: 'module' }
])

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function safeEmoji(rich, name = 'premium') {
  try {
    if (rich && typeof rich.emoji === 'function') return rich.emoji(name)
  } catch {}
  const fallback = {
    premium: '⭐',
    shop: '🛒',
    admin: '🛡️',
    star: '🌟',
    check: '✅',
    shield: '🛡️',
    module: '⚙️',
    user: '👤',
    id: '🆔',
    status: '📡',
    info: 'ℹ️',
    warning: '⚠️',
    cancel: '❌',
    time: '⏰',
    sparkle: '✨'
  }
  return fallback[name] || '✨'
}

function roleTitle(role = '') {
  const key = String(role || '').trim().toLowerCase()
  return ROLES.find((item) => item.key === key)?.title || 'TIDAK ADA ROLE'
}

function listRoleHtml(rich) {
  const rows = ROLES.map((role, index) => `
<tr>
  <th>${safeEmoji(rich, role.emoji)} ${index + 1}</th>
  <td><b>${esc(role.title)}</b></td>
  <td><code>${esc(role.alias)}</code></td>
</tr>`).join('')

  return `
<h2>${safeEmoji(rich, 'premium')} LIST ROLE USERBOT</h2>

<table bordered striped compact>
<tr>
  <th>#</th>
  <th>Role</th>
  <th>Nama Singkat</th>
</tr>
${rows}
</table>

<blockquote>${safeEmoji(rich, 'sparkle')} Urutan di atas dari role <b>TERENDAH</b> sampai <b>TERTINGGI</b>.</blockquote>`.trim()
}

async function getReplyTarget(client, msg) {
  let replied = null

  try {
    replied = await client.getReplyTo(msg)
  } catch {}

  if (!replied) return null

  let sender = null
  try {
    sender = await replied.getCompleteSender()
  } catch {}

  sender ||= replied.sender || null

  const id = Number(
    sender?.id ||
    replied?.sender?.id ||
    0
  )

  if (!id) return null

  const username = String(
    sender?.username ||
    replied?.sender?.username ||
    ''
  ).replace(/^@/, '')

  const displayName = String(
    sender?.displayName ||
    [sender?.firstName, sender?.lastName].filter(Boolean).join(' ') ||
    [sender?.first_name, sender?.last_name].filter(Boolean).join(' ') ||
    username ||
    id
  ).trim()

  return {
    id,
    username,
    displayName
  }
}

async function userbotConnection(manager, userId) {
  const id = Number(userId || 0)
  if (!id || !manager) {
    return {
      connected: false,
      online: false,
      saved: false,
      label: 'TIDAK TERHUBUNG UBOT'
    }
  }

  let online = false
  let saved = false

  try {
    online = Boolean(manager.has?.(id))
  } catch {}

  if (online) {
    saved = true
  } else {
    try {
      saved = Boolean(await manager.isSaved?.(id))
    } catch {}
  }

  if (online) {
    return {
      connected: true,
      online: true,
      saved: true,
      label: 'TERHUBUNG • ONLINE'
    }
  }

  if (saved) {
    return {
      connected: true,
      online: false,
      saved: true,
      label: 'TERHUBUNG • SESSION TERSIMPAN'
    }
  }

  return {
    connected: false,
    online: false,
    saved: false,
    label: 'TIDAK TERHUBUNG UBOT'
  }
}

function formatExpiry(row = {}) {
  if (!row?.active) return '-'
  if (row?.permanent) return 'PERMANEN'

  const expiresAt = Number(row?.expiresAt || 0)
  if (!expiresAt) return 'PERMANEN'

  try {
    return new Date(expiresAt).toLocaleString('id-ID', {
      timeZone: process.env.TZ || 'Asia/Jakarta',
      dateStyle: 'medium',
      timeStyle: 'short'
    })
  } catch {
    return new Date(expiresAt).toISOString()
  }
}

function checkRoleHtml(rich, target, accessInfo, connection) {
  const activeRole = Boolean(accessInfo?.active)
  const title = activeRole
    ? String(accessInfo?.title || roleTitle(accessInfo?.role))
    : 'TIDAK ADA ROLE'

  const username = target.username
    ? `@${esc(target.username)}`
    : '-'

  const combinedStatus = !activeRole && !connection.connected
    ? 'TIDAK ADA ROLE • TIDAK TERHUBUNG UBOT'
    : (!activeRole
        ? 'TIDAK ADA ROLE'
        : (!connection.connected
            ? `${title} • TIDAK TERHUBUNG UBOT`
            : `${title} • ${connection.label}`))

  return `
<h2>${safeEmoji(rich, activeRole ? 'premium' : 'warning')} CEK ROLE USERBOT</h2>

<table bordered striped compact>
<tr>
  <th>${safeEmoji(rich, 'user')} Nama</th>
  <td><b>${esc(target.displayName || target.id)}</b></td>
</tr>
<tr>
  <th>${safeEmoji(rich, 'user')} Username</th>
  <td><b>${username}</b></td>
</tr>
<tr>
  <th>${safeEmoji(rich, 'id')} User ID</th>
  <td><code>${esc(target.id)}</code></td>
</tr>
<tr>
  <th>${safeEmoji(rich, 'star')} Role</th>
  <td><b>${esc(title)}</b></td>
</tr>
<tr>
  <th>${safeEmoji(rich, 'status')} Userbot</th>
  <td><b>${esc(connection.label)}</b></td>
</tr>
<tr>
  <th>${safeEmoji(rich, 'time')} Expired</th>
  <td><b>${esc(formatExpiry(accessInfo))}</b></td>
</tr>
<tr>
  <th>${safeEmoji(rich, activeRole && connection.connected ? 'check' : 'warning')} Status</th>
  <td><b>${esc(combinedStatus)}</b></td>
</tr>
</table>`.trim()
}

function cekRoleUsageHtml(rich, prefix = '.') {
  return `
<h2>${safeEmoji(rich, 'warning')} CEK ROLE</h2>

<table bordered striped compact>
<tr>
  <th>${safeEmoji(rich, 'info')} Cara Pakai</th>
  <td>Reply pesan user lalu ketik <code>${esc(prefix)}cekrole</code></td>
</tr>
</table>

<blockquote>${safeEmoji(rich, 'sparkle')} Sistem akan mengecek role akses dan apakah user tersebut sudah terhubung ke userbot.</blockquote>`.trim()
}

async function sendRich(rich, html, options = {}) {
  if (rich && typeof rich.reply === 'function') {
    return rich.reply(html, options)
  }
  return null
}

export async function runListRole({ rich }) {
  return sendRich(
    rich,
    listRoleHtml(rich),
    {
      title: 'LIST ROLE USERBOT',
      description: 'Urutan role dari terendah sampai tertinggi.'
    }
  )
}

export async function runCekRole({
  client,
  msg,
  manager,
  rich,
  prefix
}) {
  const target = await getReplyTarget(client, msg)

  if (!target) {
    return sendRich(
      rich,
      cekRoleUsageHtml(rich, prefix),
      {
        title: 'CEK ROLE',
        description: 'Reply pesan user yang ingin dicek.'
      }
    )
  }

  let accessInfo = null
  try {
    accessInfo = manager?.access?.get?.(target.id) || null
  } catch {}

  const connection = await userbotConnection(
    manager,
    target.id
  )

  return sendRich(
    rich,
    checkRoleHtml(
      rich,
      target,
      accessInfo,
      connection
    ),
    {
      title: 'CEK ROLE USERBOT',
      description: accessInfo?.active
        ? `${target.displayName} • ${accessInfo.title || roleTitle(accessInfo.role)}`
        : `${target.displayName} • TIDAK ADA ROLE`
    }
  )
}

export default function register({ registry }) {
  registry.register(
    ['listrole'],
    runListRole,
    {
      primary: 'listrole',
      title: 'LIST ROLE',
      description: 'Lihat urutan role userbot dari terendah sampai tertinggi.',
      usage: '{prefix}listrole',
      category: 'Role',
      emoji: 'premium'
    }
  )

  registry.register(
    ['cekrole'],
    runCekRole,
    {
      primary: 'cekrole',
      title: 'CEK ROLE',
      description: 'Reply pesan user untuk melihat role dan status userbot.',
      usage: '{prefix}cekrole (reply user)',
      category: 'Role',
      emoji: 'premium'
    }
  )
}
