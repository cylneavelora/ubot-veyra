import { ELYSIA_TOOLS_LIST, elysiaTool } from './_elysia_tools_core.js'

export const meta = {
  hidden: true,
  title: 'Elysia Tools Aliases',
  description: 'Mendaftarkan alias pendek .<nama> untuk tools Elysia tanpa menimpa command bawaan atau menggandakan entri menu.',
  category: 'Elysia • Info',
  emoji: 'tools'
}

export default function register({ registry }) {
  let added = 0
  for (const name of ELYSIA_TOOLS_LIST) {
    const key = String(name || '').trim().toLowerCase()
    if (!key) continue
    const elyPrimary = 'ely' + key.replace(/[^a-z0-9]+/g, '')
    const baseCmd = registry.get(elyPrimary)
    const variants = key.includes('-') ? [key, key.replace(/-/g, '')] : [key]
    for (const alias of variants) {
      if (registry.get(alias)) continue
      registry.register([alias], async (ctx) => {
        try {
          return await elysiaTool({ ...ctx, command: key, rawArgs: ctx.rawArgs ?? '' }, key)
        } catch (e) {
          const msg = '❌ ' + String(e?.message || e).slice(0, 160)
          if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
          return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
        }
      }, {
        primary: baseCmd ? (baseCmd.primary || elyPrimary) : alias,
        module: baseCmd ? baseCmd.module : undefined,
        title: baseCmd ? baseCmd.title : `Elysia • ${key}`,
        description: baseCmd ? baseCmd.description : `Alias pendek untuk tools Elysia "${key}".`,
        usage: baseCmd ? baseCmd.usage : `{prefix}${alias}`,
        category: baseCmd ? baseCmd.category : 'Elysia • Info',
        emoji: baseCmd ? baseCmd.emoji : 'tools',
        hidden: true
      })
      added++
    }
  }
  if (added > 0) {
    console.log(`[ELYSIA TOOLS] ${added} alias pendek terdaftar (non-konflik).`)
  }
}
