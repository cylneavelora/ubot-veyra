// Meymell MTcute Video Helper v2: checked streams, bounded FFmpeg, graceful fallbacks.
// Shared by fotolive.js, videothumb.js and liveclip.js. No core patch is required.
export const meta = { hidden: true, title: 'Celine video helper', emoji: 'premium' }

import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { InputMedia } from '@mtcute/node'

const MAX_INPUT = 24 * 1024 * 1024
const MAX_OUTPUT = 30 * 1024 * 1024
const CLIP_SECONDS = 6
const TO = { probe: 18000, thumbnail: 40000, video: 95000 }

function msgError(error) {
  return String(error?.message || error || 'Unknown error').replace(/[\r\n\t ]+/g, ' ').slice(0, 280)
}
async function reply(ctx, text) {
  if (typeof ctx.msg?.replyText === 'function') return ctx.msg.replyText(text)
  return ctx.client.sendText(ctx.msg.chat.id, text, { replyTo: ctx.msg.id })
}
function cmd(exe, args, timeout = 45000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(exe, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let settled = false
    let stdout = Buffer.alloc(0)
    let stderr = ''
    const done = (err, val) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (err) reject(err)
      else resolve(val)
    }
    const timer = setTimeout(() => {
      proc.kill('SIGKILL')
      done(new Error(`${exe} timeout (${Math.round(timeout / 1000)}s)`))
    }, timeout)
    proc.on('error', (e) => done(new Error(`Gagal menjalankan ${exe}: ${e.message}`)))
    proc.stdout?.on('data', (part) => {
      if (stdout.length < 1024 * 1024) stdout = Buffer.concat([stdout, part]).subarray(0, 1024 * 1024)
    })
    proc.stderr?.on('data', (part) => {
      stderr = (stderr + part.toString()).slice(-1600)
    })
    proc.on('close', (code, signal) => {
      if (code === 0) return done(null, { stdout, stderr })
      done(new Error(`${exe} keluar ${code ?? signal}: ${stderr.slice(-320)}`))
    })
  })
}
async function probe(file) {
  const { stdout } = await cmd('ffprobe', [
    '-v', 'error', '-show_streams', '-show_format', '-of', 'json', file
  ], TO.probe)
  const parsed = JSON.parse(stdout.toString('utf8'))
  const streams = Array.isArray(parsed.streams) ? parsed.streams : []
  const video = streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic)
  if (!video) throw new Error('File balasan tidak mempunyai stream video yang dapat diproses.')
  return { video, hasAudio: streams.some(s => s.codec_type === 'audio'), format: parsed.format || {} }
}
async function validMedia(file, minBytes = 256) {
  const stat = await fs.stat(file)
  return stat.size >= minBytes && stat.size <= MAX_OUTPUT
}
async function getVideo(ctx) {
  let quoted = null
  try { quoted = await ctx.client.getReplyTo(ctx.msg) } catch { /* no replied message */ }
  if (!quoted?.media) throw new Error('Reply pesan VIDEO atau GIF Telegram, lalu ketik .fotolive.')
  const media = quoted.media
  const kind = String(media.type || '').toLowerCase()
  const mime = String(media.mimeType || media.mime || '').toLowerCase()
  if (!['video', 'animation', 'document'].includes(kind) || (kind === 'document' && !mime.startsWith('video/'))) {
    throw new Error('Pesan yang direply harus berupa video/GIF, bukan foto biasa.')
  }
  const bytes = await ctx.client.downloadAsBuffer(media)
  const data = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes || [])
  if (data.length < 256) throw new Error('Video terunduh kosong/tidak lengkap. Coba kirim ulang video sebagai file.')
  if (data.length > MAX_INPUT) throw new Error('Video terlalu besar. Maksimal 24 MB untuk fitur ini.')
  return { data, kind, mime }
}
const FF = ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', '-filter_threads', '1', '-filter_complex_threads', '1', '-threads', '1']
async function makeThumbnail(raw, dest) {
  let last
  // Some clips have no usable frame at 0.3s. Try from frame zero first.
  for (const seek of [null, '0.35', '1']) {
    const args = [...FF]
    if (seek !== null) args.push('-ss', seek)
    args.push('-i', raw, '-map', '0:v:0', '-an', '-sn', '-dn', '-frames:v', '1',
      '-vf', 'scale=w=960:h=960:force_original_aspect_ratio=decrease:force_divisible_by=2', '-q:v', '3', dest)
    try {
      await cmd('ffmpeg', args, TO.thumbnail)
      if (await validMedia(dest)) return true
    } catch (error) { last = error }
  }
  if (last) throw last
  throw new Error('Tidak ada frame foto yang bisa diekstrak.')
}
async function makeClip(raw, dest, hasAudio) {
  let last = null
  const scale = 'scale=w=720:h=720:force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p'
  const trials = [
    { v: 'libx264', a: hasAudio },
    { v: 'libx264', a: false },
    { v: 'mpeg4', a: false }
  ]
  for (const trial of trials) {
    await fs.rm(dest, { force: true }).catch(() => {})
    const args = [
      ...FF, '-fflags', '+genpts', '-i', raw, '-t', String(CLIP_SECONDS),
      '-map', '0:v:0', ...(trial.a ? ['-map', '0:a:0?'] : []),
      '-sn', '-dn', '-vf', scale, '-threads:v', '1',
      '-c:v', trial.v, '-pix_fmt', 'yuv420p',
      ...(trial.v === 'libx264' ? ['-preset', 'ultrafast', '-crf', '29'] : ['-q:v', '6']),
      ...(trial.a ? ['-c:a', 'aac', '-b:a', '96k'] : ['-an']),
      '-max_muxing_queue_size', '1024', '-movflags', '+faststart', dest
    ]
    try {
      await cmd('ffmpeg', args, TO.video)
      if (!(await validMedia(dest))) throw new Error('Video MP4 kosong setelah encode.')
      await probe(dest) // Don't send zero-packet / non-video output
      return { file: dest, fallback: false }
    } catch (e) { last = e }
  }
  throw new Error('Konversi MP4 gagal setelah 3 percobaan: ' + msgError(last))
}
async function sendPhoto(ctx, buf) {
  return ctx.client.sendMedia(ctx.msg.chat.id, InputMedia.photo(buf, { fileName: 'fotolive-cover.jpg' }), { replyTo: ctx.msg.id })
}
async function sendClip(ctx, buf) {
  return ctx.client.sendMedia(ctx.msg.chat.id, InputMedia.video(buf, { fileName: 'fotolive.mp4' }), { replyTo: ctx.msg.id })
}
async function sendOriginal(ctx, data) {
  // Source may be .mov/.webm; document fallback avoids mislabeling as MP4.
  return ctx.client.sendMedia(ctx.msg.chat.id,
    InputMedia.document(data, { fileName: 'video-asli-telegram.bin', fileMime: 'application/octet-stream' }),
    { replyTo: ctx.msg.id })
}
export async function runMedia(ctx, feature) {
  let tmp = ''
  try {
    const source = await getVideo(ctx)
    tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'celine-fotolive-'))
    const raw = path.join(tmp, 'input.media')
    const cover = path.join(tmp, 'cover.jpg')
    const clip = path.join(tmp, 'clip.mp4')
    await fs.writeFile(raw, source.data)
    const info = await probe(raw)

    if (feature === 'videothumb') {
      await makeThumbnail(raw, cover)
      return sendPhoto(ctx, await fs.readFile(cover))
    }

    let clipOk = false
    let clipError
    try {
      await makeClip(raw, clip, info.hasAudio)
      clipOk = true
    } catch (error) { clipError = error }

    if (feature === 'liveclip') {
      if (clipOk) return sendClip(ctx, await fs.readFile(clip))
      await reply(ctx, '⚠️ FFmpeg tidak dapat mengonversi klip; mengirim video sumber sebagai dokumen. ' + msgError(clipError))
      return sendOriginal(ctx, source.data)
    }

    let coverOk = false
    let coverError
    try { await makeThumbnail(raw, cover); coverOk = true } catch (error) { coverError = error }

    if (coverOk && clipOk) {
      const photo = await fs.readFile(cover)
      const mp4 = await fs.readFile(clip)
      if (typeof ctx.client.sendMediaGroup === 'function') {
        try {
          return await ctx.client.sendMediaGroup(ctx.msg.chat.id,
            [InputMedia.photo(photo, { fileName: 'fotolive-cover.jpg' }), InputMedia.video(mp4, { fileName: 'fotolive.mp4' })],
            { replyTo: ctx.msg.id })
        } catch { /* fall back to two separate messages */ }
      }
      await sendPhoto(ctx, photo)
      return sendClip(ctx, mp4)
    }

    if (coverOk) await sendPhoto(ctx, await fs.readFile(cover))
    if (clipOk) {
      if (!coverOk) await reply(ctx, '⚠️ Thumbnail gagal dibuat: ' + msgError(coverError))
      return sendClip(ctx, await fs.readFile(clip))
    }
    await reply(ctx, '⚠️ FFmpeg tidak bisa membuat klip (' + msgError(clipError) + '). Mengirim video asal agar fitur tetap menghasilkan media.')
    return sendOriginal(ctx, source.data)
  } catch (error) {
    return reply(ctx, '❌ Fotolive: ' + msgError(error))
  } finally {
    if (tmp) await fs.rm(tmp, { recursive: true, force: true }).catch(() => {})
  }
}
