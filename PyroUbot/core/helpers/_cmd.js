export function parseCommand(text, prefixes = ['.']) {
  const raw = String(text || '').trim()
  if (!raw) return null

  const normalized = [...new Set(
    (Array.isArray(prefixes) ? prefixes : [prefixes])
      .map((x) => String(x ?? ''))
  )].sort((a, b) => {
    if (a === '' && b !== '') return 1
    if (b === '' && a !== '') return -1
    return b.length - a.length
  })

  for (const prefix of normalized) {
    if (!raw.startsWith(prefix)) continue

    const body = raw.slice(prefix.length).trim()
    if (!body) return null

    const firstSpace = body.search(/\s/)
    const headRaw = firstSpace === -1 ? body : body.slice(0, firstSpace)
    const head = headRaw.split('@')[0].toLowerCase()
    const rawArgs = firstSpace === -1 ? '' : body.slice(firstSpace + 1).trim()
    const args = rawArgs
      ? (rawArgs.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [])
          .map((v) => v.replace(/^("|')|("|')$/g, ''))
      : []

    return {
      prefix,
      command: head,
      args,
      rawArgs
    }
  }

  return null
}

// Help mengikuti aturan prefix sama seperti command lain.
// Mode tanpa prefix tetap didukung lewat setprefix "" (prefixes berisi string kosong).
// Jangan hardcode free-prefix khusus "help" — itu yang bikin help muncul sendiri
// meskipun user sudah set prefix.
export function parseUserbotCommand(text, prefixes = ['.']) {
  return parseCommand(text, prefixes)
}
