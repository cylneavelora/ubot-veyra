import { promises as fs } from 'node:fs'
import path from 'node:path'

export const meta = {
  title: 'CLONE PROFIL',
  description: 'CLONE PROFIL: auto-backup, pasang foto target, salin bio target, getpp, lock, dan restore otomatis.',
  usage: '{prefix}clone [@user|id|reply] • {prefix}getpp [@user|id|reply] • {prefix}kembali',
  category: 'Profile',
  emoji: 'premium',
  aliases: ['clonepreview', 'pp', 'restoreprofile']
}

const DATA_DIR = path.resolve(
  process.cwd(),
  'data',
  'profile-tools'
)

const UPLOAD_TIMEOUT_MS = Math.max(
  15000,
  Number(process.env.PROFILE_TOOLS_UPLOAD_TIMEOUT_MS || 45000)
)

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function safeText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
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
    .replace(/<!doctype[\s\S]*/gi, '')
    .replace(/<html[\s\S]*/gi, '')
    .slice(0, 180)
}


async function notifyRich(
  rich,
  text,
  {
    title = 'CLONE PROFIL',
    icon = 'premium',
    description = ''
  } = {}
) {
  return rich.reply(`
<h2>${rich.emoji(icon)} ${esc(title)}</h2>
<blockquote><b>${esc(text)}</b></blockquote>`, {
    title,
    description:
      description || text
  })
}

function profilePaths(userId) {
  const key = String(userId)
  return {
    json: path.join(DATA_DIR, `${key}.json`),
    photo: path.join(DATA_DIR, `${key}.photo`)
  }
}

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, {
    recursive: true
  })
}

async function atomicJson(file, data) {
  await ensureDataDir()
  const tmp = `${file}.tmp`
  await fs.writeFile(
    tmp,
    JSON.stringify(data, null, 2),
    'utf8'
  )
  await fs.rename(tmp, file)
}

async function readState(self) {
  const { json } = profilePaths(self.id)

  try {
    const parsed = JSON.parse(
      await fs.readFile(json, 'utf8')
    )

    return parsed &&
      typeof parsed === 'object'
        ? parsed
        : null
  } catch {
    return null
  }
}

async function writeState(self, state) {
  const { json } = profilePaths(self.id)
  await atomicJson(json, state)
}

async function replyTarget(client, msg) {
  try {
    const replied =
      await client.getReplyTo(msg)

    if (!replied) return null

    if (replied.sender?.id) {
      return replied.sender
    }

    if (replied.senderId) {
      return await client.getUser(
        replied.senderId
      )
    }

    return null
  } catch {
    return null
  }
}

async function resolveTarget(
  client,
  msg,
  self,
  rawArgs
) {
  const replied =
    await replyTarget(
      client,
      msg
    )

  if (replied?.id) {
    return replied
  }

  const raw =
    String(rawArgs || '').trim()

  if (!raw) {
    throw new Error(
      'TARGET_REQUIRED'
    )
  }

  const value =
    /^-?\d+$/.test(raw)
      ? Number(raw)
      : raw.replace(/^@/, '')

  try {
    return await client.getUser(
      value
    )
  } catch {
    if (
      typeof value === 'string'
    ) {
      return client.getUser(
        `@${value}`
      )
    }

    throw new Error(
      'USER_NOT_FOUND'
    )
  }
}

async function getFullTarget(
  client,
  target
) {
  const candidates = [
    target?.inputPeer,
    target?.username
      ? `@${target.username}`
      : null,
    target?.id
  ].filter(Boolean)

  for (
    const candidate
    of candidates
  ) {
    try {
      const full =
        await client.getFullUser(
          candidate
        )

      if (full?.id) {
        return full
      }
    } catch {}
  }

  return target
}

async function downloadProfilePhoto(
  client,
  user
) {
  const photo =
    user?.fullPhoto ||
    user?.photo ||
    null

  if (!photo) {
    return null
  }

  try {
    const bytes =
      await client.downloadAsBuffer(
        photo
      )

    const buffer =
      Buffer.from(bytes)

    return buffer.length
      ? buffer
      : null
  } catch {
    return null
  }
}

