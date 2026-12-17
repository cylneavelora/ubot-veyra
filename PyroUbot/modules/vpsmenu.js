import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { isIP } from 'node:net'

export const meta = {
  title: 'VPS MENU',
  description: 'Install/uninstall Pterodactyl Panel + Wings + Location + Node + allocations + NodeJS/Python eggs, serta Cloudflare subdomain.',
  usage: '{prefix}vpsmenu',
  category: 'VPS',
  emoji: 'admin',
  aliases: [
    'installpanel',
    'uninstallpanel',
    'subdo',
    'subo',
    'createdomain',
    'delsubdo',
    'deldomain',
    'setpwvps',
    'reboot',
    'vpsstatus'
  ]
}

const execFileAsync = promisify(execFile)
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(MODULE_DIR, '..', '..')
const DATA_FILE = path.join(ROOT_DIR, 'data', 'vpsmenu.json')


// ============================================================
// CLOUDFLARE MANUAL CONFIG — ISI SENDIRI DI SINI
// ============================================================
// ROOT DOMAIN contoh: example.com
// ZONE ID: Cloudflare Dashboard -> domain -> Overview -> Zone ID
// API TOKEN: token Cloudflare dengan permission Zone:Read + DNS:Edit
// Jangan kirim token ini ke chat. Cukup edit file module ini.
const CLOUDFLARE_ROOT_DOMAIN = 'fyxc.biz.id'
const CLOUDFLARE_ZONE_ID = 'ef75ea6c0e20c87b85da76db1a1cb02f'
const CLOUDFLARE_API_TOKEN = 'cfut_f9R7yFuiCqC5u0WeDjhHTA0tgzh4vxLFG8WcFDCqe66f45bc'
// Optional default target. Command utama tetap bisa langsung memakai IP bebas:
// `subdo nama|1.2.3.4` atau `subdo nama|2001:db8::1` TANPA install panel dulu.
// Kalau diisi, `subdo nama` tanpa IP akan memakai nilai default ini.
const CLOUDFLARE_DEFAULT_IP = ''

// Nama resource yang akan terlihat di Pterodactyl.
const MEYMELL_LOCATION_SHORT = 'MYML'
const MEYMELL_LOCATION_NAME = 'Celine'
const MEYMELL_NODE_NAME = 'Celine'
const MEYMELL_NODE_DESCRIPTION = 'Celine Node • Auto Setup'

const INSTALLER = String(
  process.env.VPSMENU_INSTALLER_URL ||
  'https://pterodactyl-installer.se'
).trim()

const INSTALL_TIMEOUT_MS = Math.max(
  5 * 60_000,
  Number(process.env.VPSMENU_INSTALL_TIMEOUT_MS || 35 * 60_000)
)

const SSH_READY_TIMEOUT_MS = Math.max(
  5000,
  Number(process.env.VPSMENU_SSH_READY_TIMEOUT_MS || 25_000)
)

const ALLOC_START = Math.max(
  1024,
  Number(process.env.VPSMENU_ALLOC_START || 3000) || 3000
)

const ALLOC_COUNT = Math.max(
  1,
  Math.min(1000, Number(process.env.VPSMENU_ALLOC_COUNT || 100) || 100)
)

const NODE_EGG = {"_comment":"DO NOT EDIT: FILE GENERATED AUTOMATICALLY BY PTERODACTYL PANEL - PTERODACTYL.IO","meta":{"version":"PTDL_v2","update_url":null},"exported_at":"2026-07-16T17:14:26+07:00","name":"Celine NodeJS","author":"celine@example.com","description":null,"features":null,"docker_images":{"NodeJS 24":"ghcr.io/parkervcp/yolks:nodejs_24","NodeJS 23":"ghcr.io/parkervcp/yolks:nodejs_23","NodeJS 22":"ghcr.io/parkervcp/yolks:nodejs_22","NodeJS 21":"ghcr.io/parkervcp/yolks:nodejs_21","NodeJS 20":"ghcr.io/parkervcp/yolks:nodejs_20","NodeJS 19":"ghcr.io/parkervcp/yolks:nodejs_19","NodeJS 18":"ghcr.io/parkervcp/yolks:nodejs_18","NodeJS 17":"ghcr.io/parkervcp/yolks:nodejs_17","NodeJS 16":"ghcr.io/parkervcp/yolks:nodejs_16","NodeJS 15":"ghcr.io/parkervcp/yolks:nodejs_15"},"file_denylist":[],"startup":"if [[ -d .git ]] && [[ {{AUTO_UPDATE}} == \"1\" ]]; then git pull; fi; if [[ ! -z ${NODE_PACKAGES} ]]; then /usr/local/bin/npm install ${NODE_PACKAGES}; fi; if [[ ! -z ${UNNODE_PACKAGES} ]]; then /usr/local/bin/npm uninstall ${UNNODE_PACKAGES}; fi; if [ -f /home/container/package.json ]; then /usr/local/bin/npm install; fi; if [[ ! -z ${CUSTOM_ENVIRONMENT_VARIABLES} ]]; then vars=$(echo ${CUSTOM_ENVIRONMENT_VARIABLES} | tr \";\" \"\\n\"); for line in $vars; do export $line; done; fi; /usr/local/bin/${CMD_RUN};","config":{"files":"{}","startup":"{\r\n    \"done\": \"running\"\r\n}","logs":"{}","stop":"^^C"},"scripts":{"installation":{"script":"#!/bin/bash\r\n# NodeJS App Installation Script\r\n#\r\n# Server Files: /mnt/server\r\napt update\r\napt install -y git curl jq file unzip make gcc g++ python python-dev libtool\r\n\r\nmkdir -p /mnt/server\r\ncd /mnt/server\r\n\r\nif [ \"${USER_UPLOAD}\" == \"true\" ] || [ \"${USER_UPLOAD}\" == \"1\" ]; then\r\n    echo -e \"assuming user knows what they are doing have a good day.\"\r\n    exit 0\r\nfi\r\n\r\n## add git ending if it's not on the address\r\nif [[ ${GIT_ADDRESS} != *.git ]]; then\r\n    GIT_ADDRESS=${GIT_ADDRESS}.git\r\nfi\r\n\r\nif [ -z \"${USERNAME}\" ] && [ -z \"${ACCESS_TOKEN}\" ]; then\r\n    echo -e \"using anon api call\"\r\nelse\r\n    GIT_ADDRESS=\"https://${USERNAME}:${ACCESS_TOKEN}@$(echo -e ${GIT_ADDRESS} | cut -d/ -f3-)\"\r\nfi\r\n\r\n## pull git js repo\r\nif [ \"$(ls -A /mnt/server)\" ]; then\r\n    echo -e \"/mnt/server directory is not empty.\"\r\n    if [ -d .git ]; then\r\n        echo -e \".git directory exists\"\r\n        if [ -f .git/config ]; then\r\n            echo -e \"loading info from git config\"\r\n            ORIGIN=$(git config --get remote.origin.url)\r\n        else\r\n            echo -e \"files found with no git config\"\r\n            echo -e \"closing out without touching things to not break anything\"\r\n            exit 10\r\n        fi\r\n    fi\r\n\r\n    if [ \"${ORIGIN}\" == \"${GIT_ADDRESS}\" ]; then\r\n        echo \"pulling latest from github\"\r\n        git pull\r\n    fi\r\nelse\r\n    echo -e \"/mnt/server is empty.\\ncloning files into repo\"\r\n    if [ -z ${BRANCH} ]; then\r\n        echo -e \"cloning default branch\"\r\n        git clone ${GIT_ADDRESS} .\r\n    else\r\n        echo -e \"cloning ${BRANCH}\"\r\n        git clone --single-branch --branch ${BRANCH} ${GIT_ADDRESS} .\r\n    fi\r\nfi\r\n\r\necho \"Installing nodejs packages\"\r\nif [[ ! -z ${NODE_PACKAGES} ]]; then\r\n    /usr/local/bin/npm install ${NODE_PACKAGES}\r\nfi\r\n\r\nif [ -f /mnt/server/package.json ]; then\r\n    /usr/local/bin/npm install --production\r\nfi\r\n\r\necho -e \"install complete\"\r\nexit 0","container":"node:14-buster-slim","entrypoint":"bash"}},"variables":[{"name":"Git Repo Address","description":"GitHub Repo to clone\r\n\r\nI.E. https://github.com/user_name/repo_name","env_variable":"GIT_ADDRESS","default_value":"","user_viewable":true,"user_editable":true,"rules":"nullable|string","field_type":"text"},{"name":"Install Branch","description":"The branch to install.","env_variable":"BRANCH","default_value":"","user_viewable":true,"user_editable":true,"rules":"nullable|string","field_type":"text"},{"name":"Git Username","description":"Username to auth with git.","env_variable":"USERNAME","default_value":"","user_viewable":true,"user_editable":true,"rules":"nullable|string","field_type":"text"},{"name":"Git Access Token","description":"Password to use with git.\r\n\r\nIt's best practice to use a Personal Access Token.\r\nhttps://github.com/settings/tokens\r\nhttps://gitlab.com/-/profile/personal_access_tokens","env_variable":"ACCESS_TOKEN","default_value":"","user_viewable":true,"user_editable":true,"rules":"nullable|string","field_type":"text"},{"name":"Command Run","description":"The command to start the bot","env_variable":"CMD_RUN","default_value":"npm start","user_viewable":true,"user_editable":true,"rules":"required|string","field_type":"text"}]}
const PYTHON_EGG = {"_comment":"DO NOT EDIT: FILE GENERATED AUTOMATICALLY BY PTERODACTYL PANEL - PTERODACTYL.IO","meta":{"version":"PTDL_v2","update_url":null},"exported_at":"2025-05-03T00:23:00+00:00","name":"Celine Python","author":"celine@example.com","description":"A Generic Python Egg for Pterodactyl\r\n\r\nTested with: https://github.com/Ispira/pixel-bot","features":null,"docker_images":{"Python 3.13":"ghcr.io/ptero-eggs/yolks:python_3.13","Python 3.12":"ghcr.io/ptero-eggs/yolks:python_3.12","Python 3.11":"ghcr.io/ptero-eggs/yolks:python_3.11","Python 3.10":"ghcr.io/ptero-eggs/yolks:python_3.10","Python 3.9":"ghcr.io/ptero-eggs/yolks:python_3.9","Python 3.8":"ghcr.io/ptero-eggs/yolks:python_3.8","Python 3.7":"ghcr.io/ptero-eggs/yolks:python_3.7","Python 2.7":"ghcr.io/ptero-eggs/yolks:python_2.7"},"file_denylist":[],"startup":"if [[ -d .git ]] && [[ \"{{AUTO_UPDATE}}\" == \"1\" ]]; then git pull; fi; if [[ ! -z \"{{PY_PACKAGES}}\" ]]; then pip install -U --prefix .local {{PY_PACKAGES}}; fi; if [[ -f /home/container/${REQUIREMENTS_FILE} ]]; then pip install -U --prefix .local -r ${REQUIREMENTS_FILE}; fi; /usr/local/bin/python /home/container/{{PY_FILE}}","config":{"files":"{}","startup":"{\r\n    \"done\": \"change this part\"\r\n}","logs":"{}","stop":"^C"},"scripts":{"installation":{"script":"#!/bin/bash\r\n# Python App Installation Script\r\n#\r\n# Server Files: /mnt/server\r\napt update\r\napt install -y git curl jq file unzip make gcc g++ libtool\r\n\r\nmkdir -p /mnt/server\r\ncd /mnt/server\r\n\r\nif [ \"${USER_UPLOAD}\" == \"true\" ] || [ \"${USER_UPLOAD}\" == \"1\" ]; then\r\n    echo -e \"assuming user knows what they are doing have a good day.\"\r\n    exit 0\r\nfi\r\n\r\n## add git ending if it's not on the address\r\nif [[ ${GIT_ADDRESS} != *.git ]]; then\r\n    GIT_ADDRESS=${GIT_ADDRESS}.git\r\nfi\r\n\r\nif [ -z \"${USERNAME}\" ] && [ -z \"${ACCESS_TOKEN}\" ]; then\r\n    echo -e \"using anon api call\"\r\nelse\r\n    GIT_ADDRESS=\"https://${USERNAME}:${ACCESS_TOKEN}@$(echo -e ${GIT_ADDRESS} | cut -d/ -f3-)\"\r\nfi\r\n\r\n## pull git python repo\r\nif [ \"$(ls -A /mnt/server)\" ]; then\r\n    echo -e \"/mnt/server directory is not empty.\"\r\n    if [ -d .git ]; then\r\n        echo -e \".git directory exists\"\r\n        if [ -f .git/config ]; then\r\n            echo -e \"loading info from git config\"\r\n            ORIGIN=$(git config --get remote.origin.url)\r\n        else\r\n            echo -e \"files found with no git config\"\r\n            echo -e \"closing out without touching things to not break anything\"\r\n            exit 10\r\n        fi\r\n    fi\r\n\r\n    if [ \"${ORIGIN}\" == \"${GIT_ADDRESS}\" ]; then\r\n        echo \"pulling latest from github\"\r\n        git pull\r\n    fi\r\nelse\r\n    echo -e \"/mnt/server is empty.\\ncloning files into repo\"\r\n    if [ -z ${BRANCH} ]; then\r\n        echo -e \"cloning default branch\"\r\n        git clone ${GIT_ADDRESS} .\r\n    else\r\n        echo -e \"cloning ${BRANCH}'\"\r\n        git clone --single-branch --branch ${BRANCH} ${GIT_ADDRESS} .\r\n    fi\r\n\r\nfi\r\n\r\nexport HOME=/mnt/server\r\n\r\necho \"Installing python requirements into folder\"\r\nif [[ ! -z ${PY_PACKAGES} ]]; then\r\n    pip install -U --prefix .local ${PY_PACKAGES}\r\nfi\r\n\r\nif [ -f /mnt/server/requirements.txt ]; then\r\n    pip install -U --prefix .local -r ${REQUIREMENTS_FILE}\r\nfi\r\n\r\necho -e \"install complete\"\r\nexit 0","container":"python:3.8-slim-bookworm","entrypoint":"bash"}},"variables":[{"name":"Git Repo Address","description":"Git repo to clone\r\n\r\nI.E. https://github.com/parkervcp/repo_name","env_variable":"GIT_ADDRESS","default_value":"","user_viewable":true,"user_editable":true,"rules":"nullable|string","field_type":"text"},{"name":"Git Branch","description":"What branch to pull from github.\r\n\r\nDefault is blank to pull the repo default branch","env_variable":"BRANCH","default_value":"","user_viewable":true,"user_editable":true,"rules":"nullable|string","field_type":"text"},{"name":"User Uploaded Files","description":"Skip all the install stuff if you are letting a user upload files.\r\n\r\n0 = false (default)\r\n1 = true","env_variable":"USER_UPLOAD","default_value":"0","user_viewable":true,"user_editable":true,"rules":"required|boolean","field_type":"text"},{"name":"Auto Update","description":"Pull the latest files on startup when using a GitHub repo.","env_variable":"AUTO_UPDATE","default_value":"0","user_viewable":true,"user_editable":true,"rules":"required|boolean","field_type":"text"},{"name":"App py file","description":"The file that starts the App.","env_variable":"PY_FILE","default_value":"app.py","user_viewable":true,"user_editable":true,"rules":"required|string","field_type":"text"},{"name":"Additional Python packages","description":"Install additional python packages.\r\n\r\nUse spaces to separate","env_variable":"PY_PACKAGES","default_value":"","user_viewable":true,"user_editable":true,"rules":"nullable|string","field_type":"text"},{"name":"Git Username","description":"Username to auth with git.","env_variable":"USERNAME","default_value":"","user_viewable":true,"user_editable":true,"rules":"nullable|string","field_type":"text"},{"name":"Git Access Token","description":"Password to use with git.\r\n\r\nIt's best practice to use a Personal Access Token.\r\nhttps://github.com/settings/tokens\r\nhttps://gitlab.com/-/profile/personal_access_tokens","env_variable":"ACCESS_TOKEN","default_value":"","user_viewable":true,"user_editable":true,"rules":"nullable|string","field_type":"text"},{"name":"Requirements file","description":"if there are other requirements files to choose from.","env_variable":"REQUIREMENTS_FILE","default_value":"requirements.txt","user_viewable":true,"user_editable":true,"rules":"required|string","field_type":"text"}]}



