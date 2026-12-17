import { displayUser, errText, esc, richNotice, targetUser } from './_richkit.js'

export const meta = {
  title: 'Group Admin',
  description: 'Promote admin/CEO, demote, dan export link group.',
  usage: '{prefix}etmin • {prefix}ceo • {prefix}demote • {prefix}getlink',
  category: 'Group',
  emoji: 'admin'
}

function adminRights(level = 'admin') {
  return {
    changeInfo: level === 'ceo',
    postMessages: false,
    editMessages: false,
    deleteMessages: true,
    banUsers: true,
    inviteUsers: true,
    pinMessages: true,
    addAdmins: level === 'ceo',
    anonymous: false,
    manageCall: true,
    other: true,
    manageTopics: true,
    postStories: false,
    editStories: false,
    deleteStories: false,
    manageDirectMessages: false
  }
}

async function promote(ctx, level) {
  const { client, msg, args, prefix, rich } = ctx
  const user = await targetUser(client, msg, args?.[0] || '')

  if (!user?.id) {
    return richNotice(rich, {
      title: 'TARGET TIDAK DITEMUKAN',
      icon: 'warning',
      rows: [
        ['code', 'Format', `<code>${esc(prefix)}${level === 'ceo' ? 'ceo' : 'etmin'} @username</code>`],
        ['info', 'Alternatif', '<b>Reply pesan user lalu jalankan command.</b>']
      ]
    })
  }

  try {
    await client.editAdminRights({
      chatId: msg.chat.id,
      userId: user.id,
      rank: level === 'ceo' ? 'CEO' : 'Admin',
      rights: adminRights(level)
    })

    return richNotice(rich, {
      title: level === 'ceo' ? 'PROMOTE CEO BERHASIL' : 'PROMOTE ADMIN BERHASIL',
      icon: 'success',
      rows: [
        ['user', 'User', `<b>${esc(displayUser(user))}</b>`],
        ['id', 'ID', `<code>${user.id}</code>`],
        ['admin', 'Rank', `<b>${level === 'ceo' ? 'CEO' : 'ADMIN'}</b>`],
        ['check', 'Status', '<b>AKTIF</b>']
      ],
      quote: 'Hak admin diterapkan melalui mtcute editAdminRights.'
    })
  } catch (error) {
    return richNotice(rich, {
      title: 'PROMOTE GAGAL',
      icon: 'cancel',
      rows: [
        ['user', 'Target', `<b>${esc(displayUser(user))}</b>`],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ],
      quote: 'Pastikan akun userbot adalah admin dan memiliki hak Add Admins.'
    })
  }
}

export default function register({ registry }) {
  registry.register('etmin', (ctx) => promote(ctx, 'admin'), {
    description: 'Promote user menjadi admin.',
    usage: '{prefix}etmin @username atau reply',
    emoji: 'admin'
  })

  registry.register('ceo', (ctx) => promote(ctx, 'ceo'), {
    description: 'Promote user menjadi admin penuh/CEO.',
    usage: '{prefix}ceo @username atau reply',
    emoji: 'crown'
  })

  registry.register('demote', async ({ client, msg, args, prefix, rich, self }) => {
    const user = await targetUser(client, msg, args?.[0] || '')
    if (!user?.id) {
      return richNotice(rich, {
        title: 'TARGET TIDAK DITEMUKAN',
        icon: 'warning',
        rows: [
          ['code', 'Format', `<code>${esc(prefix)}demote @username</code>`]
        ]
      })
    }

    if (Number(user.id) === Number(self.id)) {
      return richNotice(rich, {
        title: 'DEMOTE DITOLAK',
        icon: 'cancel',
        rows: [
          ['warning', 'Alasan', '<b>Tidak bisa demote akun userbot sendiri.</b>']
        ]
      })
    }

    try {
      await client.editAdminRights({
        chatId: msg.chat.id,
        userId: user.id,
        rank: '',
        rights: {}
      })

      return richNotice(rich, {
        title: 'DEMOTE BERHASIL',
        icon: 'success',
        rows: [
          ['user', 'User', `<b>${esc(displayUser(user))}</b>`],
          ['id', 'ID', `<code>${user.id}</code>`],
          ['admin', 'Status', '<b>BUKAN ADMIN</b>']
        ]
      })
    } catch (error) {
      return richNotice(rich, {
        title: 'DEMOTE GAGAL',
        icon: 'cancel',
        rows: [
          ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
        ]
      })
    }
  }, {
    description: 'Mencabut hak admin user.',
    usage: '{prefix}demote @username atau reply',
    emoji: 'cancel'
  })

  registry.register('getlink', async ({ client, msg, rich }) => {
    try {
      const invite = await client.exportInviteLink(msg.chat.id)
      const link = String(invite?.link || invite || '')

      return richNotice(rich, {
        title: 'GROUP INVITE LINK',
        icon: 'link',
        rows: [
          ['link', 'Link', `<code>${esc(link)}</code>`],
          ['check', 'Status', '<b>BERHASIL DIBUAT</b>']
        ],
        quote: 'Primary invite link lama dapat direvoke oleh Telegram saat link baru dibuat.'
      })
    } catch (error) {
      return richNotice(rich, {
        title: 'GET LINK GAGAL',
        icon: 'cancel',
        rows: [
          ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
        ]
      })
    }
  }, {
    description: 'Membuat primary invite link group.',
    usage: '{prefix}getlink',
    emoji: 'link'
  })
}