async function uploadCatbox(buffer) {
  const form =
    new FormData()

  form.append(
    'reqtype',
    'fileupload'
  )

  form.append(
    'fileToUpload',
    new Blob(
      [buffer],
      {
        type:
          'image/jpeg'
      }
    ),
    `profile_${Date.now()}.jpg`
  )

  const response =
    await fetch(
      'https://catbox.moe/user/api.php',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 CelineProfileTools/2.0'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `CATBOX_HTTP_${response.status}`
    )
  }

  const url =
    String(
      await response.text()
    ).trim()

  if (
    !/^https?:\/\//i.test(url)
  ) {
    throw new Error(
      'CATBOX_URL_INVALID'
    )
  }

  return url
}

async function uploadTelegraph(buffer) {
  const form =
    new FormData()

  form.append(
    'file',
    new Blob(
      [buffer],
      {
        type:
          'image/jpeg'
      }
    ),
    `profile_${Date.now()}.jpg`
  )

  const response =
    await fetch(
      'https://telegra.ph/upload',
      {
        method: 'POST',
        body: form,
        signal:
          AbortSignal.timeout(
            UPLOAD_TIMEOUT_MS
          ),
        headers: {
          'User-Agent':
            'Mozilla/5.0 CelineProfileTools/2.0'
        }
      }
    )

  if (!response.ok) {
    throw new Error(
      `TELEGRAPH_HTTP_${response.status}`
    )
  }

  const json =
    await response.json()

  const src =
    String(
      json?.[0]?.src || ''
    ).trim()

  if (!src) {
    throw new Error(
      'TELEGRAPH_URL_INVALID'
    )
  }

  return src.startsWith('http')
    ? src
    : `https://telegra.ph${src}`
}

async function uploadProfilePhoto(buffer) {
  if (!buffer?.length) return ''

  try {
    return await uploadCatbox(buffer)
  } catch {}

  try {
    return await uploadTelegraph(buffer)
  } catch {}

  return ''
}

function displayName(user = {}) {
  return [
    user?.firstName,
    user?.lastName
  ]
    .filter(Boolean)
    .join(' ')
    .trim() ||
    user?.username ||
    String(user?.id || '-')
}

async function backupOwnProfile(
  client,
  self
) {
  const me =
    await getFullTarget(
      client,
      self
    )

  const paths =
    profilePaths(
      self.id
    )

  const photo =
    await downloadProfilePhoto(
      client,
      me
    )

  await ensureDataDir()

  if (photo?.length) {
    await fs.writeFile(
      paths.photo,
      photo
    )
  } else {
    await fs.unlink(
      paths.photo
    ).catch(() => {})
  }

  const state = {
    version: 2,
    userId:
      Number(self.id),
    backup: {
      firstName:
        String(
          me?.firstName || ''
        ),
      lastName:
        String(
          me?.lastName || ''
        ),
      bio:
        String(
          me?.bio || ''
        ),
      username:
        String(
          me?.username || ''
        ),
      hadPhoto:
        Boolean(photo?.length),
      savedAt:
        new Date()
          .toISOString()
    },
    activeClone:
      null
  }

  await writeState(
    self,
    state
  )

  return state
}

async function ensureAutoBackup(
  client,
  self
) {
  const current =
    await readState(self)

  if (current?.activeClone) {
    return current
  }

  // Selalu backup ulang ketika memulai clone baru,
  // sehingga yang disimpan adalah profil default/terkini
  // tepat sebelum mode clone aktif.
  return backupOwnProfile(
    client,
    self
  )
}

async function markCloneActive(
  self,
  state,
  target
) {
  const next = {
    ...state,
    activeClone: {
      targetId:
        Number(target?.id || 0),
      targetUsername:
        String(
          target?.username || ''
        ),
      targetName:
        displayName(target),
      startedAt:
        new Date()
          .toISOString()
    }
  }

  await writeState(
    self,
    next
  )

  return next
}