const STATE_KEY = Symbol.for('celine.vpsmenu.runtime.v1')
const state = globalThis[STATE_KEY] || (globalThis[STATE_KEY] = {
  jobs: new Map(),
  ipLocks: new Map(),
  sshClientClass: null,
  sshInstallPromise: null,
  dbQueue: Promise.resolve()
})

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function errText(error) {
  return String(
    error?.response?.data?.errors?.[0]?.message ||
    error?.response?.data?.message ||
    error?.stderr ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
    .replace(/https?:\/\/\S+/gi, '[URL]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 700)
}

function cleanAnsi(value = '') {
  return String(value || '')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\r/g, '')
}

function shQuote(value = '') {
  return `'${String(value).replace(/'/g, `'\\''`)}'`
}

function sleep(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, Math.max(0, Number(ms) || 0))
    timer.unref?.()
  })
}

function isIPv4(value = '') {
  const text = String(value || '').trim()
  const parts = text.split('.')
  return parts.length === 4 &&
    parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255)
}

function normalizeIp(value = '') {
  const text = String(value || '').trim().replace(/^\[|\]$/g, '')
  const version = isIP(text)
  return version === 4 || version === 6
    ? { ip: text, version }
    : { ip: '', version: 0 }
}

function normalizeHostname(value = '') {
  let out = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/\.$/, '')

  if (!out || out.length > 253) return ''
  if (!/^[a-z0-9.-]+$/.test(out)) return ''
  if (!out.includes('.')) return ''

  const labels = out.split('.')
  if (labels.some((label) =>
    !label ||
    label.length > 63 ||
    label.startsWith('-') ||
    label.endsWith('-')
  )) return ''

  return out
}

function normalizeRootDomain(value = '') {
  return normalizeHostname(value)
}

function normalizeRamMb(value = '') {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw) return 0

  const gb = raw.match(/^(\d+(?:\.\d+)?)\s*(?:g|gb|gib)$/)
  if (gb) {
    const result = Math.round(Number(gb[1]) * 1024)
    return result >= 1024 ? result : 0
  }

  if (!/^\d+$/.test(raw)) return 0
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n <= 0) return 0

  // Legacy format dari script sumber: 40000=4GB, 80000=8GB, 160000=16GB.
  if (n >= 10_000 && n <= 1_280_000 && n % 10_000 === 0) {
    return Math.round((n / 10_000) * 1024)
  }

  // Format praktis lain: 4000=4GB, 8000=8GB.
  if (n >= 1000 && n <= 128_000 && n % 1000 === 0) {
    return Math.round((n / 1000) * 1024)
  }

  // Angka kecil dianggap GB.
  if (n <= 128) return n * 1024

  // Selain itu dianggap MB langsung, mis. 8192.
  return n
}

function randomPassword(length = 18) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const symbols = '!@#$%_-'
  const all = upper + lower + digits + symbols

  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)]
  ]

  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)])
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }

  return chars.join('')
}

function randomPanelPassword(length = 5) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const all = letters + digits
  const size = Math.max(5, Number(length) || 5)

  const chars = [
    letters[crypto.randomInt(letters.length)],
    digits[crypto.randomInt(digits.length)]
  ]

  while (chars.length < size) {
    chars.push(all[crypto.randomInt(all.length)])
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }

  return chars.join('')
}

function phpSingleQuote(value = '') {
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, `\\'`)}'`
}

function makeJobId() {
  return crypto.randomBytes(5).toString('hex')
}

function defaultDb() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    owners: {}
  }
}

function ensureDataFile() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(defaultDb(), null, 2))
    try { fs.chmodSync(DATA_FILE, 0o600) } catch {}
  }
}

function readDb() {
  ensureDataFile()
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
    return {
      ...defaultDb(),
      ...(raw && typeof raw === 'object' ? raw : {}),
      owners: raw?.owners && typeof raw.owners === 'object' ? raw.owners : {}
    }
  } catch {
    return defaultDb()
  }
}

function writeDb(db) {
  ensureDataFile()
  const next = {
    ...defaultDb(),
    ...(db || {}),
    updatedAt: new Date().toISOString()
  }
  const tmp = `${DATA_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2))
  fs.renameSync(tmp, DATA_FILE)
  try { fs.chmodSync(DATA_FILE, 0o600) } catch {}
  return next
}

function ownerBucket(db, ownerId) {
  const key = String(Number(ownerId || 0))
  if (!db.owners[key] || typeof db.owners[key] !== 'object') {
    db.owners[key] = {
      domains: [],
      history: []
    }
  }
  const bucket = db.owners[key]
  if (!Array.isArray(bucket.domains)) bucket.domains = []
  if (!Array.isArray(bucket.history)) bucket.history = []
  return bucket
}

function mutateDb(fn) {
  const task = state.dbQueue.then(() => {
    const db = readDb()
    const result = fn(db)
    writeDb(db)
    return result
  })
  state.dbQueue = task.catch(() => {})
  return task
}

