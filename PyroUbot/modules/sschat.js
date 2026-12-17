import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import { mkdtemp, writeFile, readFile, rm, stat, access } from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'SS Chat / Profile iPhone',
  description: 'Buat screenshot chat iPhone-style otomatis, atau screenshot profil Telegram dari username.',
  usage: '{prefix}ss [dark|light] [jumlah]\n{prefix}ss @username\n{prefix}sschat [dark|light] [jumlah]',
  category: 'Tools',
  emoji: 'premium',
  aliases: ['ss', 'sschat']
}

const WIDTH = 1290
const HEIGHT = 2796
const MAX_MESSAGES = 14
const DEFAULT_MESSAGES = 7
const CHROME_TIMEOUT = 60000
const FALLBACK_TIMEOUT = 60000
const MAX_DL_BYTES = 8 * 1024 * 1024

function esc(v = '') {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function safeText(v = '') {
  return String(v ?? '').replace(/\s+/g, ' ').trim()
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n))
}

function cut(v = '', max = 700) {
  const s = String(v ?? '')
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`
}

function messageText(m) {
  return safeText(
    m?.text ||
    m?.caption ||
    m?.message ||
    m?.raw?.message ||
    ''
  )
}

function displayName(entity, fallback = 'Unknown') {
  if (!entity) return fallback
  return String(
    entity.displayName ||
    [entity.firstName, entity.lastName].filter(Boolean).join(' ') ||
    entity.title ||
    entity.username ||
    entity.id ||
    fallback
  ).trim() || fallback
}

function fmtTime(date) {
  if (!date) return ''
  const d = typeof date === 'number' ? new Date(date) : date
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function parseArgs(rawArgs = '') {
  const parts = String(rawArgs || '').trim().split(/\s+/).filter(Boolean)
  let theme = 'dark'
  let limit = DEFAULT_MESSAGES
  let profileTarget = ''

  for (const part of parts) {
    const p = part.toLowerCase()
    if (['dark', 'gelap'].includes(p)) {
      theme = 'dark'
      continue
    }
    if (['light', 'terang'].includes(p)) {
      theme = 'light'
      continue
    }
    if (/^\d+$/.test(p)) {
      limit = clamp(Number(p), 3, MAX_MESSAGES)
      continue
    }
    if (!profileTarget) {
      profileTarget = part
    }
  }

  return { theme, limit, profileTarget }
}

async function runProc(cmd, args, timeout = 30000, options = {}) {
  return await new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'], ...options })
    let stderr = ''
    let finished = false
    const done = (err) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      err ? reject(err) : resolve()
    }
    const timer = setTimeout(() => {
      p.kill('SIGKILL')
      done(new Error(`${cmd} timeout`))
    }, timeout)
    p.stderr.on('data', (b) => { stderr = (stderr + String(b)).slice(-2500) })
    p.on('error', done)
    p.on('close', (code) => done(code === 0 ? null : new Error(`${cmd} code ${code}: ${stderr}`)))
  })
}

async function canExec(file) {
  try {
    await access(file, fsConstants.X_OK)
    return true
  } catch {
    return false
  }
}

async function resolveOnPath(bin) {
  return await new Promise((resolve) => {
    const p = spawn('bash', ['-lc', `command -v ${bin}`], { stdio: ['ignore', 'pipe', 'ignore'] })
    let out = ''
    p.stdout.on('data', (b) => { out += String(b) })
    p.on('close', (code) => resolve(code === 0 ? out.trim() : ''))
    p.on('error', () => resolve(''))
  })
}

async function findChromium() {
  const candidates = [
    process.env.CHROME_BIN,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/snap/bin/chromium'
  ].filter(Boolean)
  for (const item of candidates) {
    if (item.includes('/')) {
      if (await canExec(item)) return item
    } else {
      const found = await resolveOnPath(item)
      if (found) return found
    }
  }
  for (const name of ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable']) {
    const found = await resolveOnPath(name)
    if (found) return found
  }
  return ''
}

async function renderHtmlToPng(htmlPath, outputPath) {
  const chrome = await findChromium()
  if (!chrome) throw new Error('Chromium tidak tersedia di server')
  await runProc(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--window-size=${WIDTH},${HEIGHT}`,
    '--force-device-scale-factor=1',
    '--virtual-time-budget=1500',
    `--screenshot=${outputPath}`,
    `file://${htmlPath}`
  ], CHROME_TIMEOUT)
}

