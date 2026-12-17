import assert from 'node:assert/strict'
import { createProgressReporter, retryAfterMs, spinnerFrame } from '../PyroUbot/core/helpers/cfd-progress.js'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const quiet = { warn() {}, log() {} }

// 1) coalesce + urutan + state final terkirim
{
  const seen = []
  let inFlight = 0, maxInFlight = 0
  const rep = createProgressReporter({
    minGapMs: 40, tickMs: 0, log: quiet,
    edit: async (st) => {
      inFlight++; maxInFlight = Math.max(maxInFlight, inFlight)
      await sleep(15)
      seen.push(st.done)
      inFlight--
    }
  })
  rep.start({ done: 0, total: 20 })
  for (let i = 1; i <= 19; i++) { rep.update({ done: i, total: 20 }); await sleep(5) }
  await rep.finish({ done: 20, total: 20 })
  assert.equal(maxInFlight, 1, 'edit tidak boleh paralel')
  assert.equal(seen.at(-1), 20, 'state terakhir harus 100%')
  assert.ok(seen.length < 20, `update harus digabung (dapat ${seen.length} edit)`)
  assert.deepEqual([...seen].sort((a, b) => a - b), seen, 'urutan tidak boleh mundur')
  console.log('ok coalesce:', seen.join(','))
}

// 2) flood-wait dihormati lalu lanjut dengan state terbaru
{
  let calls = 0
  const times = []
  const seen = []
  const rep = createProgressReporter({
    minGapMs: 10, tickMs: 0, log: quiet,
    edit: async (st) => {
      calls++
      times.push(Date.now())
      if (calls === 1) {
        const e = new Error('Too Many Requests: retry after 1')
        e.response = { data: { parameters: { retry_after: 1 } } }
        throw e
      }
      seen.push(st.done)
    }
  })
  rep.start({ done: 0, total: 3 })
  rep.update({ done: 1, total: 3 })
  await sleep(20)
  rep.update({ done: 2, total: 3 })
  await rep.finish({ done: 3, total: 3 })
  assert.equal(seen.at(-1), 3)
  assert.ok(times[1] - times[0] >= 1000, 'harus menunggu retry_after')
  console.log('ok flood-wait, gap =', times[1] - times[0], 'ms')
}

// 3) kegagalan beruntun → berhenti spam, tapi finish() tetap mencoba state akhir
{
  let calls = 0
  let finalOk = false
  const rep = createProgressReporter({
    minGapMs: 5, tickMs: 0, maxConsecutiveFailures: 3, log: quiet,
    edit: async (st, { final }) => {
      calls++
      if (st.finished) { finalOk = true; return }
      throw new Error('boom')
    }
  })
  rep.start({ done: 0, total: 9 })
  for (let i = 1; i < 9; i++) { rep.update({ done: i, total: 9 }); await sleep(12) }
  const before = calls
  await rep.finish({ done: 9, total: 9 })
  assert.ok(before <= 4, `harus berhenti setelah 3 gagal (calls=${before})`)
  assert.ok(finalOk, 'state akhir tetap dicoba')
  console.log('ok dead-then-final, calls before final =', before)
}

// 4) ticker menggerakkan spinner saat idle
{
  const frames = []
  const rep = createProgressReporter({
    minGapMs: 5, tickMs: 60, log: quiet,
    edit: async (st, { frame }) => { frames.push(frame) }
  })
  rep.start({ done: 0, total: 2 })
  await sleep(330)
  await rep.finish({ done: 2, total: 2 })
  assert.ok(new Set(frames).size >= 3, `spinner harus berganti (frames=${frames})`)
  console.log('ok ticker frames:', frames.join(','))
}

// 5) helper
assert.equal(retryAfterMs({ response: { data: { parameters: { retry_after: 7 } } } }), 7000)
assert.equal(retryAfterMs(new Error('FLOOD_WAIT_12')), 12000)
assert.equal(retryAfterMs(new Error('message is not modified')), 0)
assert.equal(spinnerFrame(0), '⠋'); assert.equal(spinnerFrame(10), '⠋'); assert.equal(spinnerFrame(-1), '⠏')
console.log('ALL PASS')
