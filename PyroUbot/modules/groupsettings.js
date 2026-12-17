import { promises as fs } from 'node:fs'
import path from 'node:path'

export const meta = {
  title: 'GROUP SETTINGS',
  description: 'Buka / tutup chat group. Saat ditutup hanya admin yang bisa mengirim pesan.',
  usage: '{prefix}open | {prefix}buka | {prefix}close | {prefix}tutup',
  category: 'Group',
  emoji: 'lock',
  aliases: ['buka', 'close', 'tutup']
}

const DATA_FILE = path.resolve(
  process.cwd(),
  'data',
  'group-settings.json'
)

const STATE_KEY = Symbol.for('celine.group-settings.v1')

if (!globalThis[STATE_KEY]) {
  globalThis[STATE_KEY] = {
    data: null,
    locks: new Map()
  }
}

const runtime = globalThis[STATE_KEY]

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function errText(error) {
  return String(
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[PRIVATE]')
    .slice(0, 180)
}

async function ensureDataDir() {
  await fs.mkdir(
    path.dirname(DATA_FILE),
    { recursive: true }
  )
}

async function loadData() {
  if (runtime.data) {
    return runtime.data
  }

  try {
    const parsed = JSON.parse(
      await fs.readFile(
        DATA_FILE,
        'utf8'
      )
    )

    runtime.data =
      parsed &&
      typeof parsed === 'object'
        ? parsed
        : { groups: {} }
  } catch {
    runtime.data = {
      groups: {}
    }
  }

  runtime.data.groups ??= {}

  return runtime.data
}

async function saveData() {
  await ensureDataDir()

  const tmp =
    `${DATA_FILE}.tmp`

  await fs.writeFile(
    tmp,
    JSON.stringify(
      runtime.data || { groups: {} },
      null,
      2
    ),
    'utf8'
  )

  await fs.rename(
    tmp,
    DATA_FILE
  )
}

async function withChatLock(
  chatId,
  task
) {
  const key = String(chatId)

  while (
    runtime.locks.get(key)
  ) {
    await runtime.locks.get(key)
  }

  let release
  const wait =
    new Promise((resolve) => {
      release = resolve
    })

  runtime.locks.set(
    key,
    wait
  )

  try {
    return await task()
  } finally {
    runtime.locks.delete(key)
    release?.()
  }
}

function isGroupChat(chat = {}) {
  const type = String(
    chat?.chatType ||
    chat?.type ||
    ''
  ).toLowerCase()

  const rawType = String(
    chat?.raw?._ || ''
  ).toLowerCase()

  return Boolean(
    chat?.isGroup === true ||
    chat?.isSupergroup === true ||
    [
      'group',
      'supergroup',
      'gigagroup'
    ].includes(type) ||
    rawType === 'chat' ||
    (
      rawType === 'channel' &&
      (
        chat?.raw?.megagroup === true ||
        chat?.raw?.gigagroup === true
      )
    )
  )
}

function chatTitle(chat = {}) {
  return String(
    chat?.title ||
    chat?.displayName ||
    chat?.raw?.title ||
    'Group'
  )
}

function bannedRights(chat = {}) {
  return (
    chat?.raw?.defaultBannedRights ||
    chat?.defaultBannedRights ||
    {}
  )
}

function cleanRestrictions(
  rights = {}
) {
  const out = {}

  for (
    const [key, value]
    of Object.entries(rights || {})
  ) {
    if (
      key === '_' ||
      key === 'untilDate'
    ) {
      continue
    }

    if (
      typeof value === 'boolean' &&
      value === true
    ) {
      out[key] = true
    }
  }

  return out
}

async function getGroup(
  client,
  msg
) {
  let chat = null

  try {
    chat =
      await client.getChat(
        msg.chat.id
      )
  } catch {
    chat = msg.chat
  }

  if (!isGroupChat(chat)) {
    throw new Error(
      'FITUR_HANYA_UNTUK_GROUP'
    )
  }

  return chat
}

async function refreshChat(
  client,
  chatId,
  fallback
) {
  try {
    return await client.getChat(
      chatId
    )
  } catch {
    return fallback
  }
}

function resultHtml(
  rich,
  chat,
  mode
) {
  const closed =
    mode === 'close'

  return `
<h2>${rich.emoji(closed ? 'lock' : 'success')} GROUP SETTINGS</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('folder')} Group</th>
  <td><b>${esc(chatTitle(chat))}</b></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Mode</th>
  <td><b>${closed ? 'CLOSED' : 'OPEN'}</b></td>
</tr>
<tr>
  <th>${rich.emoji('user')} Member</th>
  <td><b>${closed ? 'TIDAK BISA CHAT' : 'BISA CHAT'}</b></td>
</tr>
<tr>
  <th>${rich.emoji('premium')} Admin</th>
  <td><b>TETAP BISA CHAT</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} ${
    closed
      ? 'Group ditutup. Hanya admin yang tetap dapat mengirim pesan.'
      : 'Group dibuka kembali. Member dapat mengirim pesan seperti semula.'
  }</blockquote>`
}

function errorHtml(
  rich,
  command,
  error
) {
  return `
<h2>${rich.emoji('cancel')} GROUP SETTINGS GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(command)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Fitur ini hanya untuk group. Akun userbot juga harus menjadi admin dan memiliki izin mengubah permission group.</blockquote>`
}

async function closeGroup({
  client,
  msg,
  chat
}) {
  const data =
    await loadData()

  const key =
    String(msg.chat.id)

  const current =
    cleanRestrictions(
      bannedRights(chat)
    )

  // Simpan permission sebelum group ditutup,
  // agar .open bisa mengembalikan keadaan sebelumnya.
  data.groups[key] = {
    savedRestrictions:
      current,
    closed: true,
    updatedAt:
      new Date().toISOString()
  }

  await saveData()

  const closedRights = {
    ...current,
    // mtcute memakai "restrictions":
    // true = hak tersebut DILARANG.
    // Ini membuat member biasa tidak bisa mengirim pesan,
    // sementara admin Telegram tetap dapat chat.
    sendMessages: true
  }

  await client.setChatDefaultPermissions(
    msg.chat.id,
    closedRights
  )

  return true
}

async function openGroup({
  client,
  msg,
  chat
}) {
  const data =
    await loadData()

  const key =
    String(msg.chat.id)

  const saved =
    data.groups?.[key]
      ?.savedRestrictions

  let openRights

  if (
    saved &&
    typeof saved === 'object'
  ) {
    // Restore permission yang ada sebelum .close.
    openRights =
      cleanRestrictions(saved)
  } else {
    // Kalau tidak ada snapshot (mis. file state hilang),
    // cukup angkat larangan sendMessages dan pertahankan
    // restriction lain milik group.
    openRights =
      cleanRestrictions(
        bannedRights(chat)
      )

    delete openRights.sendMessages
  }

  await client.setChatDefaultPermissions(
    msg.chat.id,
    openRights
  )

  if (data.groups?.[key]) {
    data.groups[key] = {
      ...data.groups[key],
      closed: false,
      updatedAt:
        new Date().toISOString()
    }

    await saveData()
  }

  return true
}

export async function run({
  client,
  msg,
  command,
  rich
}) {
  const cmd =
    String(
      command || ''
    ).toLowerCase()

  const mode =
    cmd === 'open' ||
    cmd === 'buka'
      ? 'open'
      : 'close'

  try {
    return await withChatLock(
      msg.chat.id,
      async () => {
        const chat =
          await getGroup(
            client,
            msg
          )

        if (
          mode === 'close'
        ) {
          await closeGroup({
            client,
            msg,
            chat
          })
        } else {
          await openGroup({
            client,
            msg,
            chat
          })
        }

        const freshChat =
          await refreshChat(
            client,
            msg.chat.id,
            chat
          )

        return rich.reply(
          resultHtml(
            rich,
            freshChat,
            mode
          ),
          {
            title:
              'GROUP SETTINGS',
            description:
              mode === 'close'
                ? 'Group ditutup • hanya admin yang bisa chat'
                : 'Group dibuka • member bisa chat kembali'
          }
        )
      }
    )
  } catch (error) {
    console.error(
      '[GROUP SETTINGS]',
      error
    )

    return rich.reply(
      errorHtml(
        rich,
        cmd,
        error
      ),
      {
        title:
          'GROUP SETTINGS',
        description:
          errText(error)
      }
    )
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'open',
      'buka',
      'close',
      'tutup'
    ],
    run,
    {
      description:
        meta.description,
      usage:
        meta.usage,
      category:
        meta.category,
      emoji:
        meta.emoji
    }
  )
}
