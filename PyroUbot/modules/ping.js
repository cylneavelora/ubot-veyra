/**
 * .ping — status userbot super detail (Rich Message).
 * Pola Celine V260 (userbot/userbotPing.js): latency edit pesan + MTProto
 * (min/rata-rata/max/jitter), skor koneksi, health check, info akun,
 * dan detail sistem yang bisa dibuka-tutup.
 * Baris "Mode" TIDAK ada: Meymel tidak punya mode private/public.
 */
import os from 'node:os'
import { randomLong } from '@mtcute/core/utils.js'
import { sendPending, clearPending } from '../core/helpers/pending.js'

export const meta = {
  title: 'Ping',
  description: 'Cek latensi MTProto, kesehatan koneksi, dan detail sistem userbot.',
  usage: '{prefix}ping',
  category: 'Tools',
  emoji: 'status',
  aliases: []
}

const PING_SAMPLES = 3
const BAR_WIDTH = 10

function esc(v = '') {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const ms = (n) => `${Math.round(n)} ms`
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`
const gb = (bytes) => `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`

function fmtDuration(totalSec) {
  let s = Math.max(0, Math.floor(totalSec))
  const d = Math.floor(s / 86400); s %= 86400
  const h = Math.floor(s / 3600); s %= 3600
  const m = Math.floor(s / 60); s %= 60
  const parts = []
  if (d) parts.push(`${d} hari`)
  if (d || h) parts.push(`${h} jam`)
  if (d || h || m) parts.push(`${m} mnt`)
  parts.push(`${s} dtk`)
  return parts.join(' ')
}

function nowWib() {
  return `${new Date().toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'Asia/Jakarta'
  })} WIB`
}

/** Ping MTProto beneran ke datacenter Telegram. Tidak pernah throw. */
async function measureMtprotoPing(client, count = PING_SAMPLES) {
  const samples = []
  let failed = 0
  let error = null
  for (let i = 0; i < count; i++) {
    const t0 = process.hrtime.bigint()
    try {
      await client.call({ _: 'ping', pingId: randomLong() })
      samples.push(Number(process.hrtime.bigint() - t0) / 1e6)
    } catch (err) {
      failed++
      error = err?.message ? err.message : String(err)
    }
  }
  return { samples, failed, total: count, error }
}

function summarize(samples) {
  if (!samples.length) return null
  const min = Math.min(...samples)
  const max = Math.max(...samples)
  const avg = samples.reduce((a, b) => a + b, 0) / samples.length
  return { min, max, avg, jitter: max - min }
}

function rate(avgMs) {
  if (avgMs < 150) return { icon: '🟢', label: 'Sangat cepat', note: 'koneksi super lancar' }
  if (avgMs < 400) return { icon: '🟢', label: 'Cepat', note: 'koneksi lancar' }
  if (avgMs < 800) return { icon: '🟡', label: 'Sedang', note: 'masih aman dipakai' }
  if (avgMs < 1500) return { icon: '🟠', label: 'Lambat', note: 'koneksi mulai lag' }
  return { icon: '🔴', label: 'Sangat lambat', note: 'koneksi bermasalah / server lagi sibuk' }
}

// Skor 0-100: 0 ms = 100, >= 1500 ms = 0.
const scoreOf = (avgMs) => Math.max(0, Math.min(100, Math.round((1 - avgMs / 1500) * 100)))

function bar(score) {
  const filled = Math.round((score / 100) * BAR_WIDTH)
  return `${'█'.repeat(filled)}${'░'.repeat(BAR_WIDTH - filled)} ${score}%`
}

/** DC utama sesi. Dikembalikan null kalau API client tidak menyediakannya. */
async function primaryDc(client) {
  try {
    if (typeof client?.getPrimaryDcId === 'function') {
      const r = await client.getPrimaryDcId()
      const id = typeof r === 'number' ? r : r?.id
      if (Number.isFinite(Number(id)) && Number(id) > 0) return Number(id)
    }
  } catch {}
  return null
}

function collectSystem() {
  const mem = process.memoryUsage()
  const cpus = os.cpus() || []
  const total = os.totalmem()
  const free = os.freemem()
  return {
    uptimeProc: process.uptime(),
    uptimeOs: os.uptime(),
    rss: mem.rss,
    heapUsed: mem.heapUsed,
    heapTotal: mem.heapTotal,
    node: process.version,
    platform: `${os.platform()} ${os.arch()}`,
    osRelease: os.release(),
    cpuModel: cpus[0]?.model || '-',
    cpuCores: cpus.length || 1,
    load: os.loadavg(),
    memTotal: total,
    memUsed: total - free
  }
}

const row = (label, value) => `<tr><td>${esc(label)}</td><td>${value}</td></tr>`

/**
 * @param {object} d { editMs, editLabel, mt, sys, dc, account:{username,prefix,commandCount} }
 */
function buildPingHtml(rich, d) {
  const sum = summarize(d.mt.samples)
  const baseMs = sum ? sum.avg : d.editMs
  const rating = rate(baseMs)
  const score = scoreOf(baseMs)
  const sys = d.sys

  const ramPct = sys.memTotal ? Math.round((sys.memUsed / sys.memTotal) * 100) : 0
  const rssPct = sys.memTotal ? (sys.rss / sys.memTotal) * 100 : 0
  const loadPerCore = sys.load[0] / sys.cpuCores

  const checks = [
    [d.mt.samples.length > 0, 'Koneksi ke Telegram tersambung'],
    [d.mt.failed === 0 && d.mt.samples.length > 0, `Ping MTProto sukses ${d.mt.samples.length}/${d.mt.total} sampel`],
    [baseMs < 800, `Latency di bawah 800 ms - sekarang ${Math.round(baseMs)} ms`],
    [d.editMs < 1500, `${d.editLabel} responsif - ${Math.round(d.editMs)} ms`],
    [rssPct < 70, `Memory proses aman - ${rssPct.toFixed(1)}% dari RAM server`],
    [loadPerCore < 1, 'Beban CPU normal']
  ]

  const latencyRows = [row(d.editLabel, esc(ms(d.editMs)))]
  if (sum) {
    latencyRows.push(
      row('MTProto rata-rata', esc(ms(sum.avg))),
      row('MTProto tercepat', esc(ms(sum.min))),
      row('MTProto terlambat', esc(ms(sum.max))),
      row('Jitter', esc(ms(sum.jitter)))
    )
  } else {
    latencyRows.push(row('MTProto', `gagal - ${esc(String(d.mt.error || 'tidak ada respon').slice(0, 40))}`))
  }
  latencyRows.push(row('Skor koneksi', `<code>${esc(bar(score))}</code>`))

  const checklist = checks
    .map(([ok, text]) => `<li><input type="checkbox"${ok ? ' checked' : ''}>${esc(text)}</li>`)
    .join('\n')

  const uname = d.account.username ? `@${esc(d.account.username)}` : 'tidak ada'

  return `
