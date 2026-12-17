export class CommandRegistry {
  #commands = new Map()
  #modules = new Map()
  #incomingHandlers = []
  #ownTextHandlers = []

  register(names, handler, meta = {}) {
    const list = Array.isArray(names) ? names : String(names).split('|')
    const cleanNames = list.map((raw) => String(raw).trim().toLowerCase()).filter(Boolean)
    if (!cleanNames.length || typeof handler !== 'function') return

    const commandMeta = {
      ...meta,
      aliases: [...new Set([...(meta.aliases || []), ...cleanNames])]
    }

    for (const name of cleanNames) {
      this.#commands.set(name, { ...commandMeta, name, handler })
    }
  }

  registerIncoming(handler, meta = {}) {
    if (typeof handler !== 'function') return
    this.#incomingHandlers.push({ handler, ...meta })
  }

  incomingHandlers() {
    return [...this.#incomingHandlers]
  }

  /** Handler untuk teks BIASA (bukan command) yang dikirim akun userbot sendiri — mis. tempel magic link. */
  registerOwnText(handler, meta = {}) {
    if (typeof handler !== 'function') return
    this.#ownTextHandlers.push({ handler, ...meta })
  }

  ownTextHandlers() {
    return [...this.#ownTextHandlers]
  }

  registerModule(meta = {}) {
    const key = String(meta.key || meta.module || meta.name || '').trim().toLowerCase()
    if (!key) return
    const current = this.#modules.get(key) || {}
    this.#modules.set(key, {
      ...current,
      ...meta,
      key,
      name: meta.name || current.name || key,
      title: meta.title || current.title || meta.name || current.name || key
    })
  }

  get(name) {
    return this.#commands.get(String(name || '').toLowerCase())
  }

  list() {
    return [...this.#commands.values()].sort((a, b) => a.name.localeCompare(b.name))
  }

  modules() {
    return [...this.#modules.values()]
      .filter((m) => !m.hidden)
      .sort((a, b) => String(a.title || a.name).localeCompare(String(b.title || b.name)))
  }

  commandsForModule(moduleKey) {
    const key = String(moduleKey || '').toLowerCase()
    const rows = this.list().filter((cmd) => String(cmd.module || '').toLowerCase() === key)
    const grouped = new Map()
    for (const cmd of rows) {
      const primary = String(cmd.primary || cmd.name).toLowerCase()
      const current = grouped.get(primary)
      if (!current || String(cmd.name).toLowerCase() === primary) grouped.set(primary, cmd)
    }
    return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name))
  }

  reset() {
    this.#commands.clear()
    this.#modules.clear()
    this.#incomingHandlers = []
    this.#ownTextHandlers = []
    return this
  }

  replaceWith(other) {
    if (!(other instanceof CommandRegistry)) {
      throw new Error('REGISTRY_TYPE_INVALID')
    }

    this.#commands = new Map(other.#commands)
    this.#modules = new Map(other.#modules)
    this.#incomingHandlers = [...other.#incomingHandlers]
    this.#ownTextHandlers = [...other.#ownTextHandlers]
    return this
  }

  snapshot() {
    return {
      commands: [...this.#commands.keys()].sort(),
      incomingHandlers: this.#incomingHandlers.length,
      modules: this.modules().map((m) => ({
        key: m.key,
        title: m.title,
        file: m.file,
        size: Number(m.size || 0),
        mtimeMs: Number(m.mtimeMs || 0),
        commands: this.commandsForModule(m.key).map((x) => x.name)
      }))
    }
  }

  count() { return this.#commands.size }
  moduleCount() { return this.#modules.size }
}
