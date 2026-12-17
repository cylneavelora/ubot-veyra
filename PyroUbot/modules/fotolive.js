/**
 * .fotolive — Ubah video menjadi Telegram Motion Photo (Live Photo)
 *
 * Lokal (FFmpeg via ffmpeg-static) — tanpa API eksternal.
 * Hasil native Live Photo: tekan & tahan foto di Telegram.
 */
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, writeFile, rm, stat, access } from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { InputMedia, html as mtHtml } from '@mtcute/node'
import { toMtcuteHtml } from '../core/helpers/rich-photo.js'
import { usageGuideHtml } from '../core/helpers/presentation.js'
import { premiumEmoji } from '../core/helpers/rich-ui.js'

const require = createRequire(import.meta.url)

export const meta = {
  title: 'Foto Live',
  description:
    'Ubah video pendek menjadi Telegram Motion Photo (Live Photo). Tekan & tahan foto hasilnya untuk memutar gerakan. Support reply video atau URL.',
  usage: '{prefix}fotolive (reply video)',
  category: 'Foto Live',
  emoji: 'camera',
  aliases: ['livephoto', 'livepic', 'motionphoto', 'tofotolive']
}

// Juga diekspos di root agar loader lama tetap baca
export const title = meta.title
export const description = meta.description
export const usage = meta.usage
export const category = meta.category
export const emoji = meta.emoji
export const aliases = meta.aliases

const MAX_MB = Math.max(5, Number(process.env.FOTOLIVE_MAX_MB || 24))
const MAX_SEC = Math.max(2, Math.min(10, Number(process.env.FOTOLIVE_MAX_SECONDS || 6)))
const FF_BASE = ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', '-threads', '1']

/** Resolve binary FFmpeg: env → ffmpeg-static → PATH */
let _ffmpegBin = null
async function resolveFfmpeg() {
  if (_ffmpegBin) return _ffmpegBin

  const candidates = []

  const envBin = String(process.env.FFMPEG_PATH || process.env.FFMPEG_BIN || '').trim()
  if (envBin) candidates.push(envBin)

  // ffmpeg-static (dependency package.json)
  try {
    const staticPath = require('ffmpeg-static')
    if (staticPath) candidates.push(String(staticPath))
  } catch {}

  // relative fallbacks from this file / cwd
  try {
    const here = dirname(fileURLToPath(import.meta.url))
    candidates.push(
      join(here, '../../../node_modules/ffmpeg-static/ffmpeg'),
      join(here, '../../../node_modules/ffmpeg-static/ffmpeg.exe'),
      join(process.cwd(), 'node_modules/ffmpeg-static/ffmpeg'),
      join(process.cwd(), 'node_modules/ffmpeg-static/ffmpeg.exe')
    )
  } catch {}

  candidates.push('ffmpeg')

  for (const bin of candidates) {
    if (!bin) continue
    if (bin === 'ffmpeg') {
      _ffmpegBin = 'ffmpeg'
      return _ffmpegBin
    }
    try {
      await access(bin, fsConstants.X_OK)
      _ffmpegBin = bin
      return _ffmpegBin
    } catch {
      try {
        await access(bin, fsConstants.F_OK)
        _ffmpegBin = bin
        return _ffmpegBin
      } catch {}
    }
  }

  _ffmpegBin = 'ffmpeg'
  return _ffmpegBin
}