function ownerDomains(ownerId) {
  const db = readDb()
  return ownerBucket(db, ownerId).domains
    .filter((row) => row?.domain && row?.zoneId && row?.apiToken)
    .map((row) => ({ ...row }))
}

function saveHistory(ownerId, row) {
  return mutateDb((db) => {
    const bucket = ownerBucket(db, ownerId)
    bucket.history.unshift({
      ...row,
      createdAt: new Date().toISOString()
    })
    bucket.history = bucket.history.slice(0, 30)
  })
}

function e(rich, name, fallback = '✨') {
  try {
    const out = String(rich?.emoji?.(name) || '').trim()
    if (out && !/^:[\w-]+:$/.test(out)) return out
  } catch {}
  return fallback
}

async function richInfo(ctx, {
  title,
  icon = 'info',
  rows = [],
  quote = '',
  description = '',
  replyMarkup = null
}) {
  const body = rows.map(([rowIcon, label, value]) => `
<tr>
<th>${e(ctx.rich, rowIcon || 'dot')} ${esc(label)}</th>
<td>${value}</td>
</tr>`).join('')

  const html = `
<h2>${e(ctx.rich, icon)} ${esc(title)}</h2>
${body ? `<table bordered striped>${body}</table>` : ''}
${quote ? `<blockquote>${e(ctx.rich, 'sparkle')} ${esc(quote)}</blockquote>` : ''}`

  try {
    return await ctx.rich.reply(html, {
      title,
      description: description || title,
      ...(replyMarkup ? { replyMarkup } : {})
    })
  } catch {
    const plain = [
      title,
      ...rows.map(([, label, value]) =>
        `${label}: ${String(value || '').replace(/<[^>]+>/g, '')}`
      ),
      quote
    ].filter(Boolean).join('\n')

    return ctx.client.sendText(ctx.msg.chat.id, plain)
  }
}

function copyDomainButtons(domain) {
  return {
    inline_keyboard: [[{
      text: 'COPY DOMAIN',
      copy_text: { text: String(domain || '') },
      style: 'primary'
    }]]
  }
}

function installResultButtons({ panelDomain, nodeDomain, username, password }) {
  return {
    inline_keyboard: [
      [
        {
          text: 'COPY USERNAME',
          copy_text: { text: String(username || '') },
          style: 'primary'
        },
        {
          text: 'COPY PASSWORD',
          copy_text: { text: String(password || '') },
          style: 'danger'
        }
      ],
      [
        {
          text: 'COPY DOMAIN',
          copy_text: { text: String(panelDomain || '') },
          style: 'primary'
        },
        {
          text: 'COPY NODE',
          copy_text: { text: String(nodeDomain || '') },
          style: 'primary'
        }
      ],
      [{
        text: 'LOGIN DASHBOARD PANEL',
        url: `https://${String(panelDomain || '').replace(/^https?:\/\//i, '')}`,
        style: 'success'
      }]
    ]
  }
}

function defaultSubdomainIp() {
  return normalizeIp(CLOUDFLARE_DEFAULT_IP).ip
}

function parseSubdomainCreateArgs(raw = '') {
  const text = String(raw || '').trim()
  if (!text) return { host: '', ip: '' }

  // Format utama: nama|ip. Spasi juga diterima supaya enak dari Saved Messages.
  if (text.includes('|')) {
    const [host, ...rest] = text.split('|')
    return {
      host: String(host || '').trim(),
      ip: String(rest.join('|') || '').trim()
    }
  }

  const parts = text.split(/\s+/).filter(Boolean)
  return {
    host: String(parts.shift() || '').trim(),
    ip: String(parts.join(' ') || '').trim()
  }
}

async function forcePanelCredentials(conn, { email, username, password, jobId }) {
  const php = `<?php
require '/var/www/pterodactyl/vendor/autoload.php';
$app = require '/var/www/pterodactyl/bootstrap/app.php';
$kernel = $app->make(Illuminate\\Contracts\\Console\\Kernel::class);
$kernel->bootstrap();
$email = ${phpSingleQuote(email)};
$username = ${phpSingleQuote(username)};
$password = ${phpSingleQuote(password)};
$user = Illuminate\\Support\\Facades\\DB::table('users')->where('email', $email)->first();
if (!$user) { fwrite(STDERR, "MEYMELL_USER_NOT_FOUND\n"); exit(2); }
$hash = password_hash($password, PASSWORD_BCRYPT);
Illuminate\\Support\\Facades\\DB::table('users')->where('id', $user->id)->update([
  'username' => $username,
  'password' => $hash,
  'updated_at' => date('Y-m-d H:i:s'),
]);
echo "MEYMELL_CREDENTIAL_OK\n";
?>`

  const encoded = Buffer.from(php).toString('base64')
  const tmp = `/tmp/meymell-credential-${String(jobId || 'job').replace(/[^a-zA-Z0-9_-]/g, '')}.php`
  const command = [
    `printf %s ${shQuote(encoded)} | base64 -d > ${shQuote(tmp)}`,
    `php ${shQuote(tmp)}`,
    `rm -f ${shQuote(tmp)}`
  ].join(' && ')

  const result = await execSsh(conn, command, { timeoutMs: 45_000 })
  if (!/MEYMELL_CREDENTIAL_OK/.test(String(result?.stdout || ''))) {
    throw new Error('SET_PANEL_CREDENTIAL_FAILED')
  }
  return true
}

async function deleteCommand(client, msg) {
  try {
    if (typeof msg?.delete === 'function') {
      await msg.delete({ revoke: true })
      return
    }
  } catch {}

  try {
    await client.deleteMessagesById(msg.chat.id, [Number(msg.id)], { revoke: true })
    return
  } catch {}

  try {
    await client.deleteMessages([msg], { revoke: true })
  } catch {}
}

async function ensureSsh2() {
  if (state.sshClientClass) return state.sshClientClass

  try {
    const mod = await import('ssh2')
    state.sshClientClass = mod.Client || mod.default?.Client
    if (state.sshClientClass) return state.sshClientClass
  } catch {}

  if (!state.sshInstallPromise) {
    state.sshInstallPromise = (async () => {
      await execFileAsync(
        process.platform === 'win32' ? 'npm.cmd' : 'npm',
        ['install', 'ssh2@^1.16.0', '--save', '--no-audit', '--no-fund'],
        {
          cwd: ROOT_DIR,
          timeout: 180_000,
          maxBuffer: 2 * 1024 * 1024
        }
      )

      const mod = await import('ssh2')
      const Client = mod.Client || mod.default?.Client
      if (!Client) throw new Error('SSH2_CLIENT_NOT_FOUND_AFTER_INSTALL')
      state.sshClientClass = Client
      return Client
    })().finally(() => {
      state.sshInstallPromise = null
    })
  }

  return state.sshInstallPromise
}

async function connectSsh({ host, password, port = 22 }) {
  const Client = await ensureSsh2()

  return new Promise((resolve, reject) => {
    const conn = new Client()
    let settled = false

    const finishReject = (error) => {
      if (settled) return
      settled = true
      try { conn.end() } catch {}
      reject(error)
    }

    conn.once('ready', () => {
      if (settled) return
      settled = true
      resolve(conn)
    })

    conn.once('error', finishReject)

    conn.connect({
      host,
      port: Number(port) || 22,
      username: 'root',
      password,
      readyTimeout: SSH_READY_TIMEOUT_MS,
      keepaliveInterval: 10_000,
      keepaliveCountMax: 3
    })
  })
}

function limitedAppend(current, chunk, max = 120_000) {
  const next = current + chunk
  return next.length > max ? next.slice(-max) : next
}

function execSsh(conn, command, {
  timeoutMs = 120_000,
  pty = false
} = {}) {
  return new Promise((resolve, reject) => {
    let stdout = ''
    let stderr = ''
    let settled = false
    let stream = null

    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try { stream?.close?.() } catch {}
      reject(new Error('SSH_COMMAND_TIMEOUT'))
    }, timeoutMs)
    timer.unref?.()

    conn.exec(command, pty ? { pty: true } : {}, (error, channel) => {
      if (error) {
        clearTimeout(timer)
        settled = true
        return reject(error)
      }

      stream = channel

      channel.on('data', (chunk) => {
        stdout = limitedAppend(stdout, chunk.toString())
      })

      channel.stderr.on('data', (chunk) => {
        stderr = limitedAppend(stderr, chunk.toString())
      })

      channel.on('close', (code, signal) => {
        if (settled) return
        settled = true
        clearTimeout(timer)

        const result = {
          code: Number(code ?? 0),
          signal: signal || null,
          stdout,
          stderr
        }

        if (Number(code ?? 0) !== 0) {
          const error = new Error(
            cleanAnsi(stderr || stdout || `REMOTE_EXIT_${code}`).trim()
          )
          error.code = `REMOTE_EXIT_${code}`
          error.result = result
          reject(error)
        } else {
          resolve(result)
        }
      })
    })
  })
}

function runInteractive(conn, command, onOutput, {
  timeoutMs = INSTALL_TIMEOUT_MS
} = {}) {
  return new Promise((resolve, reject) => {
    let stream = null
    let log = ''
    let window = ''
    let settled = false
    const sent = new Set()

    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try { stream?.close?.() } catch {}
      reject(new Error('INSTALLER_TIMEOUT'))
    }, timeoutMs)
    timer.unref?.()

    const writeOnce = (key, value) => {
      if (!stream || sent.has(key)) return false
      sent.add(key)
      stream.write(String(value || ''))
      return true
    }

    const handle = (chunk) => {
      const clean = cleanAnsi(chunk.toString())
      log = limitedAppend(log, clean)
      window = limitedAppend(window, clean, 12_000)

      try {
        onOutput?.({
          chunk: clean,
          window,
          writeOnce,
          write: (value) => stream?.write?.(String(value || ''))
        })
      } catch (error) {
        console.warn('[VPSMENU INSTALLER PARSER]', errText(error))
      }
    }

    conn.exec(command, {
      pty: {
        term: 'xterm-color',
        cols: 140,
        rows: 40
      }
    }, (error, channel) => {
      if (error) {
        clearTimeout(timer)
        settled = true
        return reject(error)
      }

      stream = channel
      channel.on('data', handle)
      channel.stderr.on('data', handle)

      channel.on('close', (code, signal) => {
        if (settled) return
        settled = true
        clearTimeout(timer)

        const result = {
          code: Number(code ?? 0),
          signal: signal || null,
          log
        }

        if (Number(code ?? 0) !== 0) {
          const error = new Error(
            cleanAnsi(log).trim().split('\n').slice(-10).join(' ') ||
            `INSTALLER_EXIT_${code}`
          )
          error.code = `INSTALLER_EXIT_${code}`
          error.result = result
          reject(error)
        } else {
          resolve(result)
        }
      })
    })
  })
}