function ffEsc(v = '') {
  return String(v ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
}

async function fallbackSimpleChat(messages, title, theme, tempDir, outFile) {
  const bg = theme === 'light' ? '#d8e6f4' : '#0b1420'
  const inBg = theme === 'light' ? '#ffffff' : '#24253a'
  const outBg = '#5b73ff'
  const textColor = theme === 'light' ? 'black' : 'white'
  const filters = [
    `drawbox=x=0:y=0:w=${WIDTH}:h=${HEIGHT}:color=${bg}:t=fill`,
    `drawbox=x=40:y=90:w=1210:h=92:color=black@0.28:t=fill`
  ]
  const font = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
  const titleFile = path.join(tempDir, 'title.txt')
  await writeFile(titleFile, title)
  filters.push(`drawtext=fontfile='${ffEsc(font)}':textfile='${ffEsc(titleFile)}':fontsize=34:fontcolor=white:x=(w-text_w)/2:y=118`)
  filters.push(`drawtext=fontfile='${ffEsc(font)}':text='${ffEsc(fmtTime(new Date()))}':fontsize=48:fontcolor=${textColor}:x=58:y=28`)

  let y = 240
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]
    const content = m.caption || m.text || m.mediaLabel || ''
    const w = clamp(320 + Math.min(540, content.length * 12), 280, 900)
    const h = m.hasImage ? 720 : clamp(120 + Math.ceil(content.length / 28) * 40, 110, 460)
    const x = m.outgoing ? WIDTH - w - 48 : 48
    const bgc = m.outgoing ? outBg : inBg
    const tc = m.outgoing ? 'white' : textColor
    filters.push(`drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${bgc}:t=fill`)
    const tf = path.join(tempDir, `m-${i}.txt`)
    await writeFile(tf, content || ' ')
    if (!m.outgoing) {
      filters.push(`drawtext=fontfile='${ffEsc(font)}':text='${ffEsc((m.name || '').slice(0, 24))}':fontsize=22:fontcolor=${theme === 'light' ? '#4b5c8a' : '#bfd0ff'}:x=${x + 24}:y=${y + 14}`)
    }
    if (m.hasImage) {
      filters.push(`drawbox=x=${x + 18}:y=${y + 54}:w=${w - 36}:h=${h - 110}:color=white@0.17:t=fill`)
      filters.push(`drawtext=fontfile='${ffEsc(font)}':text='PHOTO':fontsize=46:fontcolor=${tc}:x=${x + (w/2) - 68}:y=${y + 320}`)
      if (m.caption) filters.push(`drawtext=fontfile='${ffEsc(font)}':textfile='${ffEsc(tf)}':fontsize=28:fontcolor=${tc}:x=${x + 20}:y=${y + h - 76}`)
    } else {
      filters.push(`drawtext=fontfile='${ffEsc(font)}':textfile='${ffEsc(tf)}':fontsize=34:fontcolor=${tc}:x=${x + 20}:y=${y + 26}`)
    }
    y += h + 28
    if (y > HEIGHT - 220) break
  }

  await runProc('ffmpeg', [
    '-hide_banner','-nostdin','-loglevel','error','-y',
    '-f','lavfi','-i',`color=c=${bg}:s=${WIDTH}x${HEIGHT}:d=1`,
    '-vf', filters.join(','),
    '-frames:v','1', outFile
  ], FALLBACK_TIMEOUT)
}

function mimeToDataUrl(buffer, mime = 'image/jpeg') {
  return `data:${mime};base64,${Buffer.from(buffer).toString('base64')}`
}

async function tryDownloadBuffer(client, mediaLike, fallbackMime = 'image/jpeg') {
  if (!mediaLike) return null
  try {
    const bytes = await client.downloadAsBuffer(mediaLike)
    const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes || [])
    if (!buf.length || buf.length > MAX_DL_BYTES) return null
    return { buffer: buf, mime: mediaLike?.mimeType || mediaLike?.mime || fallbackMime }
  } catch {
    return null
  }
}

async function getUserPhoto(client, user) {
  const candidates = [user?.realPhoto, user?.fullPhoto, user?.publicPhoto, user?.personalPhoto, user?.photo].filter(Boolean)
  for (const photo of candidates) {
    const hit = await tryDownloadBuffer(client, photo)
    if (hit) return hit
  }
  try {
    const history = await client.getProfilePhotos(user?.inputPeer || user?.id, { limit: 2 })
    for (const photo of Array.from(history || [])) {
      const hit = await tryDownloadBuffer(client, photo)
      if (hit) return hit
    }
  } catch {}
  return null
}

