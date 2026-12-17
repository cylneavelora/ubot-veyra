import os from 'node:os'
import fs from 'node:fs'
import { esc, formatBytes, richNotice } from './_richkit.js'

export const meta = {
  title: 'Server Info',
  description: 'Menampilkan informasi server Node.js, CPU, RAM, disk dan uptime.',
  usage: '{prefix}server',
  category: 'System',
  emoji: 'database'
}

function uptimeText(seconds = 0) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const d = Math.floor(total / 86400)
  const h = Math.floor((total % 86400) / 3600)
  const m = Math.floor((total % 3600) / 60)
  return `${d} hari ${h} jam ${m} menit`
}

export default function register({ registry }) {
  registry.register(['server', 'cpuning'], async ({ rich }) => {
    const cpus = os.cpus()
    const totalMem = os.totalmem()
    const freeMem = os.freemem()
    let diskText = 'Tidak tersedia'

    try {
      const stat = fs.statfsSync('/')
      const total = Number(stat.blocks) * Number(stat.bsize)
      const free = Number(stat.bfree) * Number(stat.bsize)
      diskText = `${formatBytes(total - free)} / ${formatBytes(total)}`
    } catch {}

    return richNotice(rich, {
      title: 'SERVER INFORMATION',
      icon: 'database',
      rows: [
        ['code', 'Platform', `<code>${esc(os.platform())} ${esc(os.release())}</code>`],
        ['settings', 'Node.js', `<code>${esc(process.version)}</code>`],
        ['database', 'CPU', `<b>${cpus.length}</b> core<br><code>${esc(cpus[0]?.model || 'Unknown')}</code>`],
        ['chart', 'RAM', `<code>${formatBytes(totalMem - freeMem)} / ${formatBytes(totalMem)}</code>`],
        ['folder', 'Disk', `<code>${esc(diskText)}</code>`],
        ['time', 'Uptime Host', `<code>${esc(uptimeText(os.uptime()))}</code>`],
        ['status', 'Uptime Bot', `<code>${esc(uptimeText(process.uptime()))}</code>`]
      ],
      quote: 'Informasi dibaca langsung dari runtime Node.js.'
    })
  }, {
    description: 'Info CPU, RAM, disk dan uptime server.',
    usage: '{prefix}server',
    emoji: 'database'
  })
}