function esc(v = '') {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function brandText() {
  return process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra'
}

function guide(prefix) {
  const p = String(prefix || '.')
  return `
<h2>${premiumEmoji('gear')} Cara Pakai .fotolive</h2>
<p>Ubah video pendek menjadi Telegram Motion Photo (Live Photo). Hasil berupa foto yang bisa ditekan &amp; ditahan untuk memutar gerakan.</p>

<h3>${premiumEmoji('rocket')} Command utama</h3>
<pre>${esc(p)}fotolive</pre>
<blockquote>${premiumEmoji('info')} Reply video lalu ketik perintah di atas.</blockquote>

<pre>${esc(p)}fotolive https://contoh.com/video.mp4</pre>
<blockquote>${premiumEmoji('dot')} Atau kirim URL video langsung.</blockquote>

<h3>${premiumEmoji('tag')} Alias</h3>
<pre>${esc(p)}livephoto</pre>
<pre>${esc(p)}livepic</pre>
<pre>${esc(p)}motionphoto</pre>
<pre>${esc(p)}tofotolive</pre>

<blockquote>${premiumEmoji('sparkle')} Durasi ideal ≤ ${MAX_SEC} detik (lebih panjang dipotong). Maks ~${MAX_MB} MB. Buka di Telegram terbaru untuk efek motion penuh.</blockquote>
<footer>${premiumEmoji('premium')} ${esc(brandText())}</footer>`.trim()
}

function loadingHtml(step = 'memproses') {
  const steps = {
    unduh: `${premiumEmoji('download')} Mengunduh video…`,
    frame: `${premiumEmoji('sparkle')} Mengekstrak frame cover…`,
    encode: `${premiumEmoji('rocket')} Menyusun klip motion…`,
    kirim: `${premiumEmoji('upload')} Mengirim Motion Photo…`,
    memproses: `${premiumEmoji('time')} Memproses Foto Live…`
  }
  return `
<h2>${premiumEmoji('glow')} Foto Live</h2>
<p>${steps[step] || steps.memproses}</p>
<blockquote>${premiumEmoji('info')} Mohon tunggu sebentar, jangan spam perintah.</blockquote>
<footer>${premiumEmoji('premium')} ${esc(brandText())}</footer>`.trim()
}

function successHtml(mode = 'live') {
  const modeNote =
    mode === 'live'
      ? 'Format native <b>Telegram Live Photo</b> — tekan &amp; tahan foto untuk memutar gerakan.'
      : mode === 'group'
        ? 'Dikirim sebagai foto + video (media group). Tekan video untuk memutar.'
        : 'Dikirim sebagai foto dan video terpisah.'

  return `
<h2>${premiumEmoji('check')} Foto Live Siap!</h2>
<p>${premiumEmoji('sparkle')} Video berhasil diubah menjadi Motion Photo.</p>
<blockquote>
${premiumEmoji('idea')} ${modeNote}<br/>
${premiumEmoji('dot')} Optimal di Telegram Android / iOS / Desktop terbaru.
</blockquote>
<footer>${premiumEmoji('premium')} ${esc(brandText())}</footer>`.trim()
}


function plainSuccessCaption() {
  // Caption HTML + emoji premium (tampil premium bila akun Premium; jika tidak, emoji biasa)
  const e = (k) => toMtcuteHtml(premiumEmoji(k))
  return (
    `${e('check')} <b>Foto Live Siap!</b>\n` +
    `${e('sparkle')} Video berhasil diubah menjadi Motion Photo.\n` +
    `${e('idea')} Tekan &amp; tahan foto untuk memutar gerakan.\n` +
    `${e('premium')} ${esc(brandText())}`
  )
}

function parseCaption(h) {
  if (!h) return ''
  try {
    return mtHtml(String(h))
  } catch {
    return String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')
  }
}

function errorHtml(err) {
  return `
<h2>${premiumEmoji('cancel')} Gagal Foto Live</h2>
<p>${premiumEmoji('warning')} ${esc(String(err || 'Terjadi kesalahan').slice(0, 280))}</p>
<blockquote>
${premiumEmoji('info')} Pastikan video valid, ukuran ≤ ${MAX_MB} MB, dan binary FFmpeg tersedia (package <code>ffmpeg-static</code> atau <code>FFMPEG_PATH</code>).
</blockquote>
<footer>${premiumEmoji('premium')} ${esc(brandText())}</footer>`.trim()
}

function cmd(exe, args, timeout = 90000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(exe, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let err = ''
    const t = setTimeout(() => {
      try { proc.kill('SIGKILL') } catch {}
      reject(new Error(`${exe} timeout`))
    }, timeout)
    proc.stderr?.on('data', (d) => {
      err = (err + d.toString()).slice(-1400)
    })
    proc.on('error', (e) => {
      clearTimeout(t)
      const msg = String(e?.message || e)
      if (e?.code === 'ENOENT' || /ENOENT/i.test(msg)) {
        reject(
          new Error(
            'FFmpeg tidak ditemukan (ENOENT). Install dependency ffmpeg-static atau set env FFMPEG_PATH ke path binary ffmpeg.'
          )
        )
      } else {
        reject(e)
      }
    })
    proc.on('close', (code) => {
      clearTimeout(t)
      if (code === 0) resolve(true)
      else reject(new Error(`ffmpeg exit ${code}: ${err.slice(-220)}`))
    })
  })
}

async function validFile(path, minBytes = 200) {
  try {
    const s = await stat(path)
    return s.size >= minBytes
  } catch {
    return false
  }
}

async function downloadUrl(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(90000), redirect: 'follow' })
  if (!res.ok) throw new Error('Download gagal HTTP ' + res.status)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length < 100) throw new Error('File terlalu kecil')
  if (buf.length > MAX_MB * 1024 * 1024) throw new Error(`File > ${MAX_MB} MB`)
  return buf
}

