import { randomInt } from 'node:crypto'
import https from 'node:https'
import http from 'node:http'
import { InputMedia } from '@mtcute/node'
import axios from 'axios'

export const meta = {
  title: 'Video Bokep',
  description: 'Ambil satu video bokep random, di jamin kamu langsung crt.',
  usage: '{prefix}sendbokep',
  category: 'Fun',
  emoji: 'premium'
}

// Daftar dari request user. Duplicate otomatis dibuang dan URL malformed otomatis tidak dipakai.
const RAW_VIDEO_LIST = [
  'https://files.catbox.moe/3yko44.mp4',
  'https://files.catbox.moe/ebisdh.mp4',
  'https://files.catbox.moe/85mjwm.mp4',
  'https://files.catbox.moe/fxe94h.mp4',
  'https://files.catbox.moe/xlbafn.mp4',
  'https://files.catbox.moe/eti8qi.mp4',
  'https://files.catbox.moe/0728bg.mp4',
  'https://files.catbox.moe/6bkokw.mp4',
  'https://files.catbox.moe/y4rote.mp4',
  'https://files.catbox.moe/svw26n.mp4',
  'https://files.catbox.moe/tw6m9q.mp4',
  'https://files.catbox.moe/o1ipxw.mp4',
  'https://files.catbox.moe/wqe1r7.mp4',
  'https://files.catbox.moe/b99qh3.mp4',
  'https://files.catbox.moe/o1sq2k.mp4',
  'https://files.catbox.moe/zqaszb.mp4',
  'https://files.catbox.moe/apqlvo.mp4',
  'https://files.catbox.moe/cdl11t.mp4',
  'https://files.catbox.moe/jdopgq.mp4',
  'https://files.catbox.moe/8ca9cw.mp4',
  'https://files.catbox.moe/52oh63.mp4',
  'https://files.catbox.moe/rt62tl.mp4',
  'https://files.catbox.moe/occ3en.mp4',
  'https://files.catbox.moe/8c7gz3.mp4',
  'https://files.catbox.moe/h2w5jl.mp4',
  'https://files.catbox.moe/dmbizk.mp4',
  'https://files.catbox.moe/3288uf.mp4',
  'https://files.catbox.moe/rdggsh.mp4',
  'https://files.catbox.moe/1a78ht.mp4',
  'https://files.catbox.moe/a537h1.mp4',
  'https://files.catbox.moe/n992te.mp4',
  'https://files.catbox.moe/gv4087.mp4',
  'https://files.catbox.moe/n37liq.mp4',
  'https://files.catbox.moe/3g2djb.mp4',
  'https://files.catbox.moe/q9f2rs.mp4',
  'https://files.catbox.moe/4x09p9.mp4',
  'https://files.catbox.moe/83fd5h.mp4',
  'https://files.catbox.moe/6di4hn.mp4',
  'https://files.catbox.moe/ltdsbm.mp4',
  'https://files.catbox.moe/71l6bo.mp4',
  'https://files.catbox.moe/0eisok.mp4',
  'https://files.catbox.moe/r3ip1j.mp4',
  'https://files.catbox.moe/pmyi1y.mp4',
  'https://files.catbox.moe/y8hmau.mp4',
  'https://files.catbox.moe/wmda7z.mp4',
  'https://files.catbox.moe/iajl3r.mp4',
  'https://files.catbox.moe/nk5l10.mp4',
  'https://files.catbox.moe/p69jdc.mp4',
  'https://files.catbox.moe/tvj95b.mp4',
  'https://files.catbox.moe/br8crz.mp4',
  'https://files.catbox.moe/8y32qo.mp4',
  'https://files.catbox.moe/9w39ag.mp4',
  'https://files.catbox.moe/uw6qbs.mp4',
  'https://files.catbox.moe/dxn5oj.mp4',
  'https://files.catbox.moe/qfl235.mp4',
  'https://files.catbox.moe/e5ci9z.mp4'
]

const VIDEO_LIST = [...new Set(
  RAW_VIDEO_LIST
    .map((url) => String(url || '').trim())
    .filter((url) => /^https:\/\/files\.catbox\.moe\/[a-z0-9]+\.mp4$/i.test(url))
)]