function detectMessageType(m) {
  const media = m?.media || {}
  const type = String(media.type || '').toLowerCase()
  const mime = String(media.mimeType || media.mime || '').toLowerCase()
  if (type === 'photo' || mime.startsWith('image/')) return 'image'
  if (type === 'video' || type === 'animation' || mime.startsWith('video/')) return 'video'
  if (type === 'sticker' || mime.includes('webp') || mime.includes('tgs')) return 'sticker'
  if (type === 'audio' || type === 'voice' || mime.startsWith('audio/')) return 'audio'
  if (type === 'document') return 'document'
  return 'text'
}

async function normalizeChatMessages(client, self, msg, limit) {
  const chatId = msg.chat.id
  let history = []
  try {
    history = await client.getHistory(chatId, { limit: Math.max(limit + 10, 18) })
  } catch (e) {
    throw new Error(`Tidak dapat membaca riwayat chat: ${e?.message || e}`)
  }
  const list = Array.from(history || [])
    .filter((m) => Number(m?.id || 0) && Number(m?.id || 0) <= Number(msg.id || 0))
    .reverse()

  const items = []
  for (const row of list) {
    const type = detectMessageType(row)
    let sender = row?.sender || row?.from || null
    try { sender ||= await row.getCompleteSender?.() } catch {}
    const outgoing = Boolean(row?.isOutgoing || row?.out || (Number(sender?.id || 0) && Number(sender?.id || 0) === Number(self?.id || 0)))
    const base = {
      id: Number(row?.id || 0),
      outgoing,
      name: outgoing ? displayName(self, 'You') : displayName(sender, 'User'),
      time: fmtTime(Number(row?.date || row?.raw?.date || 0) * 1000),
      text: '',
      caption: '',
      hasImage: false,
      imageDataUrl: '',
      mediaLabel: ''
    }
    const text = cut(messageText(row), 600)

    if (type === 'image' || type === 'sticker') {
      const media = await tryDownloadBuffer(client, row.media, type === 'sticker' ? 'image/webp' : 'image/jpeg')
      if (media) {
        base.hasImage = true
        base.imageDataUrl = mimeToDataUrl(media.buffer, media.mime)
        base.caption = text
      } else {
        base.text = text
        base.mediaLabel = type === 'sticker' ? 'Sticker' : 'Foto'
      }
    } else if (type === 'video') {
      base.text = text
      base.mediaLabel = 'Video'
    } else if (type === 'audio') {
      base.text = text
      base.mediaLabel = 'Audio'
    } else if (type === 'document') {
      base.text = text
      base.mediaLabel = 'Dokumen'
    } else {
      base.text = text
    }

    if (!base.text && !base.hasImage && !base.mediaLabel) continue
    items.push(base)
  }
  return items.slice(-limit)
}