function sftpWrite(conn, remotePath, buffer) {
  return new Promise((resolve, reject) => {
    conn.sftp((error, sftp) => {
      if (error) return reject(error)
      const stream = sftp.createWriteStream(remotePath, {
        mode: 0o600
      })
      stream.once('error', reject)
      stream.once('close', resolve)
      stream.end(Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer))
    })
  })
}

function remoteSetupPhp() {
  return String.raw`<?php
declare(strict_types=1);

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Pterodactyl\Models\Allocation;
use Pterodactyl\Models\Egg;
use Pterodactyl\Models\EggVariable;
use Pterodactyl\Models\Location;
use Pterodactyl\Models\Nest;
use Pterodactyl\Models\Node;
use Ramsey\Uuid\Uuid;

chdir('/var/www/pterodactyl');
require '/var/www/pterodactyl/vendor/autoload.php';
$app = require '/var/www/pterodactyl/bootstrap/app.php';
$kernel = $app->make(Kernel::class);
$kernel->bootstrap();

function out(array $data, int $code = 0): never {
    echo json_encode($data, JSON_UNESCAPED_SLASHES) . PHP_EOL;
    exit($code);
}

function loadEgg(string $path): array {
    $raw = file_get_contents($path);
    if ($raw === false) throw new RuntimeException('EGG_FILE_READ_FAILED');
    $data = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($data)) throw new RuntimeException('EGG_JSON_INVALID');
    return $data;
}

function upsertNest(string $name, string $author): Nest {
    $nest = Nest::query()->where('name', $name)->first();
    if (!$nest) {
        $nest = new Nest();
        $nest->uuid = Uuid::uuid4()->toString();
        $nest->author = $author;
        $nest->name = $name;
        $nest->description = 'Auto-created by Celine VPS MENU';
        $nest->save();
    }
    return $nest;
}

function importEgg(array $data, Nest $nest, string $fallbackAuthor): Egg {
    $name = trim((string)($data['name'] ?? ''));
    if ($name === '') throw new RuntimeException('EGG_NAME_EMPTY');

    $egg = Egg::query()
        ->where('nest_id', $nest->id)
        ->where('name', $name)
        ->first();

    if (!$egg) {
        $egg = new Egg();
        $egg->uuid = Uuid::uuid4()->toString();
        $egg->nest_id = $nest->id;
    }

    $author = trim((string)($data['author'] ?? $fallbackAuthor));
    if (!filter_var($author, FILTER_VALIDATE_EMAIL)) $author = $fallbackAuthor;

    $config = is_array($data['config'] ?? null) ? $data['config'] : [];
    $scripts = is_array($data['scripts'] ?? null) ? $data['scripts'] : [];
    $installation = is_array($scripts['installation'] ?? null)
        ? $scripts['installation']
        : [];

    $images = $data['docker_images'] ?? ($data['images'] ?? []);
    if (!is_array($images)) $images = [];

    $egg->author = $author;
    $egg->name = $name;
    $egg->description = $data['description'] ?? null;
    $egg->features = is_array($data['features'] ?? null) ? $data['features'] : null;
    $egg->docker_images = $images;
    $egg->force_outgoing_ip = (bool)($data['force_outgoing_ip'] ?? false);
    $egg->file_denylist = is_array($data['file_denylist'] ?? null)
        ? $data['file_denylist']
        : [];
    $egg->config_files = is_string($config['files'] ?? null)
        ? $config['files']
        : json_encode($config['files'] ?? new stdClass());
    $egg->config_startup = is_string($config['startup'] ?? null)
        ? $config['startup']
        : json_encode($config['startup'] ?? new stdClass());
    $egg->config_logs = is_string($config['logs'] ?? null)
        ? $config['logs']
        : json_encode($config['logs'] ?? new stdClass());
    $egg->config_stop = (string)($config['stop'] ?? '');
    $egg->config_from = null;
    $egg->startup = (string)($data['startup'] ?? '');
    $egg->script_is_privileged = (bool)($installation['privileged'] ?? false);
    $egg->script_install = (string)($installation['script'] ?? '');
    $egg->script_entry = (string)($installation['entrypoint'] ?? 'bash');
    $egg->script_container = (string)($installation['container'] ?? 'debian:bookworm-slim');
    $egg->copy_script_from = null;
    $egg->save();

    EggVariable::query()->where('egg_id', $egg->id)->delete();

    foreach (($data['variables'] ?? []) as $variable) {
        if (!is_array($variable)) continue;
        $env = trim((string)($variable['env_variable'] ?? ''));
        if ($env === '') continue;

        $row = new EggVariable();
        $row->egg_id = $egg->id;
        $row->name = (string)($variable['name'] ?? $env);
        $row->description = (string)($variable['description'] ?? '');
        $row->env_variable = $env;
        $row->default_value = (string)($variable['default_value'] ?? '');
        $row->user_viewable = (bool)($variable['user_viewable'] ?? true);
        $row->user_editable = (bool)($variable['user_editable'] ?? true);
        $row->rules = (string)($variable['rules'] ?? 'nullable|string');
        if (property_exists($row, 'field_type') || in_array('field_type', $row->getFillable(), true)) {
            $row->field_type = (string)($variable['field_type'] ?? 'text');
        }
        $row->save();
    }

    return $egg;
}

try {
    $mode = $argv[1] ?? '';

    if ($mode === 'prepare') {
        $nodePath = (string)($argv[2] ?? '');
        $pythonPath = (string)($argv[3] ?? '');
        $locationShort = (string)($argv[4] ?? 'MYML');
        $locationLong = (string)($argv[5] ?? 'Celine');

        $result = DB::transaction(function () use ($nodePath, $pythonPath, $locationShort, $locationLong) {
            $location = Location::query()->where('short', $locationShort)->first();
            if (!$location) {
                $location = new Location();
                $location->short = $locationShort;
                $location->long = $locationLong;
                $location->save();
            }

            $author = 'celine@example.com';
            $nodeNest = upsertNest('Celine NodeJS', $author);
            $pythonNest = upsertNest('Celine Python', $author);

            $nodeEgg = importEgg(loadEgg($nodePath), $nodeNest, $author);
            $pythonEgg = importEgg(loadEgg($pythonPath), $pythonNest, $author);

            return [
                'ok' => true,
                'location_id' => (int)$location->id,
                'node_nest_id' => (int)$nodeNest->id,
                'node_egg_id' => (int)$nodeEgg->id,
                'python_nest_id' => (int)$pythonNest->id,
                'python_egg_id' => (int)$pythonEgg->id,
            ];
        });

        out($result);
    }

    if ($mode === 'nodeid') {
        $fqdn = strtolower(trim((string)($argv[2] ?? '')));
        $node = Node::query()->whereRaw('LOWER(fqdn) = ?', [$fqdn])->orderByDesc('id')->first();
        if (!$node) out(['ok' => false, 'error' => 'NODE_NOT_FOUND'], 2);
        out(['ok' => true, 'node_id' => (int)$node->id]);
    }

    if ($mode === 'alloc') {
        $nodeId = (int)($argv[2] ?? 0);
        $ip = trim((string)($argv[3] ?? ''));
        $start = max(1024, (int)($argv[4] ?? 3000));
        $count = max(1, min(1000, (int)($argv[5] ?? 100)));

        if ($nodeId <= 0 || filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false) {
            out(['ok' => false, 'error' => 'ALLOC_INPUT_INVALID'], 2);
        }

        $created = 0;
        DB::transaction(function () use ($nodeId, $ip, $start, $count, &$created) {
            for ($port = $start; $port < $start + $count; $port++) {
                $exists = Allocation::query()
                    ->where('node_id', $nodeId)
                    ->where('ip', $ip)
                    ->where('port', $port)
                    ->exists();

                if ($exists) continue;

                $row = new Allocation();
                $row->node_id = $nodeId;
                $row->ip = $ip;
                $row->ip_alias = null;
                $row->port = $port;
                $row->notes = 'Celine VPS MENU';
                $row->save();
                $created++;
            }
        });

        out(['ok' => true, 'created' => $created, 'start' => $start, 'count' => $count]);
    }

    out(['ok' => false, 'error' => 'UNKNOWN_MODE'], 2);
} catch (Throwable $e) {
    out([
        'ok' => false,
        'error' => $e->getMessage(),
        'class' => get_class($e),
    ], 1);
}
`
}

function parseLastJson(stdout = '') {
  const rows = cleanAnsi(stdout)
    .split('\n')
    .map((row) => row.trim())
    .filter(Boolean)

  for (let i = rows.length - 1; i >= 0; i--) {
    try {
      const value = JSON.parse(rows[i])
      if (value && typeof value === 'object') return value
    } catch {}
  }

  return null
}