const VIDEO_TIMEOUT_MS = Math.max(
  30000,
  Number(process.env.RANDOM_VIDEO_TIMEOUT_MS || 180000)
)

const MAX_TRIES = Math.max(
  1,
  Math.min(12, Number(process.env.RANDOM_VIDEO_MAX_TRIES || 8))
)

const RUNTIME_KEY = Symbol.for('raraa.random.video.runtime.v1')
const runtime = globalThis[RUNTIME_KEY] ||= {
  lastByUserbot: new Map()
}

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function errorText(error) {
  return String(
    error?.cause?.message || 
    error?.rpcError?.errorMessage ||
    error?.errorMessage ||
    error?.response?.data?.description ||
    error?.message ||
    error ||
    'UNKNOWN_ERROR'
  )
}

function shuffledCrypto(items = []) {
  const out = items.slice()

  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }

  return out
}

function randomCandidates(userbotId) {
  if (!VIDEO_LIST.length) return []

  const last = runtime.lastByUserbot.get(String(userbotId)) || ''
  let pool = VIDEO_LIST

  if (VIDEO_LIST.length > 1 && last) {
    pool = VIDEO_LIST.filter((url) => url !== last)
  }

  return shuffledCrypto(pool).slice(0, Math.min(MAX_TRIES, pool.length))
}

async function deleteLoading(client, msg, loading) {
  if (!loading) return

  try {
    if (typeof loading.delete === 'function') {
      await loading.delete({ revoke: true })
      return
    }
  } catch {}

  try {
    await client.deleteMessages([loading], { revoke: true })
    return
  } catch {}

  const id = Number(
    loading?.id ||
    loading?.messageId ||
    loading?.message_id ||
    0
  )

  if (!id) return

  try {
    await client.deleteMessagesById(msg.chat.id, [id], { revoke: true })
    return
  } catch {}

  try {
    await client.deleteMessagesById(msg.chat.id, [id])
  } catch {}
}

const httpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 8,
  timeout: 60000
})
const httpAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 8,
  timeout: 60000
})

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

// Download robust: retry + keepAlive agent (atasi ECONNRESET intermittent)
async function fetchVideo(url, retries = 3) {
  let lastErr = null
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: VIDEO_TIMEOUT_MS,
        maxContentLength: 80 * 1024 * 1024,
        maxBodyLength: 80 * 1024 * 1024,
        httpsAgent,
        httpAgent,
        validateStatus: (s) => s >= 200 && s < 400,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'video/mp4,video/*;q=0.9,*/*;q=0.5',
          'Connection': 'keep-alive',
          'Referer': 'https://catbox.moe/'
        }
      })

      const contentType = String(response.headers['content-type'] || '').toLowerCase()
      if (contentType && !contentType.includes('video') && !contentType.includes('octet-stream') && !contentType.includes('binary')) {
        throw new Error(`VIDEO_CONTENT_TYPE_${contentType}`)
      }

      const buf = Buffer.from(response.data)
      if (!buf.length || buf.length < 1024) {
        throw new Error('VIDEO_EMPTY_OR_TOO_SMALL')
      }
      return buf
    } catch (error) {
      lastErr = error
      const code = error.code || error.message || 'DOWNLOAD_FAILED'
      if (error.response) {
        lastErr = new Error(`HTTP_${error.response.status}`)
      } else {
        lastErr = new Error(String(code))
      }
      // retry on network reset / timeout
      const retryable = /ECONNRESET|ETIMEDOUT|ECONNABORTED|EAI_AGAIN|ENOTFOUND|socket hang up|timeout/i.test(String(code))
      if (attempt < retries && retryable) {
        await sleep(400 * attempt * attempt)
        continue
      }
      break
    }
  }
  throw lastErr || new Error('DOWNLOAD_FAILED')
}

