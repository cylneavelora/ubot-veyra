/**
 * CFD PROGRESS REPORTER
 *
 * Mengedit SATU pesan rich secara real-time (0% → 100%) tanpa banjir request:
 *  - edit selalu berurutan (tidak pernah 2 edit paralel ke pesan yang sama)
 *  - update beruntun digabung (coalesce) → selalu menampilkan state TERBARU
 *  - jarak minimum antar edit (minGapMs) supaya aman dari rate-limit Telegram
 *  - 429 / FLOOD_WAIT dihormati (retry_after) lalu otomatis lanjut
 *  - ticker ringan menggerakkan spinner saat menunggu delay antar target
 *  - finish() menjamin state akhir (100%) benar-benar terkirim
 *
 * Modul ini TIDAK tahu apa pun soal Telegram: cara mengedit disuntik lewat
 * `edit(state, { final, frame })`, sehingga mudah dites dengan mock.
 */

export const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']

export function spinnerFrame(frame = 0) {
  const n = SPINNER_FRAMES.length
  return SPINNER_FRAMES[((Number(frame) || 0) % n + n) % n]
}

/** Baca durasi tunggu (ms) dari error Bot API / MTProto; 0 jika bukan flood-wait. */
export function retryAfterMs(error) {
  const fromParams = Number(error?.response?.data?.parameters?.retry_after || 0)
  if (fromParams > 0) return Math.ceil(fromParams * 1000)
  const text = String(
    error?.response?.data?.description || error?.message || error || ''
  )
  const m = /retry after (\d+)/i.exec(text) || /FLOOD_WAIT_(\d+)/i.exec(text) || /wait of (\d+) seconds/i.exec(text)
  if (m) return Number(m[1]) * 1000
  if (/too many requests|\b429\b/i.test(text)) return 3000
  return 0
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function createProgressReporter({
  edit,
  minGapMs = 800,
  tickMs = 1500,
  maxConsecutiveFailures = 6,
  maxFloodWaitMs = 30_000,
  sleep = defaultSleep,
  log = console
} = {}) {
  if (typeof edit !== 'function') throw new TypeError('createProgressReporter: edit wajib berupa function')

  let latest = null
  let dirty = false
  let finalRequested = false
  let frame = 0
  let lastAt = 0
  let blockedUntil = 0
  let failures = 0
  let dead = false
  let ticker = null
  let workerPromise = null
  let editsOk = 0

  function stopTicker() {
    if (ticker) {
      clearInterval(ticker)
      ticker = null
    }
  }

  async function worker() {
    while (dirty && !dead) {
      const wait = Math.max(blockedUntil, lastAt + minGapMs) - Date.now()
      // Tunggu dulu BARU ambil state: update yang masuk selama menunggu ikut
      // tergabung, dan flag dirty direset setelahnya (tidak ada edit ganda).
      if (wait > 0) await sleep(Math.min(wait, maxFloodWaitMs))

      dirty = false
      const state = { ...latest }
      const isFinal = finalRequested && state.finished === true
      try {
        await edit(state, { final: isFinal, frame })
        failures = 0
        editsOk++
      } catch (error) {
        const waitMs = retryAfterMs(error)
        if (waitMs > 0) {
          blockedUntil = Date.now() + Math.min(waitMs, maxFloodWaitMs) + 150
          dirty = true // coba lagi dengan state terbaru setelah flood-wait
          log.warn?.(`[CFD PROGRESS] flood-wait ${Math.ceil(waitMs / 1000)}s, lanjut otomatis`)
        } else {
          failures++
          if (failures >= maxConsecutiveFailures) {
            dead = true
            log.warn?.(`[CFD PROGRESS] edit gagal ${failures}x berturut-turut, live-edit dihentikan: ${error?.message || error}`)
          } else if (isFinal) {
            dirty = true // state akhir wajib terkirim; coba lagi
          }
        }
      }
      lastAt = Date.now()
    }
  }

  function kick() {
    if (!workerPromise) {
      workerPromise = worker()
        .catch(() => {})
        .finally(() => {
          workerPromise = null
          if (dirty && !dead) kick()
        })
    }
    return workerPromise
  }

  return {
    /** Mulai ticker spinner. State awal sudah tampil di pesan, jadi tidak di-push. */
    start(state) {
      latest = { ...state }
      if (tickMs > 0 && !ticker) {
        ticker = setInterval(() => {
          if (dead || finalRequested || !latest) return
          // Hanya gerakkan spinner kalau sedang idle (tidak ada edit baru-baru ini).
          if (Date.now() - lastAt < tickMs - 200) return
          frame++
          dirty = true
          kick()
        }, tickMs)
        ticker.unref?.()
      }
    },

    /** Update progress (non-blocking). Update beruntun otomatis digabung. */
    update(state) {
      if (finalRequested) return
      latest = { ...state, finished: false }
      frame++
      dirty = true
      kick()
    },

    /** Kirim state akhir dan TUNGGU sampai benar-benar terkirim (atau menyerah). */
    async finish(state) {
      finalRequested = true
      stopTicker()
      latest = { ...state, finished: true }
      dirty = true
      dead = false // state akhir selalu dicoba sekali lagi
      failures = 0
      for (let i = 0; i < 4; i++) {
        await kick()
        if (!dirty) break
      }
    },

    stop() {
      stopTicker()
    },

    get stats() {
      return { editsOk, dead, failures }
    }
  }
}