async function preparePanelResources(conn, {
  jobId,
  panelDomain,
  nodeDomain,
  ramMb,
  ipvps
}) {
  const remoteDir = `/root/.celine-vpsmenu/${jobId}`
  await execSsh(conn, `mkdir -p ${shQuote(remoteDir)} && chmod 700 ${shQuote(remoteDir)}`)

  const nodeEggPath = `${remoteDir}/nodejs.json`
  const pythonEggPath = `${remoteDir}/python.json`
  const helperPath = `${remoteDir}/setup.php`

  await Promise.all([
    sftpWrite(conn, nodeEggPath, Buffer.from(JSON.stringify(NODE_EGG, null, 2))),
    sftpWrite(conn, pythonEggPath, Buffer.from(JSON.stringify(PYTHON_EGG, null, 2))),
    sftpWrite(conn, helperPath, Buffer.from(remoteSetupPhp()))
  ])

  const prepareCmd = [
    'php',
    shQuote(helperPath),
    'prepare',
    shQuote(nodeEggPath),
    shQuote(pythonEggPath),
    shQuote(MEYMELL_LOCATION_SHORT),
    shQuote(MEYMELL_LOCATION_NAME)
  ].join(' ')

  const preparedResult = await execSsh(conn, prepareCmd, { timeoutMs: 120_000 })
  const prepared = parseLastJson(preparedResult.stdout)

  if (!prepared?.ok || !prepared.location_id) {
    throw new Error(`AUTO_RESOURCE_PREPARE_FAILED: ${prepared?.error || preparedResult.stdout || preparedResult.stderr}`)
  }

  const locationId = Number(prepared.location_id)
  const nodeName = MEYMELL_NODE_NAME
  const description = MEYMELL_NODE_DESCRIPTION

  // Official p:node:make options; idempotency handled by checking existing FQDN first.
  const findExisting = await execSsh(
    conn,
    `php ${shQuote(helperPath)} nodeid ${shQuote(nodeDomain)}`,
    { timeoutMs: 60_000 }
  ).catch(() => ({ stdout: '' }))

  const existing = parseLastJson(findExisting.stdout)
  let nodeId = Number(existing?.node_id || 0)

  if (!nodeId) {
    const makeNode = [
      'cd /var/www/pterodactyl &&',
      'php artisan p:node:make',
      `--name=${shQuote(nodeName)}`,
      `--description=${shQuote(description)}`,
      `--locationId=${shQuote(String(locationId))}`,
      `--fqdn=${shQuote(nodeDomain)}`,
      '--public=1',
      '--scheme=https',
      '--proxy=0',
      '--maintenance=0',
      `--maxMemory=${shQuote(String(ramMb))}`,
      '--overallocateMemory=0',
      `--maxDisk=${shQuote(String(ramMb))}`,
      '--overallocateDisk=0',
      '--uploadSize=100',
      '--daemonListeningPort=8080',
      '--daemonSFTPPort=2022',
      `--daemonBase=${shQuote('/var/lib/pterodactyl/volumes')}`
    ].join(' ')

    await execSsh(conn, makeNode, { timeoutMs: 120_000 })

    const findCreated = await execSsh(
      conn,
      `php ${shQuote(helperPath)} nodeid ${shQuote(nodeDomain)}`,
      { timeoutMs: 60_000 }
    )

    const created = parseLastJson(findCreated.stdout)
    nodeId = Number(created?.node_id || 0)
    if (!nodeId) throw new Error('NODE_ID_NOT_FOUND_AFTER_CREATE')
  }

  const allocResult = await execSsh(
    conn,
    `php ${shQuote(helperPath)} alloc ${shQuote(String(nodeId))} ${shQuote(ipvps)} ${shQuote(String(ALLOC_START))} ${shQuote(String(ALLOC_COUNT))}`,
    { timeoutMs: 90_000 }
  )

  const allocations = parseLastJson(allocResult.stdout)
  if (!allocations?.ok) {
    throw new Error(`ALLOCATION_CREATE_FAILED: ${allocations?.error || allocResult.stdout}`)
  }

  const configCmd = [
    'mkdir -p /etc/pterodactyl &&',
    `cd /var/www/pterodactyl && php artisan p:node:configuration ${shQuote(String(nodeId))}`,
    '> /etc/pterodactyl/config.yml &&',
    'chmod 600 /etc/pterodactyl/config.yml &&',
    'systemctl enable wings >/dev/null 2>&1 || true;',
    'systemctl restart wings;',
    'sleep 2;',
    'systemctl is-active wings'
  ].join(' ')

  const wings = await execSsh(conn, configCmd, { timeoutMs: 90_000 })
  const wingsActive = /active/i.test(wings.stdout)

  await execSsh(conn, `rm -rf ${shQuote(remoteDir)}`, { timeoutMs: 30_000 }).catch(() => {})

  return {
    locationId,
    nodeId,
    nodeEggId: Number(prepared.node_egg_id || 0),
    pythonEggId: Number(prepared.python_egg_id || 0),
    allocationsCreated: Number(allocations.created || 0),
    allocationStart: Number(allocations.start || ALLOC_START),
    allocationCount: Number(allocations.count || ALLOC_COUNT),
    wingsActive,
    panelDomain,
    nodeDomain
  }
}


function manualDomainRow() {
  const domain = normalizeRootDomain(CLOUDFLARE_ROOT_DOMAIN)
  const zoneId = String(CLOUDFLARE_ZONE_ID || '').trim()
  const apiToken = String(CLOUDFLARE_API_TOKEN || '').trim()

  const placeholder =
    !domain ||
    /ISI_DOMAIN/i.test(String(CLOUDFLARE_ROOT_DOMAIN || '')) ||
    /ISI_ZONE/i.test(zoneId) ||
    /ISI_API/i.test(apiToken)

  if (placeholder || !/^[a-f0-9]{16,64}$/i.test(zoneId) || apiToken.length < 20) {
    return null
  }

  return { domain, zoneId, apiToken }
}

function configuredFqdn(host = '') {
  const row = manualDomainRow()
  if (!row) return ''

  const raw = String(host || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/[^a-z0-9.-]/g, '')

  if (!raw) return ''
  if (raw === row.domain || raw.endsWith(`.${row.domain}`)) {
    return normalizeHostname(raw)
  }
  return normalizeHostname(`${raw}.${row.domain}`)
}

async function cfRequest(domainRow, pathName, {
  method = 'GET',
  body = null
} = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20_000)
  timer.unref?.()

  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4${pathName}`,
      {
        method,
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${domainRow.apiToken}`,
          'Content-Type': 'application/json'
        },
        ...(body ? { body: JSON.stringify(body) } : {})
      }
    )

    const data = await response.json().catch(() => ({}))
    if (!response.ok || data?.success === false) {
      const message =
        data?.errors?.[0]?.message ||
        data?.messages?.[0]?.message ||
        `CLOUDFLARE_HTTP_${response.status}`
      const error = new Error(message)
      error.status = response.status
      throw error
    }

    return data
  } finally {
    clearTimeout(timer)
  }
}

async function verifyDomainRow(row) {
  const result = await cfRequest(row, `/zones/${encodeURIComponent(row.zoneId)}`)
  const actual = normalizeRootDomain(result?.result?.name || '')
  if (!actual) throw new Error('CLOUDFLARE_ZONE_NAME_EMPTY')
  if (actual !== row.domain) {
    throw new Error(`ZONE_DOMAIN_MISMATCH:${actual}`)
  }
  return actual
}

async function upsertDnsRecord(row, fqdn, rawIp) {
  const name = normalizeHostname(fqdn)
  const normalized = normalizeIp(rawIp)
  if (!name || !normalized.ip) throw new Error('DNS_RECORD_INPUT_INVALID')

  const type = normalized.version === 6 ? 'AAAA' : 'A'
  const query = new URLSearchParams({ type, name })

  const list = await cfRequest(
    row,
    `/zones/${encodeURIComponent(row.zoneId)}/dns_records?${query.toString()}`
  )

  const existing = Array.isArray(list?.result) ? list.result[0] : null
  const payload = {
    type,
    name,
    content: normalized.ip,
    ttl: 1,
    proxied: false
  }

  const result = existing?.id
    ? await cfRequest(
        row,
        `/zones/${encodeURIComponent(row.zoneId)}/dns_records/${encodeURIComponent(existing.id)}`,
        { method: 'PUT', body: payload }
      )
    : await cfRequest(
        row,
        `/zones/${encodeURIComponent(row.zoneId)}/dns_records`,
        { method: 'POST', body: payload }
      )

  return {
    name: normalizeHostname(result?.result?.name || name) || name,
    ip: String(result?.result?.content || normalized.ip),
    type: String(result?.result?.type || type),
    proxied: Boolean(result?.result?.proxied),
    updated: Boolean(existing?.id)
  }
}


async function deleteARecord(row, fqdn) {
  const name = normalizeHostname(fqdn)
  if (!name) throw new Error('DNS_RECORD_NAME_INVALID')

  // Hapus A maupun AAAA dengan nama yang sama.
  const query = new URLSearchParams({ name })
  const list = await cfRequest(
    row,
    `/zones/${encodeURIComponent(row.zoneId)}/dns_records?${query.toString()}`
  )

  const records = (Array.isArray(list?.result) ? list.result : [])
    .filter((record) => record?.type === 'A' || record?.type === 'AAAA')

  if (!records.length) return { name, deleted: 0 }

  let deleted = 0
  for (const record of records) {
    if (!record?.id) continue
    await cfRequest(
      row,
      `/zones/${encodeURIComponent(row.zoneId)}/dns_records/${encodeURIComponent(record.id)}`,
      { method: 'DELETE' }
    )
    deleted++
  }

  return { name, deleted }
}

function domainRowForFqdn(_ownerId, fqdn) {
  const row = manualDomainRow()
  const name = normalizeHostname(fqdn)
  if (!row || !name) return null

  return (
    name === row.domain ||
    name.endsWith(`.${row.domain}`)
  ) ? row : null
}

async function ensureInstallDns(ownerId, domains, ip) {
  const results = []

  for (const fqdn of domains) {
    const row = domainRowForFqdn(ownerId, fqdn)
    if (!row) {
      results.push({ fqdn, managed: false })
      continue
    }

    const record = await upsertDnsRecord(row, fqdn, ip)
    results.push({ fqdn, managed: true, record })
  }

  return results
}

function panelInstallerHandler({
  panelDomain,
  adminPassword,
  adminEmail,
  adminUsername = 'celine'
}) {
  return ({ window, writeOnce }) => {
    if (/Input\s*0\s*-\s*6/i.test(window) || /Input 0-6/i.test(window)) {
      writeOnce(
        'panel-main-sequence',
        [
          '0',
          '',
          '',
          '1248',
          'Asia/Jakarta',
          adminEmail,
          adminEmail,
          adminUsername,
          'Celine',
          'Panel',
          adminPassword,
          panelDomain,
          'y',
          'y',
          'y',
          'y',
          'y',
          '',
          '1',
          ''
        ].join('\n')
      )
    }

    if (/Select the appropriate number/i.test(window)) {
      writeOnce('panel-select-number', '1\n')
    }

    if (/Still assume SSL/i.test(window)) {
      writeOnce('panel-assume-ssl', 'y\n')
    }

    if (/Please read the Terms of Service/i.test(window)) {
      writeOnce('panel-tos', 'y\n')
    }
  }
}

function wingsInstallerHandler({
  panelDomain,
  nodeDomain,
  adminEmail
}) {
  return ({ window, writeOnce }) => {
    if (/Input\s*0\s*-\s*6/i.test(window) || /Input 0-6/i.test(window)) {
      writeOnce(
        'wings-main-sequence',
        [
          '1',
          'y',
          'y',
          'y',
          panelDomain,
          'y',
          'user',
          '1248',
          'y',
          nodeDomain,
          'y',
          adminEmail,
          'y',
          ''
        ].join('\n')
      )
    }

    if (/automatically configure HTTPS using Let's Encrypt/i.test(window)) {
      writeOnce('wings-https', 'y\n')
    }

    if (/Please read the Terms of Service/i.test(window)) {
      writeOnce('wings-tos', 'y\n')
    }
  }
}