async function sendRandomVideo({ client, msg, self, rich }) {
  if (!VIDEO_LIST.length) {
    return rich.reply(`
<h2>${rich.emoji('cancel')} VIDEO BOKEP TIDAK TERSEDIA</h2>
<table bordered striped>
<tr><th>${rich.emoji('database')} Total</th><td><b>0</b></td></tr>
<tr><th>${rich.emoji('warning')} Status</th><td><b>DAFTAR VIDEO BOKEP KOSONG</b></td></tr>
</table>`, {
      title: 'Video Bokep Tidak Tersedia',
      description: 'Daftar video Bokep kosong'
    })
  }

  let loading = null
  const failures = []

  try {
    loading = await rich.reply(`
<h2>${rich.emoji('refresh')} RANDOM VIDEO BOKEP</h2>
<table bordered striped>
<tr><th>${rich.emoji('premium')} Userbot</th><td>${self.username ? `<b>@${esc(self.username)}</b>` : `<code>${self.id}</code>`}</td></tr>
<tr><th>${rich.emoji('database')} Pool</th><td><b>${VIDEO_LIST.length} VIDEO BOKEP</b></td></tr>
<tr><th>${rich.emoji('status')} Status</th><td><b>MENGAMBIL VIDEO BOKEP RANDOM...</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Sedang memilih video bokep buatmu tunggu.</blockquote>`, {
      title: 'Random Video Bokep',
      description: 'Mengambil video Bokep...'
    })

    const candidates = randomCandidates(self.id)

    for (const url of candidates) {
      try {
        let sent = false
        // 1) Download buffer + upload (paling stabil di Telegram)
        try {
          const buffer = await fetchVideo(url, 3)
          const fileName = `random_${Date.now()}_${randomInt(1000, 9999)}.mp4`
          await client.sendMedia(
            msg.chat.id,
            InputMedia.video(buffer, {
              fileName,
              fileMime: 'video/mp4'
            }),
            {
              caption: 'DONE KAK VIDEONYA HEHE💦',
              replyTo: msg.id
            }
          )
          sent = true
        } catch (dlErr) {
          // 2) Fallback: kirim via URL remote (mtcute/Telegram download server-side)
          try {
            await client.sendMedia(
              msg.chat.id,
              InputMedia.video(url, {
                fileName: `random_${Date.now()}.mp4`,
                fileMime: 'video/mp4'
              }),
              {
                caption: 'DONE KAK VIDEONYA HEHE💦',
                replyTo: msg.id
              }
            )
            sent = true
          } catch (urlErr) {
            throw new Error(`${errorText(dlErr)} | URL_FALLBACK:${errorText(urlErr)}`)
          }
        }

        if (!sent) throw new Error('SEND_FAILED')
        runtime.lastByUserbot.set(String(self.id), url)
        await deleteLoading(client, msg, loading)
        loading = null
        return
      } catch (error) {
        failures.push({
          url,
          error: errorText(error)
        })
      }
    }

    throw new Error(
      failures.length
        ? failures.map((row) => row.error).join(' | ')
        : 'VIDEO_RANDOM_GAGAL'
    )
  } catch (error) {
    await deleteLoading(client, msg, loading)
    loading = null

    return rich.reply(`
<h2>${rich.emoji('cancel')} RANDOM VIDEO BOKEP GAGAL</h2>
<table bordered striped>
<tr><th>${rich.emoji('database')} Video Bokep</th><td><b>${VIDEO_LIST.length}</b></td></tr>
<tr><th>${rich.emoji('warning')} Dicoba</th><td><b>${failures.length || 1}</b></td></tr>
<tr><th>${rich.emoji('code')} Error</th><td><code>${esc(errorText(error)).slice(0, 900)}</code></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} Link yang gagal otomatis dilewati. Jalankan command lagi untuk mencoba video bokep lain.</blockquote>`, {
      title: 'Random Video Bokep Gagal',
      description: errorText(error).slice(0, 120)
    })
  } finally {
    await deleteLoading(client, msg, loading)
  }
}

export default function register({ registry }) {
  registry.register(['sendbokep', 'sendvideo', 'svideo'], sendRandomVideo, {
    description: 'Kirim satu video bokep random dengan loading Rich Message jamin langsung crt.',
    usage: '{prefix}sendbokep',
    emoji: 'premium'
  })
}