function wallpaper(theme) {
  const stroke = theme === 'light' ? 'rgba(84,108,147,0.15)' : 'rgba(174,129,255,0.12)'
  const bg = theme === 'light' ? '#d5e4f2' : '#09111a'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="190" viewBox="0 0 190 190"><g fill="none" stroke="${stroke}" stroke-width="3"><path d="M15 70c20-9 41-6 59 7"/><circle cx="44" cy="36" r="12"/><path d="M78 22c11 5 17 13 18 24"/><path d="M124 34c8 12 6 25-5 37"/><path d="M147 82l18 7-8 17"/><path d="M91 72l13-12 13 12-13 13z"/><path d="M28 118c8-7 18-9 30-8"/><path d="M79 129c12-6 23-6 35 0"/><path d="M128 126c14-10 29-11 45-1"/><path d="M38 156c16-7 28-4 43 7"/><path d="M118 156c14-6 24-5 34 4"/></g></svg>`
  return `background:${bg} url(data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}) repeat;`
}

function themeColors(theme) {
  if (theme === 'light') {
    return {
      text: '#101419',
      subtext: '#6b7480',
      headerBg: 'rgba(255,255,255,0.86)',
      barText: '#ffffff',
      pill: 'rgba(255,255,255,0.95)',
      incomingBg: '#ffffff',
      incomingText: '#111111',
      outgoingBg: '#5b73ff',
      outgoingText: '#ffffff',
      sheetBg: '#f5f7fb',
      sectionBg: '#ffffff',
      line: '#dfe5ee'
    }
  }
  return {
    text: '#ffffff',
    subtext: 'rgba(255,255,255,0.68)',
    headerBg: 'rgba(11,16,24,0.84)',
    barText: '#ffffff',
    pill: 'rgba(26,30,42,0.93)',
    incomingBg: '#22233b',
    incomingText: '#ffffff',
    outgoingBg: '#5b73ff',
    outgoingText: '#ffffff',
    sheetBg: '#0c1118',
    sectionBg: '#141b24',
    line: '#202838'
  }
}

function batterySvg(lightText = '#fff') {
  return `<svg width="72" height="30" viewBox="0 0 72 30" xmlns="http://www.w3.org/2000/svg"><rect x="1.5" y="4" width="62" height="22" rx="6" fill="none" stroke="${lightText}" stroke-width="3"/><rect x="65" y="10" width="5" height="10" rx="2" fill="${lightText}"/><rect x="5" y="7.5" width="51" height="15" rx="4" fill="#3ad45c"/></svg>`
}

function wifiSvg(color = '#fff') {
  return `<svg width="32" height="24" viewBox="0 0 32 24" xmlns="http://www.w3.org/2000/svg"><path d="M16 20a2.3 2.3 0 1 0 0-.01z" fill="${color}"/><path d="M5 12.5a15.5 15.5 0 0 1 22 0" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/><path d="M9.5 16.3a9 9 0 0 1 13 0" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/></svg>`
}

function signalSvg(color = '#fff') {
  return `<svg width="34" height="24" viewBox="0 0 34 24" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="14" width="5" height="9" rx="1.5" fill="${color}"/><rect x="10" y="10" width="5" height="13" rx="1.5" fill="${color}"/><rect x="19" y="6" width="5" height="17" rx="1.5" fill="${color}"/><rect x="28" y="2" width="5" height="21" rx="1.5" fill="${color}"/></svg>`
}

function dynamicIsland() {
  return `<div class="island"></div>`
}

function renderTopChrome(theme, timeText) {
  const c = themeColors(theme)
  return `<div class="statusBar"><div class="clock">${esc(timeText)}</div>${dynamicIsland()}<div class="sys"><span class="sig">${signalSvg(c.text)}</span><span class="wifi">${wifiSvg(c.text)}</span><span class="bat">${batterySvg(c.text)}</span></div></div>`
}

function baseCss(theme) {
  const c = themeColors(theme)
  return `