function uninstallHandler() {
  return ({ window, writeOnce }) => {
    if (/Input\s*0\s*-\s*6/i.test(window) || /Input 0-6/i.test(window)) {
      writeOnce('uninstall-select', '6\n')
    }
    if (/Do you want to remove panel\?/i.test(window)) {
      writeOnce('uninstall-panel', 'y\n')
    }
    if (/Do you want to remove Wings \(daemon\)\?/i.test(window)) {
      writeOnce('uninstall-wings', 'y\n')
    }
    if (/Continue with uninstallation\?/i.test(window)) {
      writeOnce('uninstall-continue', 'y\n')
    }
    if (/Choose the panel database/i.test(window)) {
      writeOnce('uninstall-database', '\n')
    }
    if (/Database called panel has been detected/i.test(window)) {
      writeOnce('uninstall-confirm-db', 'y\n')
    }
    if (/User called pterodactyl has been detected/i.test(window)) {
      writeOnce('uninstall-confirm-user', 'y\n')
    }
  }
}

async function stage(ctx, job, name, detail = '') {
  job.stage = name
  job.updatedAt = Date.now()
  console.log(
    `[VPSMENU ${job.type.toUpperCase()}] job=${job.id} user=${job.ownerId} ip=${job.ip} stage=${name}`
  )

  return richInfo(ctx, {
    title: `VPS MENU • ${name}`,
    icon: 'refresh',
    rows: [
      ['id', 'Job', `<code>${esc(job.id)}</code>`],
      ['premium', 'Userbot', ctx.self?.username
        ? `<b>@${esc(ctx.self.username)}</b>`
        : `<code>${Number(ctx.self?.id || 0)}</code>`],
      ['database', 'VPS', `<code>${esc(job.ip)}</code>`],
      ['status', 'Status', '<b>PROCESSING</b>']
    ],
    quote: detail || 'Proses berjalan di background. Job VPS lain tetap bisa berjalan bersamaan.'
  }).catch(() => null)
}

function releaseJob(job) {
  if (!job) return
  state.jobs.delete(job.id)
  if (state.ipLocks.get(job.ip) === job.id) {
    state.ipLocks.delete(job.ip)
  }
}

function reserveJob({
  ownerId,
  chatId,
  ip,
  type
}) {
  const existingId = state.ipLocks.get(ip)
  if (existingId) {
    const existing = state.jobs.get(existingId)
    if (existing) {
      const error = new Error(`VPS_SEDANG_DIPROSES:${existing.id}`)
      error.code = 'VPS_BUSY'
      error.existing = existing
      throw error
    }
    state.ipLocks.delete(ip)
  }

  const job = {
    id: makeJobId(),
    ownerId: Number(ownerId),
    chatId: Number(chatId),
    ip,
    type,
    stage: 'QUEUED',
    startedAt: Date.now(),
    updatedAt: Date.now()
  }

  state.jobs.set(job.id, job)
  state.ipLocks.set(ip, job.id)
  return job
}

async function runInstallJob(ctx, input) {
  const {
    ip,
    password,
    panelDomain,
    nodeDomain,
    ramMb
  } = input

  const job = reserveJob({
    ownerId: ctx.self.id,
    chatId: ctx.msg.chat.id,
    ip,
    type: 'install'
  })

  let conn = null
  const adminUsername = 'celine'
  // Installer Pterodactyl umumnya memvalidasi password cukup panjang.
  // Gunakan password kuat sementara saat instalasi, lalu setelah panel siap
  // credential dipaksa menjadi username meymell + password 5 karakter campuran.
  const installerPassword = randomPassword(18)
  const adminPassword = randomPanelPassword(5)
  const adminEmail = `admin@${panelDomain.split('.').slice(-2).join('.')}`

  try {
    await stage(ctx, job, 'DNS', 'Jika domain tersimpan di VPS MENU, A record panel dan node dibuat/diupdate otomatis.')
    const dns = await ensureInstallDns(
      ctx.self.id,
      [panelDomain, nodeDomain],
      ip
    )

    if (dns.some((row) => row.managed)) {
      await sleep(8000)
    }

    await stage(ctx, job, 'SSH CONNECT', 'Menghubungkan ke VPS sebagai root. Password tidak disimpan ke database.')
    conn = await connectSsh({
      host: ip,
      password
    })

    await execSsh(
      conn,
      'id -u && uname -a && command -v curl && command -v bash',
      { timeoutMs: 30_000 }
    )

    await stage(ctx, job, 'INSTALL PANEL', 'Mengikuti alur installer Pterodactyl dari script sumber.')
    await runInteractive(
      conn,
      `bash <(curl -fsSL ${shQuote(INSTALLER)})`,
      panelInstallerHandler({
        panelDomain,
        adminPassword: installerPassword,
        adminEmail,
        adminUsername
      })
    )

    await stage(ctx, job, 'SET CREDENTIAL', 'Mengatur username panel Celine dan password acak 5 karakter huruf + angka.')
    await forcePanelCredentials(conn, {
      email: adminEmail,
      username: adminUsername,
      password: adminPassword,
      jobId: job.id
    })

    await stage(ctx, job, 'INSTALL WINGS', 'Panel selesai. Sekarang Wings dipasang pada VPS yang sama.')
    await runInteractive(
      conn,
      `bash <(curl -fsSL ${shQuote(INSTALLER)})`,
      wingsInstallerHandler({
        panelDomain,
        nodeDomain,
        adminEmail
      })
    )

    await stage(ctx, job, 'AUTO SETUP', 'Membuat Location Celine, Node Celine, allocations, lalu mengisi Egg Celine NodeJS dan Celine Python.')
    const resources = await preparePanelResources(conn, {
      jobId: job.id,
      panelDomain,
      nodeDomain,
      ramMb,
      ipvps: ip
    })

    job.stage = 'DONE'
    job.updatedAt = Date.now()

    await saveHistory(ctx.self.id, {
      jobId: job.id,
      type: 'install',
      ip,
      panelDomain,
      nodeDomain,
      ramMb,
      status: 'success',
      nodeId: resources.nodeId,
      locationId: resources.locationId,
      nodeEggId: resources.nodeEggId,
      pythonEggId: resources.pythonEggId
    })

    await richInfo(ctx, {
      title: 'INSTALL PANEL SELESAI',
      icon: 'check',
      rows: [
        ['id', 'Job', `<code>${esc(job.id)}</code>`],
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['link', 'Panel', `<code>https://${esc(panelDomain)}</code>`],
        ['link', 'Node', `<code>${esc(nodeDomain)}</code>`],
        ['user', 'Username', `<code>${esc(adminUsername)}</code>`],
        ['lock', 'Password Panel', `<code>${esc(adminPassword)}</code>`],
        ['database', 'RAM Node', `<b>${ramMb} MB</b>`],
        ['folder', 'Location', `<b>${esc(MEYMELL_LOCATION_NAME)} • ID ${resources.locationId}</b>`],
        ['module', 'Node', `<b>${esc(MEYMELL_NODE_NAME)} • ID ${resources.nodeId}</b>`],
        ['module', 'Egg NodeJS', `<b>READY • ID ${resources.nodeEggId}</b>`],
        ['module', 'Egg Python', `<b>READY • ID ${resources.pythonEggId}</b>`],
        ['database', 'Allocations', `<b>${resources.allocationStart}-${resources.allocationStart + resources.allocationCount - 1}</b>`],
        ['status', 'Wings', resources.wingsActive ? '<b>ACTIVE</b>' : '<b>CHECK REQUIRED</b>']
      ],
      quote: 'Username panel tetap celine. Password dibuat random 5 karakter huruf + angka untuk setiap install.',
      replyMarkup: installResultButtons({
        panelDomain,
        nodeDomain,
        username: adminUsername,
        password: adminPassword
      })
    })
  } catch (error) {
    job.stage = 'FAILED'
    job.updatedAt = Date.now()

    await saveHistory(ctx.self.id, {
      jobId: job.id,
      type: 'install',
      ip,
      panelDomain,
      nodeDomain,
      ramMb,
      status: 'failed',
      error: errText(error)
    }).catch(() => {})

    await richInfo(ctx, {
      title: 'INSTALL PANEL GAGAL',
      icon: 'cancel',
      rows: [
        ['id', 'Job', `<code>${esc(job.id)}</code>`],
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['folder', 'Stage', `<b>${esc(job.stage)}</b>`],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ],
      quote: 'Job VPS lain tidak ikut terhenti. Periksa IP, password root, DNS, port 22/80/443, dan log VPS.'
    }).catch(() => {})
  } finally {
    try { conn?.end?.() } catch {}
    releaseJob(job)
  }
}

async function runUninstallJob(ctx, input) {
  const {
    ip,
    password
  } = input

  const job = reserveJob({
    ownerId: ctx.self.id,
    chatId: ctx.msg.chat.id,
    ip,
    type: 'uninstall'
  })

  let conn = null

  try {
    await stage(ctx, job, 'SSH CONNECT', 'Menghubungkan ke VPS untuk uninstall Panel + Wings.')
    conn = await connectSsh({
      host: ip,
      password
    })

    await stage(ctx, job, 'UNINSTALL PANEL', 'Panel, Wings, database panel, dan user database akan mengikuti alur uninstall installer.')
    await runInteractive(
      conn,
      `bash <(curl -fsSL ${shQuote(INSTALLER)})`,
      uninstallHandler()
    )

    job.stage = 'DONE'
    job.updatedAt = Date.now()

    await saveHistory(ctx.self.id, {
      jobId: job.id,
      type: 'uninstall',
      ip,
      status: 'success'
    })

    await richInfo(ctx, {
      title: 'UNINSTALL PANEL SELESAI',
      icon: 'check',
      rows: [
        ['id', 'Job', `<code>${esc(job.id)}</code>`],
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['status', 'Status', '<b>SELESAI</b>']
      ],
      quote: 'Proses uninstall telah selesai.'
    })
  } catch (error) {
    job.stage = 'FAILED'
    job.updatedAt = Date.now()

    await saveHistory(ctx.self.id, {
      jobId: job.id,
      type: 'uninstall',
      ip,
      status: 'failed',
      error: errText(error)
    }).catch(() => {})

    await richInfo(ctx, {
      title: 'UNINSTALL PANEL GAGAL',
      icon: 'cancel',
      rows: [
        ['id', 'Job', `<code>${esc(job.id)}</code>`],
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ]
    }).catch(() => {})
  } finally {
    try { conn?.end?.() } catch {}
    releaseJob(job)
  }
}