async function loadBackup(
  self
) {
  const state =
    await readState(self)

  if (!state?.backup) {
    throw new Error(
      'PROFILE_BACKUP_NOT_FOUND'
    )
  }

  const paths =
    profilePaths(
      self.id
    )

  let photo = null

  if (
    state.backup.hadPhoto
  ) {
    try {
      photo =
        await fs.readFile(
          paths.photo
        )
    } catch {
      throw new Error(
        'PROFILE_BACKUP_PHOTO_MISSING'
      )
    }
  }

  return {
    state,
    photo
  }
}

async function deleteCurrentPhoto(client) {
  if (
    typeof client?.iterProfilePhotos !==
    'function'
  ) {
    return false
  }

  try {
    for await (
      const photo
      of client.iterProfilePhotos(
        'me',
        {
          limit: 1
        }
      )
    ) {
      await client.deleteProfilePhotos(
        photo
      )

      return true
    }
  } catch {}

  return false
}

async function restoreOwnProfile(
  client,
  self
) {
  const {
    state,
    photo
  } =
    await loadBackup(
      self
    )

  const backup =
    state.backup

  await client.updateProfile({
    firstName:
      String(
        backup.firstName || ''
      ),
    lastName:
      String(
        backup.lastName || ''
      ),
    bio:
      String(
        backup.bio || ''
      )
  })

  await deleteCurrentPhoto(
    client
  )

  if (
    backup.hadPhoto &&
    photo?.length
  ) {
    await client.setMyProfilePhoto({
      type: 'photo',
      media: photo
    })
  }

  const next = {
    ...state,
    activeClone: null,
    restoredAt:
      new Date()
        .toISOString()
  }

  await writeState(
    self,
    next
  )

  return backup
}

function clonePreviewHtml(
  rich,
  target,
  photoUrl
) {
  const name =
    displayName(target)

  const username =
    target?.username
      ? `@${target.username}`
      : '-'

  const bio =
    safeText(
      target?.bio
    )

  return `
${photoUrl
  ? `<figure>
<img src="${esc(photoUrl)}"/>
<figcaption>${rich.emoji('image')} <b>${esc(name)}</b> • TARGET PROFILE PHOTO</figcaption>
</figure>`
  : ''}

<h2>${rich.emoji('premium')} CLONE PREVIEW AKTIF</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Target</th>
  <td><b>${esc(name)}</b></td>
</tr>
<tr>
  <th>${rich.emoji('code')} Username</th>
  <td><code>${esc(username)}</code></td>
</tr>
<tr>
  <th>${rich.emoji('database')} ID</th>
  <td><code>${esc(target?.id ?? '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('info')} Bio</th>
  <td>${esc(bio)}</td>
</tr>
<tr>
  <th>${rich.emoji('status')} Lock</th>
  <td><b>AKTIF</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Profil userbot sudah otomatis dibackup sebelum mode ini aktif. Jalankan <code>kembali</code> sebelum memilih target lain.</blockquote>`
}

function lockedHtml(
  rich,
  state
) {
  const active =
    state?.activeClone || {}

  return `
<h2>${rich.emoji('lock')} CLONE MASIH AKTIF</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Target</th>
  <td><b>${esc(active.targetName || '-')}</b></td>
</tr>
<tr>
  <th>${rich.emoji('code')} Username</th>
  <td><code>${esc(active.targetUsername ? `@${active.targetUsername}` : '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>WAJIB KEMBALI DULU</b></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Ketik <code>kembali</code> untuk restore profil yang tersimpan, baru setelah itu target lain bisa dipilih.</blockquote>`
}

function getppHtml(
  rich,
  target,
  photoUrl
) {
  const name =
    displayName(target)

  return `
<figure>
<img src="${esc(photoUrl)}"/>
<figcaption>${rich.emoji('premium')} <b>${esc(name)}</b> • PROFILE PHOTO</figcaption>
</figure>

<h2>${rich.emoji('image')} GET PROFILE PHOTO</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} User</th>
  <td><b>${esc(name)}</b></td>
</tr>
<tr>
  <th>${rich.emoji('database')} ID</th>
  <td><code>${esc(target?.id ?? '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Status</th>
  <td><b>SUCCESS</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} Foto profil target berhasil diambil.</blockquote>`
}