async function getReply(client, msg) {
  try {
    return await client.getReplyTo(msg)
  } catch {
    return null
  }
}

function isVideoMsg(m) {
  if (!m?.media) return false
  const t = String(m.media.type || '').toLowerCase()
  const mime = String(
    m.media.mimeType || m.media.mime_type || m.media.document?.mimeType || ''
  ).toLowerCase()
  return (
    t === 'video' ||
    t === 'animation' ||
    mime.startsWith('video/') ||
    mime === 'image/gif'
  )
}

async function dlMedia(client, message) {
  const buf = Buffer.from(await client.downloadAsBuffer(message.media))
  if (!buf.length) throw new Error('Gagal unduh media')
  if (buf.length > MAX_MB * 1024 * 1024) throw new Error(`Media > ${MAX_MB} MB`)
  return buf
}

async function extractCover(ffmpegBin, videoPath, coverPath) {
  let last
  for (const seek of [null, '0.2', '0.5', '1']) {
    const args = [...FF_BASE]
    if (seek !== null) args.push('-ss', seek)
    args.push(
      '-i', videoPath,
      '-map', '0:v:0',
      '-an', '-sn', '-dn',
      '-frames:v', '1',
      '-vf', 'scale=w=1280:h=1280:force_original_aspect_ratio=decrease:force_divisible_by=2',
      '-q:v', '2',
      coverPath
    )
    try {
      await cmd(ffmpegBin, args, 45000)
      if (await validFile(coverPath, 400)) return true
    } catch (e) {
      last = e
    }
  }
  throw last || new Error('Gagal mengekstrak frame cover dari video')
}

async function makeMotionClip(ffmpegBin, videoPath, outPath) {
  const scale =
    'scale=w=720:h=720:force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p'
  const trials = [
    [
      ...FF_BASE, '-fflags', '+genpts', '-i', videoPath, '-t', String(MAX_SEC),
      '-map', '0:v:0', '-map', '0:a:0?',
      '-sn', '-dn', '-vf', scale,
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28',
      '-c:a', 'aac', '-b:a', '96k',
      '-max_muxing_queue_size', '1024', '-movflags', '+faststart',
      outPath
    ],
    [
      ...FF_BASE, '-fflags', '+genpts', '-i', videoPath, '-t', String(MAX_SEC),
      '-map', '0:v:0',
      '-an', '-sn', '-dn', '-vf', scale,
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28',
      '-max_muxing_queue_size', '1024', '-movflags', '+faststart',
      outPath
    ]
  ]

  let last
  for (const args of trials) {
    try {
      await rm(outPath, { force: true }).catch(() => {})
      await cmd(ffmpegBin, args, 95000)
      if (await validFile(outPath, 800)) return true
    } catch (e) {
      last = e
    }
  }
  throw last || new Error('Gagal encode klip motion')
}

async function richReply(ctx, html) {
  try {
    if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
  } catch {}
  try {
    return await ctx.client.sendText(ctx.msg.chat.id, html, {
      replyTo: ctx.msg.id,
      parseMode: 'html'
    })
  } catch {
    const plain = String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    return ctx.client.sendText(ctx.msg.chat.id, plain.slice(0, 900), { replyTo: ctx.msg.id })
  }
}

async function editStatus(ctx, statusMsg, html) {
  if (!statusMsg?.id) return
  try {
    if (typeof ctx.rich?.edit === 'function') {
      await ctx.rich.edit(statusMsg, html)
      return
    }
  } catch {}
  try {
    await ctx.client.editMessage(ctx.msg.chat.id, statusMsg.id, html, { parseMode: 'html' })
  } catch {}
}

async function deleteStatus(ctx, statusMsg) {
  if (!statusMsg?.id) return
  try {
    await ctx.client.deleteMessages(ctx.msg.chat.id, [statusMsg.id])
  } catch {}
}