<h2>${rich.emoji('rocket')} Pong! Status Userbot</h2>
<p>${rating.icon} <b>${esc(rating.label)}</b> - ${esc(rating.note)}</p>
<hr>

<h3>${rich.emoji('chart')} Latency</h3>
<table bordered striped>
<tr><th>Metrik</th><th>Hasil</th></tr>
${latencyRows.join('\n')}
</table>

<h3>${rich.emoji('shield')} Health Check</h3>
<ul>
${checklist}
</ul>

<h3>${rich.emoji('user')} Akun Userbot</h3>
<table bordered striped>
<tr><th>Info</th><th>Detail</th></tr>
${row('Username', uname)}
${row('Prefix', `<code>${esc(String(d.account.prefix || '').slice(0, 8))}</code>`)}
${row('Total command', esc(String(d.account.commandCount)))}
</table>

<details open>
<summary>${rich.emoji('database')} Detail sistem</summary>
<table bordered striped>
<tr><th>Proses Bot</th><th>Nilai</th></tr>
${row('Uptime bot', esc(fmtDuration(sys.uptimeProc)))}
${row('RAM proses RSS', esc(mb(sys.rss)))}
${row('Heap terpakai', esc(`${mb(sys.heapUsed)} dari ${mb(sys.heapTotal)}`))}
${row('Node.js', esc(sys.node))}
${row('Datacenter Telegram', d.dc ? `DC${d.dc}` : 'tidak diketahui')}
</table>
<hr>
<table bordered striped>
<tr><th>Server</th><th>Nilai</th></tr>
${row('OS', esc(`${sys.platform} ${sys.osRelease}`.slice(0, 40)))}
${row('Uptime server', esc(fmtDuration(sys.uptimeOs)))}
${row('CPU', esc(String(sys.cpuModel).slice(0, 40)))}
${row('Core CPU', esc(String(sys.cpuCores)))}
${row('Load avg 1 5 15 mnt', esc(sys.load.map((n) => n.toFixed(2)).join(' / ')))}
${row('RAM server', esc(`${gb(sys.memUsed)} dari ${gb(sys.memTotal)} - ${ramPct}%`))}
</table>
</details>