function restoreHtml(
  rich,
  backup
) {
  const name = [
    backup.firstName,
    backup.lastName
  ]
    .filter(Boolean)
    .join(' ')
    .trim() || '-'

  return `
<h2>${rich.emoji('success')} PROFILE DIKEMBALIKAN</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Nama</th>
  <td><b>${esc(name)}</b></td>
</tr>
<tr>
  <th>${rich.emoji('info')} Bio</th>
  <td>${esc(safeText(backup.bio))}</td>
</tr>
<tr>
  <th>${rich.emoji('image')} Foto</th>
  <td><b>${backup.hadPhoto ? 'DIRESTORE' : 'DIKOSONGKAN'}</b></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Clone Lock</th>
  <td><b>NONAKTIF</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} 📑 Berhasil mengembalikan akun Anda! Sekarang <code>clone</code> bisa dipakai lagi.</blockquote>`
}

async function handleClone(
  ctx
) {
  const {
    client,
    msg,
    self,
    rawArgs,
    rich
  } = ctx

  const existing =
    await readState(self)

  if (
    existing?.activeClone
  ) {
    return rich.reply(
      lockedHtml(
        rich,
        existing
      ),
      {
        title:
          'CLONE PROFIL MASIH AKTIF',
        description:
          'Ketik kembali dulu sebelum clone target lain.'
      }
    )
  }

  await notifyRich(
    rich,
    '⏰ Memproses...',
    {
      title:
        'CLONE PROFIL',
      icon:
        'time'
    }
  )

  const target =
    await resolveTarget(
      client,
      msg,
      self,
      rawArgs
    )

  const full =
    await getFullTarget(
      client,
      target
    )

  // 1) Backup profil userbot sendiri secara otomatis.
  const state =
    await ensureAutoBackup(
      client,
      self
    )

  // 2) Ambil foto profil target.
  const targetPhoto =
    await downloadProfilePhoto(
      client,
      full
    )

  const targetName =
    displayName(full)

    // Nama disalin apa adanya tanpa teks tambahan
  const cloneFirstName =
    String(
      full?.firstName ||
      targetName
    ).trim()
      .slice(0, 64)

  const cloneLastName =
    String(
      full?.lastName || ''
    )
      .slice(0, 64)

  // Bio disalin apa adanya tanpa teks tambahan.
  const cloneBio =
    String(
      full?.bio || ''
    )
      .slice(0, 70)

  let profileChanged = false

  try {
    // 3) Hapus FOTO PROFIL AKTIF userbot sebelum memasang hasil clone.
    // Ini mencegah foto lama + foto clone tampil sebagai dua current-profile changes.
    await deleteCurrentPhoto(
      client
    )

    // 4) Pasang foto target ke userbot jika target memiliki foto.
    if (
      targetPhoto?.length
    ) {
      await client.setMyProfilePhoto({
        type: 'photo',
        media: targetPhoto
      })
    }

    // 5) Ubah nama + bio userbot.
    // Username sengaja tidak disentuh.
    await client.updateProfile({
      firstName:
        cloneFirstName,
      lastName:
        cloneLastName,
      bio:
        cloneBio
    })

    profileChanged = true

    await markCloneActive(
      self,
      state,
      full
    )
  } catch (error) {
    // Jangan biarkan akun setengah berubah.
    // Bila stage clone gagal, coba restore backup otomatis.
    if (
      profileChanged ||
      state?.backup
    ) {
      try {
        await restoreOwnProfile(
          client,
          self
        )
      } catch {}
    }

    throw error
  }

  const previewUrl =
    targetPhoto?.length
      ? await uploadProfilePhoto(
          targetPhoto
        )
      : ''

  return rich.reply(`
${previewUrl
  ? `<figure>
<img src="${esc(previewUrl)}"/>
<figcaption>${rich.emoji('image')} <b>${esc(targetName)}</b> • CLONE PROFILE PHOTO</figcaption>
</figure>`
  : ''}

<h2>${rich.emoji('success')} CLONE PROFIL BERHASIL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('user')} Nama Ubot</th>
  <td><b>${esc([cloneFirstName, cloneLastName].filter(Boolean).join(' '))}</b></td>
</tr>
<tr>
  <th>${rich.emoji('info')} Bio</th>
  <td>${esc(cloneBio || '-')}</td>
</tr>
<tr>
  <th>${rich.emoji('image')} Foto Profil</th>
  <td><b>${targetPhoto?.length ? 'TARGET PHOTO TERPASANG' : 'TARGET TIDAK PUNYA FOTO'}</b></td>
</tr>
<tr>
  <th>${rich.emoji('status')} Lock</th>
  <td><b>AKTIF</b></td>
</tr>
</table>

<blockquote>${rich.emoji('sparkle')} 📑 Berhasil mengaktifkan CLONE PROFIL. Ketik <code>kembali</code> untuk mengembalikan identitas asli sebelum clone target lain.</blockquote>`, {
    title:
      `CLONE PROFIL • ${targetName}`,
    description:
      'Foto target terpasang • bio target disalin • backup otomatis aktif',
    ...(previewUrl
      ? {
          thumbnailUrl:
            previewUrl
        }
      : {})
  })
}