async function vpsMenu(ctx) {
  const active = [...state.jobs.values()]
    .filter((job) => Number(job.ownerId) === Number(ctx.self.id))
  const cf = manualDomainRow()

  return richInfo(ctx, {
    title: 'MEYMELL VPS MENU',
    icon: 'admin',
    rows: [
      ['code', 'Install Panel', `<code>${esc(ctx.prefix)}installpanel ipvps|pwvps|domainpanel|nodedomainpanel|ram</code>`],
      ['code', 'Uninstall Panel', `<code>${esc(ctx.prefix)}uninstallpanel ipvps|pwvps</code>`],
      ['code', 'Create Domain', `<code>${esc(ctx.prefix)}subdo nama|ip</code> / <code>${esc(ctx.prefix)}createdomain nama|ip</code>`],
      ['code', 'Delete Domain', `<code>${esc(ctx.prefix)}delsubdo nama</code> / <code>${esc(ctx.prefix)}deldomain nama</code>`],
      ['code', 'Ganti Password VPS', `<code>${esc(ctx.prefix)}setpwvps ipvps|pwvps|pwbaru</code>`],
      ['code', 'Reboot VPS', `<code>${esc(ctx.prefix)}reboot ipvps|pwvps</code>`],
      ['code', 'Status Job', `<code>${esc(ctx.prefix)}vpsstatus</code>`],
      ['link', 'Cloudflare Root', cf ? `<code>${esc(cf.domain)}</code>` : '<b>BELUM DIISI DI MODULE</b>'],
      ['status', 'Job Aktif', `<b>${active.length}</b>`],
      ['folder', 'Location', `<b>${esc(MEYMELL_LOCATION_NAME)}</b>`],
      ['module', 'Node', `<b>${esc(MEYMELL_NODE_NAME)}</b>`],
      ['module', 'Auto Egg', '<b>MEYMELL NODEJS + MEYMELL PYTHON</b>'],
      ['database', 'Auto Allocation', `<b>${ALLOC_START}-${ALLOC_START + ALLOC_COUNT - 1}</b>`]
    ],
    quote: 'Bisa dipakai dari Pesan Tersimpan/Saved Messages. Setiap VPS punya SSH session + lock sendiri sehingga VPS berbeda bisa diproses bersamaan tanpa bentrok.'
  })
}

async function installPanelCommand(ctx) {
  const raw = String(ctx.rawArgs || '').trim()
  const parts = raw.split('|').map((x) => x.trim())

  if (parts.length !== 5) {
    return richInfo(ctx, {
      title: 'FORMAT INSTALL PANEL',
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(ctx.prefix)}installpanel ipvps|pwvps|domainpanel|nodedomainpanel|ram</code>`],
        ['database', 'RAM', '<b>4GB / 4096 / 4000 / legacy 40000</b>'],
        ['info', 'Contoh', `<code>${esc(ctx.prefix)}installpanel 1.2.3.4|password|panel.example.com|node.example.com|8GB</code>`]
      ],
      quote: 'Command berisi password VPS. Gunakan chat yang aman.'
    })
  }

  const [ip, password, rawPanel, rawNode, rawRam] = parts
  const panelDomain = normalizeHostname(rawPanel)
  const nodeDomain = normalizeHostname(rawNode)
  const ramMb = normalizeRamMb(rawRam)

  if (!isIPv4(ip)) {
    return richInfo(ctx, {
      title: 'IP VPS INVALID',
      icon: 'cancel',
      rows: [['database', 'IP', `<code>${esc(ip)}</code>`]]
    })
  }

  if (!password) {
    return richInfo(ctx, {
      title: 'PASSWORD VPS KOSONG',
      icon: 'cancel',
      rows: [['warning', 'Status', '<b>PASSWORD WAJIB</b>']]
    })
  }

  if (!panelDomain || !nodeDomain || panelDomain === nodeDomain) {
    return richInfo(ctx, {
      title: 'DOMAIN INVALID',
      icon: 'cancel',
      rows: [
        ['link', 'Panel', `<code>${esc(rawPanel)}</code>`],
        ['link', 'Node', `<code>${esc(rawNode)}</code>`]
      ],
      quote: 'Domain panel dan node harus berupa FQDN berbeda.'
    })
  }

  if (ramMb < 1024 || ramMb > 1_048_576) {
    return richInfo(ctx, {
      title: 'RAM INVALID',
      icon: 'cancel',
      rows: [
        ['database', 'Input', `<code>${esc(rawRam)}</code>`],
        ['info', 'Contoh', '<code>8GB</code> / <code>8192</code> / <code>80000</code>']
      ]
    })
  }

  await deleteCommand(ctx.client, ctx.msg)

  if (state.ipLocks.has(ip)) {
    const active = state.jobs.get(state.ipLocks.get(ip))
    return richInfo(ctx, {
      title: 'VPS SEDANG DIPROSES',
      icon: 'warning',
      rows: [
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['id', 'Job', `<code>${esc(active?.id || '-')}</code>`],
        ['folder', 'Stage', `<b>${esc(active?.stage || 'UNKNOWN')}</b>`]
      ],
      quote: 'Satu VPS tidak boleh diproses dua job sekaligus. VPS lain tetap bisa berjalan bersamaan.'
    })
  }

  void runInstallJob(ctx, {
    ip,
    password,
    panelDomain,
    nodeDomain,
    ramMb
  })

  return true
}

async function uninstallPanelCommand(ctx) {
  const raw = String(ctx.rawArgs || '').trim()
  const parts = raw.split('|').map((x) => x.trim())

  if (parts.length !== 2) {
    return richInfo(ctx, {
      title: 'FORMAT UNINSTALL PANEL',
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(ctx.prefix)}uninstallpanel ipvps|pwvps</code>`],
        ['info', 'Contoh', `<code>${esc(ctx.prefix)}uninstallpanel 1.2.3.4|password</code>`]
      ]
    })
  }

  const [ip, password] = parts
  if (!isIPv4(ip) || !password) {
    return richInfo(ctx, {
      title: 'DATA VPS INVALID',
      icon: 'cancel',
      rows: [['database', 'VPS', `<code>${esc(ip || '-')}</code>`]]
    })
  }

  await deleteCommand(ctx.client, ctx.msg)

  if (state.ipLocks.has(ip)) {
    const active = state.jobs.get(state.ipLocks.get(ip))
    return richInfo(ctx, {
      title: 'VPS SEDANG DIPROSES',
      icon: 'warning',
      rows: [
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['id', 'Job', `<code>${esc(active?.id || '-')}</code>`],
        ['folder', 'Stage', `<b>${esc(active?.stage || 'UNKNOWN')}</b>`]
      ]
    })
  }

  void runUninstallJob(ctx, {
    ip,
    password
  })

  return true
}

async function subdomainCommand(ctx) {
  const raw = String(ctx.rawArgs || '').trim()
  const row = manualDomainRow()

  if (!row) {
    return richInfo(ctx, {
      title: 'CLOUDFLARE BELUM DIISI',
      icon: 'warning',
      rows: [
        ['code', 'File', '<code>PyroUbot/modules/vpsmenu.js</code>'],
        ['link', 'Domain', '<code>CLOUDFLARE_ROOT_DOMAIN</code>'],
        ['database', 'Zone ID', '<code>CLOUDFLARE_ZONE_ID</code>'],
        ['lock', 'API Token', '<code>CLOUDFLARE_API_TOKEN</code>']
      ],
      quote: 'Isi config Cloudflare di bagian paling atas module.'
    })
  }

  if (!raw) {
    return richInfo(ctx, {
      title: 'FORMAT CREATE DOMAIN',
      icon: 'warning',
      rows: [
        ['code', 'Subdo', `<code>${esc(ctx.prefix)}subdo nama|ip</code>`],
        ['code', 'Alias', `<code>${esc(ctx.prefix)}createdomain nama|ip</code>`],
        ['info', 'IPv4', `<code>${esc(ctx.prefix)}subdo panel|1.2.3.4</code>`],
        ['info', 'IPv6', `<code>${esc(ctx.prefix)}subdo panel|2001:db8::1</code>`],
        ['link', 'Hasil', `<code>panel.${esc(row.domain)}</code>`]
      ],
      quote: 'Tidak perlu install panel dulu. Masukkan nama subdomain dan IP VPS/server mana pun.'
    })
  }

  const parsed = parseSubdomainCreateArgs(raw)
  const host = parsed.host
  const fqdn = configuredFqdn(host)
  const explicit = normalizeIp(parsed.ip)
  const fallback = normalizeIp(defaultSubdomainIp())
  const target = explicit.ip ? explicit : fallback

  if (!fqdn) {
    return richInfo(ctx, {
      title: 'NAMA DOMAIN INVALID',
      icon: 'cancel',
      rows: [['link', 'Nama', `<code>${esc(host || '-')}</code>`]],
      quote: 'Gunakan nama depan domain, misalnya: subdo panel|1.2.3.4'
    })
  }

  if (!target.ip) {
    return richInfo(ctx, {
      title: 'IP TARGET INVALID',
      icon: 'cancel',
      rows: [
        ['link', 'Domain', `<code>${esc(fqdn)}</code>`],
        ['database', 'IP', `<code>${esc(parsed.ip || '-')}</code>`],
        ['code', 'Format', `<code>${esc(ctx.prefix)}subdo nama|1.2.3.4</code>`]
      ],
      quote: 'IP bebas dan tidak terkait installpanel, tetapi alamat IP harus valid. IPv4 setiap blok harus 0-255; IPv6 juga didukung.'
    })
  }

  try {
    await verifyDomainRow(row)
    const result = await upsertDnsRecord(row, fqdn, target.ip)
    return richInfo(ctx, {
      title: 'DOMAIN BERHASIL DIBUAT',
      icon: 'check',
      rows: [
        ['link', 'Domain', `<code>${esc(result.name)}</code>`],
        ['database', 'IP', `<code>${esc(result.ip)}</code>`],
        ['folder', 'Record', `<b>${esc(result.type)}</b>`],
        ['status', 'Mode', `<b>${result.updated ? 'UPDATE' : 'CREATE'}</b>`],
        ['shield', 'Proxy', '<b>DNS ONLY • PROXY OFF</b>']
      ],
      quote: `Record dibuat langsung di Cloudflare zone ${row.domain}.`,
      replyMarkup: copyDomainButtons(result.name)
    })
  } catch (error) {
    return richInfo(ctx, {
      title: 'DOMAIN GAGAL',
      icon: 'cancel',
      rows: [
        ['link', 'Domain', `<code>${esc(fqdn)}</code>`],
        ['database', 'IP', `<code>${esc(target.ip)}</code>`],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ],
      quote: 'Request Cloudflare benar-benar dijalankan. Pastikan Zone ID, API Token, permission DNS:Edit, dan domain sesuai.'
    })
  }
}

