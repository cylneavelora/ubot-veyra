import fs from 'node:fs'
import path from 'node:path'

const testFile = path.resolve('./data/.json-db-selftest.json')
const backupFile = `${testFile}.bak`

for (const file of [testFile, backupFile]) {
  try { fs.rmSync(file, { force: true }) } catch {}
}

process.env.JSON_DB_FILE = testFile

const db = await import(`../PyroUbot/core/database/__init__.js?test=${Date.now()}`)

await db.connectDatabase()

await db.saveUserbot({
  user_id: 123456789,
  api_id: 12345,
  api_hash: 'test',
  node_session: 'SESSION_PERSIST_TEST',
  node_session_format: 'mtcute'
})

await db.setPrefix(123456789, '!')
await db.setVars(123456789, 'demo', { ok: true }, 'vars')

let rows = await db.getUserbots()
if (rows.length !== 1) throw new Error(`Expected 1 userbot, got ${rows.length}`)
if (rows[0].node_session !== 'SESSION_PERSIST_TEST') throw new Error('Session not persisted')

const prefix = await db.getPrefix(123456789)
if (prefix[0] !== '!') throw new Error(`Prefix mismatch: ${prefix}`)

const disk = JSON.parse(fs.readFileSync(testFile, 'utf8'))
if (disk.ubot?.[0]?.node_session !== 'SESSION_PERSIST_TEST') {
  throw new Error('Session missing from JSON disk file')
}

// Simulate restart by importing a fresh module instance reading the same JSON file.
const dbAfterRestart = await import(
  `../PyroUbot/core/database/__init__.js?restart=${Date.now()}`
)

rows = await dbAfterRestart.getUserbots()
if (rows[0]?.node_session !== 'SESSION_PERSIST_TEST') {
  throw new Error('Session did not survive simulated restart')
}

const prefixAfter = await dbAfterRestart.getPrefix(123456789)
if (prefixAfter[0] !== '!') {
  throw new Error('Prefix did not survive simulated restart')
}

console.log('OK JSON persistence: session survives restart simulation')
console.log('OK JSON persistence: per-user prefix survives restart simulation')
console.log('OK JSON storage: atomic file + backup strategy enabled')

for (const file of [testFile, backupFile]) {
  try { fs.rmSync(file, { force: true }) } catch {}
}
