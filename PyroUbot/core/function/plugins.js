import fs from 'node:fs/promises'
import { watch as watchFs } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveElysiaCategory } from './elysia-category.js'

const humanize = (value = '') => String(value)
  .replace(/\.js$/i, '')
  .replace(/[_-]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .replace(/\b\w/g, (c) => c.toUpperCase())

const commandFromFilename = (file = '') => String(file)
  .replace(/\.js$/i, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '')
  .trim()

function normalizeAliases(value) {
  const src = Array.isArray(value) ? value : (value ? String(value).split(/[|,\s]+/) : [])
  return [...new Set(src.map((x) => String(x).trim().toLowerCase()).filter(Boolean))]
}

function moduleMetaFrom(mod, file, config) {
  const base = file.replace(/\.js$/i, '')
  const command = commandFromFilename(file)
  const exported = mod.meta && typeof mod.meta === 'object' ? mod.meta : {}
  const aliases = normalizeAliases(mod.aliases ?? exported.aliases)
  const usage = String(mod.usage ?? exported.usage ?? `${config.defaultPrefix}${command}`).trim()

  return {
    key: base.toLowerCase(),
    module: base.toLowerCase(),
    name: base,
    title: String(mod.title ?? exported.title ?? humanize(base)),
    command,
    aliases,
    description: String(mod.description ?? exported.description ?? `Fitur ${humanize(base)}.`),
    usage,
    category: String(mod.category ?? exported.category ?? 'Modules'),
    emoji: mod.emoji ?? exported.emoji ?? 'module',
    // File internal (awalan _) disembunyikan dari Help kecuali explicit hidden:false
    hidden: Boolean(
      mod.hidden ?? exported.hidden ??
      (base.startsWith('_') && exported.hidden !== false && mod.hidden !== false)
    ),
    file
  }
}

export async function loadModules(context, modulesDir) {
  const entries = (await fs.readdir(modulesDir, { withFileTypes: true }))
    .filter((e) => e.isFile() && e.name.endsWith('.js') && e.name !== '__init__.js')
    .sort((a, b) => a.name.localeCompare(b.name))

  let loaded = 0
  let active = 0
  let empty = 0

  for (const entry of entries) {
    const file = entry.name
    const full = path.join(modulesDir, file)
    const stat = await fs.stat(full)
    if (!stat.size) {
      empty++
      continue
    }

    active++
    try {
      const mod = await import(`${pathToFileURL(full).href}?v=${Date.now()}`)
      const moduleMeta = {
        ...moduleMetaFrom(mod, file, context.config),
        size: Number(stat.size || 0),
        mtimeMs: Number(stat.mtimeMs || 0)
      }
      moduleMeta.category = resolveElysiaCategory(moduleMeta.category, moduleMeta.key || file.replace(/\.js$/i, ''))
      let registeredAnything = false

      const scopedRegistry = {
        register(names, handler, meta = {}) {
          registeredAnything = true
          const list = Array.isArray(names) ? names : String(names).split('|')
          context.registry.register(list, handler, {
            ...moduleMeta,
            ...meta,
            module: moduleMeta.key,
            primary: meta.primary || list[0]
          })
        },
        get: (...args) => context.registry.get(...args),
        list: (...args) => context.registry.list(...args),
        modules: (...args) => context.registry.modules(...args),
        registerIncoming(handler, meta = {}) {
          registeredAnything = true
          context.registry.registerIncoming(handler, { ...moduleMeta, ...meta, module: moduleMeta.key })
        },
        registerOwnText(handler, meta = {}) {
          registeredAnything = true
          context.registry.registerOwnText(handler, { ...moduleMeta, ...meta, module: moduleMeta.key })
        },
        onIncoming(handler, meta = {}) {
          registeredAnything = true
          context.registry.registerIncoming(handler, {
            ...moduleMeta,
            ...meta,
            module: moduleMeta.key
          })
        }
      }

      const moduleContext = {
        ...context,
        registry: scopedRegistry,
        module: moduleMeta
      }

      // SIMPLE FORMAT: export async function run(ctx) {}
      // Nama command otomatis mengikuti nama file: info.js -> info.
      if (typeof mod.run === 'function') {
        const names = [moduleMeta.command, ...moduleMeta.aliases]
        scopedRegistry.register(names, async (cmdCtx) => mod.run({
          ...cmdCtx,
          module: moduleMeta,
          config: context.config
        }), {
          primary: moduleMeta.command
        })
      }

      // OBJECT FORMAT: export default { run/handler, ...meta }
      if (mod.default && typeof mod.default === 'object') {
        const fn = typeof mod.default.run === 'function'
          ? mod.default.run
          : (typeof mod.default.handler === 'function' ? mod.default.handler : null)
        if (fn) {
          const names = [moduleMeta.command, ...moduleMeta.aliases]
          scopedRegistry.register(names, async (cmdCtx) => fn({
            ...cmdCtx,
            module: moduleMeta,
            config: context.config
          }), {
            primary: moduleMeta.command
          })
        }
      }

      // LEGACY FORMAT: export default async function register({ registry, config, module }) {}
      const setup = typeof mod.default === 'function'
        ? mod.default
        : (typeof mod.register === 'function' ? mod.register : null)
      if (setup) await setup(moduleContext)

      // Only non-empty, valid modules are shown in Help.
      context.registry.registerModule({
        ...moduleMeta,
        active: true,
        registered: registeredAnything,
        commands: context.registry.commandsForModule(moduleMeta.key).map((x) => x.name)
      })
      loaded++
    } catch (err) {
      console.error(`[MODULE] ${file}:`, err?.stack || err?.message || err)
    }
  }

  return {
    scanned: entries.length,
    active,
    empty,
    loaded,
    modules: context.registry.modules()
  }
}


function moduleFingerprint(meta = {}) {
  return JSON.stringify({
    key: meta.key,
    file: meta.file,
    size: Number(meta.size || 0),
    mtimeMs: Math.round(Number(meta.mtimeMs || 0)),
    title: meta.title,
    command: meta.command,
    aliases: meta.aliases || [],
    usage: meta.usage || '',
    category: meta.category || '',
    emoji: meta.emoji || ''
  })
}

function diffModules(before = [], after = []) {
  const oldMap = new Map(before.map((m) => [String(m.key), m]))
  const newMap = new Map(after.map((m) => [String(m.key), m]))

  const added = []
  const removed = []
  const updated = []
  const featuresAdded = []

  for (const [key, row] of newMap) {
    if (!oldMap.has(key)) {
      added.push(row)
      continue
    }

    const old = oldMap.get(key)
    if (moduleFingerprint(old) !== moduleFingerprint(row)) {
      updated.push(row)
    }

    // Fitur baru = command utama baru di module yang sebelumnya sudah ada.
    const oldCommands = new Set(
      (Array.isArray(old?.commands) ? old.commands : [])
        .map((x) => String(x || '').trim().toLowerCase())
        .filter(Boolean)
    )
    const newCommands = [
      ...new Set(
        (Array.isArray(row?.commands) ? row.commands : [])
          .map((x) => String(x || '').trim().toLowerCase())
          .filter(Boolean)
      )
    ]

    for (const command of newCommands) {
      if (!oldCommands.has(command)) {
        featuresAdded.push({
          moduleKey: String(row.key || key),
          moduleTitle: String(row.title || row.name || row.key || key),
          file: String(row.file || ''),
          command
        })
      }
    }
  }

  for (const [key, row] of oldMap) {
    if (!newMap.has(key)) removed.push(row)
  }

  return { added, removed, updated, featuresAdded }
}

async function directorySignature(modulesDir) {
  const entries = (await fs.readdir(modulesDir, { withFileTypes: true }))
    .filter((e) => e.isFile() && e.name.endsWith('.js') && e.name !== '__init__.js')
    .sort((a, b) => a.name.localeCompare(b.name))

  const rows = []
  for (const entry of entries) {
    try {
      const stat = await fs.stat(path.join(modulesDir, entry.name))
      rows.push(`${entry.name}:${stat.size}:${Math.round(stat.mtimeMs)}`)
    } catch {
      rows.push(`${entry.name}:missing`)
    }
  }
  return rows.join('|')
}

export async function reloadModules(context, modulesDir) {
  const before = context.registry.modules()
  const FreshRegistry = context.registry.constructor
  const fresh = new FreshRegistry()

  const result = await loadModules({
    ...context,
    registry: fresh
  }, modulesDir)

  context.registry.replaceWith(fresh)
  const after = context.registry.modules()
  const diff = diffModules(before, after)

  return {
    ...result,
    diff,
    modules: after
  }
}

export function watchModules(context, modulesDir, {
  debounceMs = 700,
  pollMs = 15000,
  onReload
} = {}) {
  let closed = false
  let timer = null
  let busy = false
  let queued = false
  let signature = ''

  const run = async (reason = 'watch') => {
    if (closed) return
    if (busy) {
      queued = true
      return
    }

    busy = true
    try {
      const nextSignature = await directorySignature(modulesDir)
      if (nextSignature === signature && reason !== 'force') return
      signature = nextSignature

      const result = await reloadModules(context, modulesDir)
      const changed = (
        result.diff.added.length +
        result.diff.updated.length +
        result.diff.removed.length
      )

      console.log(
        `[MODULE HOT] reason=${reason} loaded=${result.loaded} ` +
        `added=${result.diff.added.length} updated=${result.diff.updated.length} ` +
        `removed=${result.diff.removed.length} featuresAdded=${result.diff.featuresAdded?.length || 0}`
      )

      if (changed && typeof onReload === 'function') {
        await onReload(result).catch((error) => {
          console.error('[MODULE HOT CALLBACK]', error?.stack || error)
        })
      }
    } catch (error) {
      console.error('[MODULE HOT]', error?.stack || error)
    } finally {
      busy = false
      if (queued) {
        queued = false
        setTimeout(() => run('queued'), 100)
      }
    }
  }

  const schedule = (reason) => {
    if (closed) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      run(reason)
    }, Math.max(150, Number(debounceMs) || 700))
    timer.unref?.()
  }

  // Initial signature only; startup load already happened.
  directorySignature(modulesDir)
    .then((value) => { signature = value })
    .catch(() => {})

  let watcher = null
  try {
    watcher = watchFs(modulesDir, { persistent: false }, (eventType, filename) => {
      const name = String(filename || '')
      if (!name || name.endsWith('.js')) {
        schedule(`fs:${eventType}:${name || '*'}`)
      }
    })
    watcher.on?.('error', (error) => {
      console.warn('[MODULE WATCH FS]', error?.message || error)
    })
  } catch (error) {
    console.warn('[MODULE WATCH FS]', error?.message || error)
  }

  // Polling fallback for Pterodactyl file manager uploads/atomic renames.
  const poller = setInterval(async () => {
    if (closed || busy) return
    try {
      const next = await directorySignature(modulesDir)
      if (next !== signature) schedule('poll')
    } catch {}
  }, Math.max(5000, Number(pollMs) || 15000))
  poller.unref?.()

  return {
    force: () => run('force'),
    close() {
      closed = true
      if (timer) clearTimeout(timer)
      clearInterval(poller)
      try { watcher?.close?.() } catch {}
    }
  }
}