async function deleteSubdomainCommand(ctx) {
  const row = manualDomainRow()
  if (!row) {
    return richInfo(ctx, {
      title: 'CLOUDFLARE BELUM DIISI',
      icon: 'warning',
      rows: [['code', 'Config', '<code>Isi domain + Zone ID + API Token di atas vpsmenu.js</code>']]
    })
  }

  const host = String(ctx.rawArgs || '').trim()
  const fqdn = configuredFqdn(host)
  if (!fqdn) {
    return richInfo(ctx, {
      title: 'FORMAT DELETE DOMAIN',
      icon: 'warning',
      rows: [
        ['code', 'Command', `<code>${esc(ctx.prefix)}delsubdo nama</code>`],
        ['code', 'Alias', `<code>${esc(ctx.prefix)}deldomain nama</code>`],
        ['info', 'Contoh', `<code>${esc(ctx.prefix)}delsubdo panel</code>`]
      ]
    })
  }

  try {
    const result = await deleteARecord(row, fqdn)
    return richInfo(ctx, {
      title: result.deleted ? 'DOMAIN DIHAPUS' : 'DOMAIN TIDAK DITEMUKAN',
      icon: result.deleted ? 'check' : 'warning',
      rows: [
        ['link', 'Domain', `<code>${esc(result.name)}</code>`],
        ['database', 'Record Dihapus', `<b>${result.deleted}</b>`]
      ]
    })
  } catch (error) {
    return richInfo(ctx, {
      title: 'DELETE DOMAIN GAGAL',
      icon: 'cancel',
      rows: [
        ['link', 'Domain', `<code>${esc(fqdn)}</code>`],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ]
    })
  }
}

async function runPasswordJob(ctx, { ip, password, newPassword }) {
  const job = reserveJob({
    ownerId: ctx.self.id,
    chatId: ctx.msg.chat.id,
    ip,
    type: 'setpw'
  })
  let conn = null

  try {
    await stage(ctx, job, 'SSH CONNECT', 'Menghubungkan ke VPS untuk mengganti password root.')
    conn = await connectSsh({ host: ip, password })

    const payload = Buffer.from(`root:${newPassword}\n`, 'utf8').toString('base64')
    await execSsh(
      conn,
      `printf %s ${shQuote(payload)} | base64 -d | chpasswd`,
      { timeoutMs: 45_000 }
    )

    job.stage = 'DONE'
    await saveHistory(ctx.self.id, { jobId: job.id, type: 'setpw', ip, status: 'success' })
    await richInfo(ctx, {
      title: 'PASSWORD VPS BERHASIL DIGANTI',
      icon: 'check',
      rows: [
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['lock', 'Password Baru', '<b>BERHASIL DITERAPKAN</b>'],
        ['id', 'Job', `<code>${esc(job.id)}</code>`]
      ],
      quote: 'Password tidak disimpan ke database VPS MENU.'
    })
  } catch (error) {
    job.stage = 'FAILED'
    await saveHistory(ctx.self.id, { jobId: job.id, type: 'setpw', ip, status: 'failed', error: errText(error) }).catch(() => {})
    await richInfo(ctx, {
      title: 'GANTI PASSWORD VPS GAGAL',
      icon: 'cancel',
      rows: [
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ]
    }).catch(() => {})
  } finally {
    try { conn?.end?.() } catch {}
    releaseJob(job)
  }
}

async function setPwVpsCommand(ctx) {
  const parts = String(ctx.rawArgs || '').trim().split('|').map((x) => x.trim())
  if (parts.length !== 3) {
    return richInfo(ctx, {
      title: 'FORMAT SET PASSWORD VPS',
      icon: 'warning',
      rows: [['code', 'Command', `<code>${esc(ctx.prefix)}setpwvps ipvps|pwvps|pwbaru</code>`]]
    })
  }

  const [ip, password, newPassword] = parts
  if (!isIPv4(ip) || !password || newPassword.length < 6 || newPassword.length > 128 || /[\r\n]/.test(newPassword)) {
    return richInfo(ctx, {
      title: 'DATA PASSWORD INVALID',
      icon: 'cancel',
      rows: [
        ['database', 'VPS', `<code>${esc(ip || '-')}</code>`],
        ['lock', 'Password Baru', '<b>MINIMAL 6 KARAKTER</b>']
      ]
    })
  }

  await deleteCommand(ctx.client, ctx.msg)
  if (state.ipLocks.has(ip)) {
    const active = state.jobs.get(state.ipLocks.get(ip))
    return richInfo(ctx, {
      title: 'VPS SEDANG DIPROSES',
      icon: 'warning',
      rows: [
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['id', 'Job', `<code>${esc(active?.id || '-')}</code>`],
        ['folder', 'Stage', `<b>${esc(active?.stage || 'UNKNOWN')}</b>`]
      ]
    })
  }

  void runPasswordJob(ctx, { ip, password, newPassword })
  return true
}

async function runRebootJob(ctx, { ip, password }) {
  const job = reserveJob({
    ownerId: ctx.self.id,
    chatId: ctx.msg.chat.id,
    ip,
    type: 'reboot'
  })
  let conn = null

  try {
    await stage(ctx, job, 'SSH CONNECT', 'Menghubungkan ke VPS untuk reboot.')
    conn = await connectSsh({ host: ip, password })

    // --no-block mengirim perintah reboot lalu SSH boleh terputus tanpa dianggap gagal.
    await execSsh(
      conn,
      `nohup sh -c 'sleep 1; systemctl reboot --no-block || /sbin/reboot' >/dev/null 2>&1 &`,
      { timeoutMs: 15_000 }
    ).catch((error) => {
      const text = errText(error)
      if (!/closed|reset|eof|socket/i.test(text)) throw error
    })

    job.stage = 'DONE'
    await saveHistory(ctx.self.id, { jobId: job.id, type: 'reboot', ip, status: 'success' })
    await richInfo(ctx, {
      title: 'REBOOT VPS DIKIRIM',
      icon: 'check',
      rows: [
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['status', 'Status', '<b>REBOOTING</b>'],
        ['id', 'Job', `<code>${esc(job.id)}</code>`]
      ],
      quote: 'VPS biasanya kembali online dalam beberapa menit.'
    })
  } catch (error) {
    job.stage = 'FAILED'
    await saveHistory(ctx.self.id, { jobId: job.id, type: 'reboot', ip, status: 'failed', error: errText(error) }).catch(() => {})
    await richInfo(ctx, {
      title: 'REBOOT VPS GAGAL',
      icon: 'cancel',
      rows: [
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['warning', 'Error', `<code>${esc(errText(error))}</code>`]
      ]
    }).catch(() => {})
  } finally {
    try { conn?.end?.() } catch {}
    releaseJob(job)
  }
}

async function rebootCommand(ctx) {
  const parts = String(ctx.rawArgs || '').trim().split('|').map((x) => x.trim())
  if (parts.length !== 2) {
    return richInfo(ctx, {
      title: 'FORMAT REBOOT VPS',
      icon: 'warning',
      rows: [['code', 'Command', `<code>${esc(ctx.prefix)}reboot ipvps|pwvps</code>`]]
    })
  }

  const [ip, password] = parts
  if (!isIPv4(ip) || !password) {
    return richInfo(ctx, {
      title: 'DATA VPS INVALID',
      icon: 'cancel',
      rows: [['database', 'VPS', `<code>${esc(ip || '-')}</code>`]]
    })
  }

  await deleteCommand(ctx.client, ctx.msg)
  if (state.ipLocks.has(ip)) {
    const active = state.jobs.get(state.ipLocks.get(ip))
    return richInfo(ctx, {
      title: 'VPS SEDANG DIPROSES',
      icon: 'warning',
      rows: [
        ['database', 'VPS', `<code>${esc(ip)}</code>`],
        ['id', 'Job', `<code>${esc(active?.id || '-')}</code>`],
        ['folder', 'Stage', `<b>${esc(active?.stage || 'UNKNOWN')}</b>`]
      ]
    })
  }

  void runRebootJob(ctx, { ip, password })
  return true
}

async function statusCommand(ctx) {
  const jobs = [...state.jobs.values()]
    .filter((job) => Number(job.ownerId) === Number(ctx.self.id))
    .sort((a, b) => a.startedAt - b.startedAt)

  if (!jobs.length) {
    return richInfo(ctx, {
      title: 'VPS JOB STATUS',
      icon: 'status',
      rows: [['check', 'Job Aktif', '<b>0</b>']],
      quote: 'Tidak ada install/uninstall yang sedang berjalan.'
    })
  }

  const rows = jobs.slice(0, 12).map((job) => [
    'status',
    job.id,
    `<b>${esc(job.type.toUpperCase())}</b> • <code>${esc(job.ip)}</code> • ${esc(job.stage)}`
  ])

  return richInfo(ctx, {
    title: 'VPS JOB STATUS',
    icon: 'status',
    rows,
    quote: jobs.length > 12
      ? `Menampilkan 12 dari ${jobs.length} job aktif.`
      : `${jobs.length} job aktif.`
  })
}

export default function register({ registry }) {
  registry.register(['vpsmenu', 'vps'], vpsMenu, {
    primary: 'vpsmenu',
    description: 'Celine VPS MENU: install panel, Cloudflare domain, password VPS, reboot, status.',
    usage: '{prefix}vpsmenu',
    emoji: 'admin'
  })

  registry.register(['installpanel'], installPanelCommand, {
    description: 'Install Panel + Wings + Celine Location + Celine Node + allocations + NodeJS/Python eggs.',
    usage: '{prefix}installpanel ipvps|pwvps|domainpanel|nodedomainpanel|ram',
    emoji: 'rocket'
  })

  registry.register(['uninstallpanel'], uninstallPanelCommand, {
    description: 'Uninstall Pterodactyl Panel + Wings dari VPS.',
    usage: '{prefix}uninstallpanel ipvps|pwvps',
    emoji: 'cancel'
  })

  registry.register(['subdo', 'subo', 'createdomain', 'createsubdomain'], subdomainCommand, {
    description: 'Create/update A/AAAA Cloudflare DNS-only langsung dari nama + IP bebas.',
    usage: '{prefix}subdo nama|ip',
    emoji: 'link'
  })

  registry.register(['delsubdo', 'deldomain', 'deletesubdomain'], deleteSubdomainCommand, {
    description: 'Hapus A record subdomain Cloudflare.',
    usage: '{prefix}delsubdo nama',
    emoji: 'cancel'
  })

  registry.register(['setpwvps'], setPwVpsCommand, {
    description: 'Ganti password root VPS melalui SSH.',
    usage: '{prefix}setpwvps ipvps|pwvps|pwbaru',
    emoji: 'lock'
  })

  registry.register(['reboot', 'rebootvps'], rebootCommand, {
    description: 'Reboot VPS melalui SSH.',
    usage: '{prefix}reboot ipvps|pwvps',
    emoji: 'refresh'
  })

  registry.register(['vpsstatus', 'installstatus'], statusCommand, {
    description: 'Lihat semua job VPS milik userbot ini yang sedang berjalan.',
    usage: '{prefix}vpsstatus',
    emoji: 'status'
  })
}
