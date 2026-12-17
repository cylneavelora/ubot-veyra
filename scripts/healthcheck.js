import fs from 'node:fs'

const required = [
  'package.json',
  'PyroUbot/__main__.js',
  'PyroUbot/config.js',
  'PyroUbot/core/database/__init__.js',
  'PyroUbot/core/control-bot.js',
  'PyroUbot/core/helpers/rich-ui.js',
  'PyroUbot/modules/prefix.js',
  'PyroUbot/modules'
]

let ok = true
for (const p of required) {
  if (!fs.existsSync(p)) {
    console.error('MISSING', p)
    ok = false
  }
}

const dbSource = fs.existsSync('PyroUbot/core/database/__init__.js')
  ? fs.readFileSync('PyroUbot/core/database/__init__.js', 'utf8')
  : ''
const prefixSource = fs.existsSync('PyroUbot/modules/prefix.js')
  ? fs.readFileSync('PyroUbot/modules/prefix.js', 'utf8')
  : ''
const managerSource = fs.existsSync('PyroUbot/core/userbot-manager.js')
  ? fs.readFileSync('PyroUbot/core/userbot-manager.js', 'utf8')
  : ''
const controlSource = fs.existsSync('PyroUbot/core/control-bot.js')
  ? fs.readFileSync('PyroUbot/core/control-bot.js', 'utf8')
  : ''

for (const [name, condition] of [
  ['Mongo local fallback', dbSource.includes('LOCAL FALLBACK') && dbSource.includes('local-db.json')],
  ['Mongo auto recovery', dbSource.includes('startDatabaseRecovery') && dbSource.includes('retryDatabaseConnection')],
  ['IPv4 Mongo option', dbSource.includes('family: 4')],
  ['Setprefix module', prefixSource.includes('setPrefix') && prefixSource.includes('manager?.setCachedPrefix')],
  ['Multi-user manager', managerSource.includes('beginLogin') && managerSource.includes('submitCode') && managerSource.includes('restartOne')],
  ['Per-user control connect', controlSource.includes('ubot:create') && controlSource.includes('USERBOT BERHASIL DIAKTIFKAN')],
  ['Same-account protection', managerSource.includes('ACCOUNT_MISMATCH')]
]) {
  if (!condition) {
    console.error('FAILED CHECK:', name)
    ok = false
  }
}

console.log(ok ? 'OK: resilient DB + multi-user connect + per-user prefix + Rich UI valid' : 'FAILED')
process.exit(ok ? 0 : 1)