*{box-sizing:border-box}
html,body{margin:0;padding:0;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','SF Pro Display','Helvetica Neue',Arial,sans-serif;color:${c.text};}
body{${wallpaper(theme)}}
.screen{width:100%;height:100%;position:relative;}
.statusBar{position:absolute;left:0;right:0;top:0;height:110px;padding:18px 34px 0;display:flex;align-items:flex-start;justify-content:space-between;z-index:10}
.clock{font-size:54px;font-weight:700;letter-spacing:-1px;line-height:1}
.island{position:absolute;left:50%;transform:translateX(-50%);top:10px;width:254px;height:68px;background:#0a0a0d;border-radius:40px}
.sys{display:flex;align-items:center;gap:10px;position:absolute;right:34px;top:20px}
.headerPill{background:${c.headerBg};backdrop-filter:blur(24px);border-radius:46px}
.nav{position:absolute;left:24px;right:24px;top:88px;height:96px;display:flex;align-items:center;gap:18px;z-index:9}
.back{width:82px;height:82px;border-radius:41px;background:${c.headerBg};display:flex;align-items:center;justify-content:center;font-size:58px;font-weight:500;color:${c.text}}
.count{min-width:102px;height:62px;border-radius:31px;background:${c.pill};display:flex;align-items:center;justify-content:center;font-size:38px;font-weight:700;padding:0 20px;color:${c.text};margin-left:-10px}
.titleCard{flex:1;height:82px;padding:0 26px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:${c.headerBg};backdrop-filter:blur(22px);border-radius:41px;overflow:hidden}
.titleCard .title{font-size:38px;font-weight:700;line-height:1.1;max-width:620px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.titleCard .sub{font-size:24px;color:${c.subtext};margin-top:4px}
.avatarCircle{width:82px;height:82px;border-radius:41px;overflow:hidden;background:#d4d8e0;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700;color:#1c2d55;border:3px solid rgba(255,255,255,.44);flex:0 0 auto}
.avatarCircle img{width:100%;height:100%;object-fit:cover;display:block}
.topDay{position:absolute;top:216px;left:50%;transform:translateX(-50%);background:rgba(95,101,121,.72);color:#fff;padding:9px 20px;border-radius:18px;font-size:25px;font-weight:700;z-index:5}
.composer{position:absolute;left:18px;right:18px;bottom:26px;height:104px;display:flex;align-items:center;gap:16px;z-index:8}
.circleBtn{width:84px;height:84px;border-radius:42px;background:${c.pill};display:flex;align-items:center;justify-content:center;font-size:42px;color:${c.subtext}}
.inputBar{flex:1;height:84px;border-radius:42px;background:${c.pill};display:flex;align-items:center;padding:0 32px;font-size:34px;color:${c.subtext}}
.chatArea{position:absolute;left:0;right:0;top:260px;bottom:164px;padding:10px 26px 20px;overflow:hidden}
.row{display:flex;width:100%;margin:10px 0 18px}
.row.in{justify-content:flex-start}.row.out{justify-content:flex-end}
.bubble{max-width:77%;border-radius:30px;padding:18px 22px 14px;box-shadow:0 8px 20px rgba(0,0,0,.06);position:relative}
.bubble.in{background:${c.incomingBg};color:${c.incomingText};border-top-left-radius:14px}
.bubble.out{background:${c.outgoingBg};color:${c.outgoingText};border-top-right-radius:14px}
.sender{font-size:22px;font-weight:700;opacity:.92;margin-bottom:8px}
.txt{font-size:40px;line-height:1.26;white-space:pre-wrap;word-break:break-word}
.time{font-size:22px;opacity:.76;margin-top:8px;text-align:right}
.mediaCard{overflow:hidden;border-radius:24px;background:rgba(255,255,255,.05)}
.mediaCard img{display:block;width:100%;max-height:1120px;object-fit:cover}
.mediaCaption{font-size:34px;line-height:1.24;padding:12px 8px 0}
.mediaBadge{display:inline-flex;align-items:center;gap:10px;padding:12px 18px;border-radius:18px;background:rgba(255,255,255,.14);font-size:28px;font-weight:700}
.profilePage{position:absolute;left:0;right:0;top:88px;bottom:0;padding:0;background:${c.sheetBg}}
.profileHeader{height:90px;display:flex;align-items:center;justify-content:space-between;padding:0 28px;color:${theme === 'light' ? '#2f7df7' : '#5da0ff'};font-size:34px;font-weight:600}
.profileHeader .centerTitle{color:${c.text};font-size:32px;font-weight:700}
.profileHero{padding:20px 0 34px;display:flex;flex-direction:column;align-items:center}
.profileHero .avatarBig{width:230px;height:230px;border-radius:115px;overflow:hidden;background:#d6dce4;display:flex;align-items:center;justify-content:center;font-size:88px;font-weight:700;color:#334;background-clip:padding-box}
.profileHero .avatarBig img{width:100%;height:100%;object-fit:cover;display:block}
.profileHero .name{margin-top:22px;font-size:48px;font-weight:700;max-width:1000px;text-align:center}
.profileHero .username{margin-top:8px;font-size:30px;color:${c.subtext}}
.profileHero .status{margin-top:10px;font-size:28px;color:${theme === 'light' ? '#4f91ff' : '#69a6ff'}}
.profileActions{display:flex;justify-content:space-around;padding:18px 22px 28px}
.profileActions .action{display:flex;flex-direction:column;align-items:center;gap:10px;color:${theme === 'light' ? '#2f7df7' : '#69a6ff'};font-size:24px;font-weight:600}
.profileActions .action .icon{width:84px;height:84px;border-radius:42px;background:${c.sectionBg};display:flex;align-items:center;justify-content:center;font-size:34px}
.section{margin:0 20px 18px;background:${c.sectionBg};border-radius:26px;overflow:hidden;border:1px solid ${c.line}}
.item{display:flex;align-items:flex-start;gap:14px;padding:22px 24px;border-bottom:1px solid ${c.line}}
.item:last-child{border-bottom:none}
.item .icon{width:36px;text-align:center;font-size:28px;color:${c.subtext};margin-top:4px}
.item .meta{flex:1;min-width:0}.item .label{font-size:22px;color:${c.subtext};margin-top:6px}.item .value{font-size:32px;line-height:1.25;word-break:break-word}
`}

function renderAvatar(dataUrl, label, sizeClass = 'avatarCircle') {
  if (dataUrl) return `<div class="${sizeClass}"><img src="${dataUrl}" /></div>`
  return `<div class="${sizeClass}">${esc((label || 'T').trim().charAt(0).toUpperCase())}</div>`
}

function renderChatHtml({ theme, title, subtitle, avatarUrl, messages }) {
  const now = fmtTime(new Date())
  const bubbles = messages.map((m) => {
    const side = m.outgoing ? 'out' : 'in'
    const sender = m.outgoing ? '' : `<div class="sender">${esc(m.name)}</div>`
    let body = ''
    if (m.hasImage && m.imageDataUrl) {
      body += `<div class="mediaCard"><img src="${m.imageDataUrl}" alt="media"/>${m.caption ? `<div class="mediaCaption">${esc(m.caption)}</div>` : ''}</div>`
    } else {
      if (m.mediaLabel) body += `<div class="mediaBadge">📎 ${esc(m.mediaLabel)}</div>${m.text ? '<div style="height:8px"></div>' : ''}`
      if (m.text) body += `<div class="txt">${esc(m.text)}</div>`
    }
    return `<div class="row ${side}"><div class="bubble ${side}">${sender}${body}<div class="time">${esc(m.time || '')}</div></div></div>`
  }).join('')

  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=${WIDTH}, initial-scale=1"><style>${baseCss(theme)}</style></head><body><div class="screen">${renderTopChrome(theme, now)}<div class="nav"><div class="back">‹</div><div class="count">99K+</div><div class="titleCard"><div class="title">${esc(title)}</div><div class="sub">${esc(subtitle)}</div></div>${renderAvatar(avatarUrl, title)}</div><div class="topDay">Today</div><div class="chatArea">${bubbles}</div><div class="composer"><div class="circleBtn">⌕</div><div class="inputBar">Message</div><div class="circleBtn">◔</div><div class="circleBtn">🎤</div></div></div></body></html>`
}

function renderProfileHtml({ theme, user, avatarUrl }) {
  const now = fmtTime(new Date())
  const name = displayName(user, 'Telegram User')
  const username = user?.username ? `@${user.username}` : '-'
  const bio = safeText(user?.bio || user?.about || 'Tidak ada bio')
  const statusText = user?.isBot ? 'bot' : (user?.isScam ? 'scam warning' : 'last seen recently')
  const verified = user?.isVerified ? 'Ya' : 'Tidak'
  const premium = user?.isPremium ? 'Ya' : 'Tidak'
  const idText = String(user?.id || '-')

  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=${WIDTH}, initial-scale=1"><style>${baseCss(theme)}</style></head><body><div class="screen" style="background:${theme === 'light' ? '#eef4fb' : '#0b1118'}">${renderTopChrome(theme, now)}<div class="profilePage"><div class="profileHeader"><div>‹ Back</div><div class="centerTitle">Info</div><div>Edit</div></div><div class="profileHero">${renderAvatar(avatarUrl, name, 'avatarBig')}<div class="name">${esc(name)}</div><div class="username">${esc(username)}</div><div class="status">${esc(statusText)}</div></div><div class="profileActions"><div class="action"><div class="icon">✉️</div><div>message</div></div><div class="action"><div class="icon">🔔</div><div>mute</div></div><div class="action"><div class="icon">🔍</div><div>search</div></div><div class="action"><div class="icon">⋯</div><div>more</div></div></div><div class="section"><div class="item"><div class="icon">＠</div><div class="meta"><div class="value">${esc(username)}</div><div class="label">username</div></div></div><div class="item"><div class="icon">📝</div><div class="meta"><div class="value">${esc(bio)}</div><div class="label">bio</div></div></div><div class="item"><div class="icon">🆔</div><div class="meta"><div class="value">${esc(idText)}</div><div class="label">telegram id</div></div></div></div><div class="section"><div class="item"><div class="icon">⭐</div><div class="meta"><div class="value">${esc(premium)}</div><div class="label">premium</div></div></div><div class="item"><div class="icon">✔️</div><div class="meta"><div class="value">${esc(verified)}</div><div class="label">verified</div></div></div><div class="item"><div class="icon">🤖</div><div class="meta"><div class="value">${esc(user?.isBot ? 'Ya' : 'Tidak')}</div><div class="label">bot account</div></div></div></div></div></div></body></html>`
}

async function sendPng(client, chatId, replyTo, bytes, name) {
  return await client.sendMedia(chatId, InputMedia.photo(bytes, { fileName: name }), { replyTo })
}

async function renderCurrentChat(ctx, theme, limit) {
  const { client, msg, self } = ctx
  const chat = await client.getChat(msg.chat.id).catch(() => msg.chat)
  const title = safeText(chat?.title || chat?.displayName || displayName(chat, 'Telegram')) || 'Telegram'
  const subtitle = safeText(chat?.username ? `@${chat.username}` : (String(chat?.chatType || chat?.type || '').includes('private') ? 'last seen just now' : 'today')) || 'today'
  const items = await normalizeChatMessages(client, self, msg, limit)
  if (!items.length) throw new Error('Riwayat chat belum cukup untuk di-screenshot.')

  let avatarUrl = ''
  const photo = await tryDownloadBuffer(client, chat?.photo || chat?.fullPhoto || chat?.publicPhoto)
  if (photo) avatarUrl = mimeToDataUrl(photo.buffer, photo.mime)

  let dir = ''
  try {
    dir = await mkdtemp(path.join(os.tmpdir(), 'celine-sschat-final-'))
    const htmlPath = path.join(dir, 'chat.html')
    const pngPath = path.join(dir, 'chat.png')
    await writeFile(htmlPath, renderChatHtml({ theme, title, subtitle, avatarUrl, messages: items }), 'utf8')

    let renderMode = 'chromium'
    try {
      await renderHtmlToPng(htmlPath, pngPath)
    } catch {
      renderMode = 'fallback'
      await fallbackSimpleChat(items, title, theme, dir, pngPath)
    }

    const output = await readFile(pngPath)
    await sendPng(client, msg.chat.id, msg.id, output, 'sschat-iphone.png')
    return await client.sendText(msg.chat.id, `✅ SS chat selesai.\nTema: ${theme}\nMode: ${renderMode}\nPesan: ${items.length}`, { replyTo: msg.id })
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

async function resolveProfileTarget(client, raw) {
  const token = String(raw || '').trim().split(/\s+/)[0]
  if (!token) throw new Error('Masukkan username atau ID Telegram.')
  const value = /^-?\d+$/.test(token) ? Number(token) : token.replace(/^@/, '')
  try {
    return await client.getUser(value)
  } catch {
    if (typeof value === 'string') return await client.getUser(`@${value}`)
    throw new Error('User tidak ditemukan.')
  }
}

async function renderProfile(ctx, theme, rawTarget) {
  const { client, msg } = ctx
  let user = await resolveProfileTarget(client, rawTarget)
  try {
    user = await client.getFullUser(user?.inputPeer || user?.username ? `@${user.username}` : user?.id)
  } catch {}
  const photo = await getUserPhoto(client, user)
  const avatarUrl = photo ? mimeToDataUrl(photo.buffer, photo.mime) : ''

  let dir = ''
  try {
    dir = await mkdtemp(path.join(os.tmpdir(), 'celine-ssprofile-'))
    const htmlPath = path.join(dir, 'profile.html')
    const pngPath = path.join(dir, 'profile.png')
    await writeFile(htmlPath, renderProfileHtml({ theme, user, avatarUrl }), 'utf8')
    await renderHtmlToPng(htmlPath, pngPath)
    const bytes = await readFile(pngPath)
    await sendPng(client, msg.chat.id, msg.id, bytes, 'ss-profile-iphone.png')
    return await client.sendText(msg.chat.id, `✅ SS profil selesai untuk ${user?.username ? `@${user.username}` : displayName(user, String(user?.id || 'user'))}.`, { replyTo: msg.id })
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

export async function run(ctx) {
  const { client, msg, rawArgs } = ctx
  const { theme, limit, profileTarget } = parseArgs(rawArgs)

  try {
    if (profileTarget) {
      return await renderProfile(ctx, theme, profileTarget)
    }
    return await renderCurrentChat(ctx, theme, limit)
  } catch (error) {
    const message = String(error?.message || error)
    return await client.sendText(msg.chat.id, `❌ Gagal membuat screenshot: ${message.slice(0, 500)}`, { replyTo: msg.id })
  }
}