<footer>${rich.emoji('time')} Diukur ${esc(nowWib())} - MTProto ${d.mt.total} sampel</footer>`.trim()
}

/** Versi teks polos (tanpa tag) kalau Rich gagal terkirim. */
function buildPingText(d) {
  const sum = summarize(d.mt.samples)
  const lines = [
    'Pong! Status Userbot',
    `${d.editLabel}: ${ms(d.editMs)}`,
    sum
      ? `MTProto: rata-rata ${ms(sum.avg)} | min ${ms(sum.min)} | max ${ms(sum.max)} | jitter ${ms(sum.jitter)}`
      : `MTProto: gagal - ${d.mt.error || 'tidak ada respon'}`,
    `Uptime bot: ${fmtDuration(d.sys.uptimeProc)}`,
    `RAM proses: ${mb(d.sys.rss)}`,
    `Node ${d.sys.node} | ${d.sys.platform}`
  ]
  return lines.join('\n')
}

export default function register({ registry }) {
  const names = ['ping', ...meta.aliases].filter((n) => !registry.get(n))
  if (!names.length || registry.get('ping')) return

  registry.register(names, async (ctx) => {
    const { client, msg, self, rich, prefix } = ctx
    let pending = null
    try {
      // 1) Latency kirim + edit pesan (edit = cara .ping lama, tetap dipakai)
      const tSend = performance.now()
      pending = await sendPending(msg, client, 'Mengukur koneksi…')
      const sendMs = performance.now() - tSend

      let editMs = null
      try {
        const tEdit = performance.now()
        if (typeof pending?.raw?.edit === 'function') {
          await pending.raw.edit({ text: 'Mengukur koneksi…' })
        } else if (pending?.id) {
          await client.editMessage({ chatId: pending.chatId, message: pending.id, text: 'Mengukur koneksi…' })
        } else {
          throw new Error('NO_EDIT')
        }
        editMs = performance.now() - tEdit
      } catch {}

      // 2) MTProto ping + DC + resource
      const mt = await measureMtprotoPing(client)
      const dc = await primaryDc(client)
      const sys = collectSystem()

      const commandCount = new Set(
        (registry.list?.() || []).map((c) => String(c.primary || c.name).toLowerCase())
      ).size

      const data = {
        editMs: editMs ?? sendMs,
        editLabel: editMs != null ? 'Edit pesan' : 'Kirim pesan',
        mt,
        dc,
        sys,
        account: { username: self?.username || '', prefix, commandCount }
      }

      const html = buildPingHtml(rich, data)
      await clearPending(client, pending)
      pending = null

      const ok = await rich.reply(html, {
        title: 'Pong!',
        description: 'Status userbot'
      })
      if (ok === false) {
        return client.sendText(msg.chat.id, buildPingText(data), { replyTo: msg.id })
      }
      return ok
    } catch (error) {
      if (pending) await clearPending(client, pending)
      const reason = String(error?.message || error || 'Gagal').slice(0, 150)
      return client.sendText(msg.chat.id, `❌ ${reason}`, { replyTo: msg.id })
    }
  }, {
    primary: 'ping',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