async function sendMotionPhoto(ctx, coverBuf, clipBuf, captionHtml = '') {
  const { client, msg } = ctx
  const caption = parseCaption(String(captionHtml || '').trim())

  try {
    await client.sendMedia(
      msg.chat.id,
      InputMedia.photo(coverBuf, {
        fileName: 'fotolive-cover.jpg',
        livePhotoVideo: InputMedia.video(clipBuf, {
          fileName: 'fotolive-motion.mp4',
          supportsStreaming: true
        }),
        ...(caption ? { caption } : {})
      }),
      {
        replyTo: msg.id
      }
    )
    return 'live'
  } catch {
    try {
      if (typeof client.sendMediaGroup === 'function') {
        await client.sendMediaGroup(
          msg.chat.id,
          [
            InputMedia.photo(coverBuf, {
              fileName: 'fotolive-cover.jpg',
              ...(caption ? { caption } : {})
            }),
            InputMedia.video(clipBuf, {
              fileName: 'fotolive-motion.mp4',
              supportsStreaming: true
            })
          ],
          {
            replyTo: msg.id,
            
          }
        )
        return 'group'
      }
    } catch {}

    try {
      await client.sendMedia(
        msg.chat.id,
        InputMedia.photo(coverBuf, {
          fileName: 'fotolive-cover.jpg',
          ...(caption ? { caption } : {})
        }),
        {
          replyTo: msg.id,
          
        }
      )
      await client.sendMedia(
        msg.chat.id,
        InputMedia.video(clipBuf, {
          fileName: 'fotolive-motion.mp4',
          supportsStreaming: true
        }),
        { replyTo: msg.id }
      )
      return 'split'
    } catch {
      return 'split-text'
    }
  }
}


export async function execute(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || process.env.DEFAULT_PREFIX || '.'
  const args = String(ctx.rawArgs || '').trim().split(/\s+/).filter(Boolean)

  // Help / panduan lengkap (native copy via <pre>)
  if (!args.length) {
    const replied = await getReply(client, msg)
    if ((!replied || !isVideoMsg(replied)) && !isVideoMsg(msg)) {
      return richReply(ctx, guide(prefix))
    }
  }

  let statusMsg = null
  try {
    statusMsg = await richReply(ctx, loadingHtml('memproses'))
  } catch {
    try {
      statusMsg = await client.sendText(msg.chat.id, '⏳ Memproses Foto Live…', {
        replyTo: msg.id
      })
    } catch {}
  }

  const dir = await mkdtemp(join(tmpdir(), 'veyra-fotolive-'))
  const rawPath = join(dir, 'input.media')
  const coverPath = join(dir, 'cover.jpg')
  const clipPath = join(dir, 'motion.mp4')

  try {
    const ffmpegBin = await resolveFfmpeg()

    await editStatus(ctx, statusMsg, loadingHtml('unduh'))

    let videoBuf = null
    const replied = await getReply(client, msg)

    if (replied && isVideoMsg(replied)) {
      videoBuf = await dlMedia(client, replied)
    } else if (isVideoMsg(msg)) {
      videoBuf = await dlMedia(client, msg)
    } else if (args[0] && /^https?:\/\//i.test(args[0])) {
      videoBuf = await downloadUrl(args[0])
    }

    if (!videoBuf?.length) {
      throw new Error(
        `Kirim/reply video, atau gunakan:\n${prefix}fotolive <videoUrl>`
      )
    }

    await writeFile(rawPath, videoBuf)

    await editStatus(ctx, statusMsg, loadingHtml('frame'))
    await extractCover(ffmpegBin, rawPath, coverPath)
    const coverBuf = await readFile(coverPath)

    await editStatus(ctx, statusMsg, loadingHtml('encode'))
    await makeMotionClip(ffmpegBin, rawPath, clipPath)
    const clipBuf = await readFile(clipPath)

    await editStatus(ctx, statusMsg, loadingHtml('kirim'))
    const mode = await sendMotionPhoto(ctx, coverBuf, clipBuf, plainSuccessCaption())

    await deleteStatus(ctx, statusMsg)
    // Jika caption gagal menempel, kirim teks sukses terpisah
    if (mode === 'split-text') {
      await richReply(ctx, successHtml('split'))
    }
  } catch (e) {
    const err = String(e?.message || e).slice(0, 320)
    try {
      if (statusMsg?.id) await editStatus(ctx, statusMsg, errorHtml(err))
      else await richReply(ctx, errorHtml(err))
    } catch {
      await client
        .sendText(msg.chat.id, `❌ Gagal Foto Live: ${err}`, { replyTo: msg.id })
        .catch(() => {})
    }
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

// SIMPLE FORMAT (loader juga support export run)
export async function run(ctx) {
  return execute(ctx)
}

export default function register({ registry }) {
  const names = ['fotolive', 'livephoto', 'livepic', 'motionphoto', 'tofotolive']
  for (const n of names) {
    if (registry.get(n)) continue
    registry.register(n, execute, {
      primary: 'fotolive',
      title: meta.title,
      description: meta.description,
      usage: meta.usage,
      category: meta.category,
      emoji: meta.emoji,
      aliases: meta.aliases
    })
  }
}