async function handleGetPp(
  ctx
) {
  const {
    client,
    msg,
    self,
    rawArgs,
    rich
  } = ctx

  const target =
    await resolveTarget(
      client,
      msg,
      self,
      rawArgs
    )

  const full =
    await getFullTarget(
      client,
      target
    )

  const photo =
    await downloadProfilePhoto(
      client,
      full
    )

  if (!photo?.length) {
    throw new Error(
      'PROFILE_PHOTO_NOT_FOUND'
    )
  }

  const photoUrl =
    await uploadProfilePhoto(
      photo
    )

  if (!photoUrl) {
    throw new Error(
      'PROFILE_PHOTO_UPLOAD_FAILED'
    )
  }

  return rich.reply(
    getppHtml(
      rich,
      full,
      photoUrl
    ),
    {
      title:
        `Profile Photo • ${displayName(full)}`,
      description:
        'Foto profil target',
      thumbnailUrl:
        photoUrl
    }
  )
}

export async function run(
  ctx
) {
  const {
    client,
    self,
    command,
    rich
  } = ctx

  const cmd =
    String(
      command || ''
    ).toLowerCase()

  try {
    if (
      cmd === 'getpp' ||
      cmd === 'pp'
    ) {
      return await handleGetPp(
        ctx
      )
    }

    if (
      cmd === 'kembali' ||
      cmd === 'restoreprofile'
    ) {
      await notifyRich(
        rich,
        '⏰ Mengembalikan Identitas Asli...',
        {
          title:
            'CLONE PROFIL',
          icon:
            'time'
        }
      )

      const restored =
        await restoreOwnProfile(
          client,
          self
        )

      return rich.reply(
        restoreHtml(
          rich,
          restored
        ),
        {
          title:
            'Profile Restored',
          description:
            'Profil asli sudah dikembalikan.'
        }
      )
    }

    return await handleClone(
      ctx
    )
  } catch (error) {
    console.error(
      '[PROFILE TOOLS ERROR]',
      error
    )

    return rich.reply(`
<h2>${rich.emoji('cancel')} PROFILE TOOLS GAGAL</h2>

<table bordered striped>
<tr>
  <th>${rich.emoji('code')} Command</th>
  <td><code>${esc(cmd || '-')}</code></td>
</tr>
<tr>
  <th>${rich.emoji('warning')} Error</th>
  <td><code>${esc(errText(error))}</code></td>
</tr>
</table>

<blockquote>${rich.emoji('info')} Untuk clone preview, target bisa memakai reply pesan, @username, atau ID. Backup profil sendiri dibuat otomatis sebelum mode clone aktif.</blockquote>`, {
      title:
        'Profile Tools Gagal',
      description:
        errText(error)
    })
  }
}

export default function register({
  registry
}) {
  registry.register(
    [
      'clone',
      'clonepreview',
      'getpp',
      'pp',
      'kembali',
      'restoreprofile'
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
