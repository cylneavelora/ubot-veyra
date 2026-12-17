// Tes animator RGB: tanpa jaringan (Telegram call di-stub).
import assert from 'node:assert/strict'
import { RichUI } from '../PyroUbot/core/helpers/rich-ui.js'
import { startRgbCycle, stopAllRgbForChat, rgbActiveCount, stopAllRgb, recolorMarkup } from '../PyroUbot/core/helpers/rgb-buttons.js'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ui = new RichUI({ token: 'test' })
let calls = []
ui.call = async (method, payload) => { calls.push({ method, payload }); return { message_id: 1 } }

const kb = (style = 'primary', frame = 0) => ({
  inline_keyboard: [[
    ui.button('Account (1)', { callbackData: 'ui:cat:0:0', style, emoji: frame ? 'rocket' : 'module' }),
    ui.button('AI (4)', { callbackData: 'ui:cat:1:0', style, emoji: 'module' })
  ]]
})
const styleOf = (c) => c.payload.rich_message?.html.match(/style="(\w+)"/g)?.map((x) => x.slice(7, -1))

// 1) Private: edit in-place, warna berganti biru→hijau→merah, semua tombol satu warna per frame
calls = []
startRgbCycle({ ui, chatId: 111, messageId: 7, html: '<p>Help</p>', buildMarkup: kb, delayMs: 10, groupDelayMs: 10, minDelayMs: 0, maxCycles: 4 })
await sleep(700)
assert.ok(calls.length >= 4, 'harus ada edit berulang')
assert.ok(calls.every((c) => c.method === 'editMessageText' && c.payload.message_id === 7), 'private harus edit pesan yg sama')
const seq = calls.slice(0, 3).map((c) => styleOf(c))
assert.deepEqual(seq, [['success', 'success'], ['danger', 'danger'], ['primary', 'primary']])
console.log('✓ private: edit in-place + urutan warna', seq.map((s) => s[0]).join(' → '))

// 2) Grup: TIDAK boleh kirim pesan baru (bug lama), harus editMessageText
calls = []
startRgbCycle({ ui, chatId: -100123, messageId: 9, html: '<p>Help</p>', buildMarkup: kb, delayMs: 10, groupDelayMs: 10, minDelayMs: 0, maxCycles: 3 })
await sleep(1500)
assert.ok(calls.length >= 3)
assert.ok(calls.every((c) => c.method === 'editMessageText'), 'grup harus edit, bukan sendRichMessage')
console.log('✓ grup: edit in-place (tidak spam pesan baru)')

// 3) stopAllRgbForChat hanya menghentikan chat itu, bukan animasi lain
stopAllRgb()
startRgbCycle({ ui, chatId: 1, messageId: 1, html: 'a', buildMarkup: kb, delayMs: 700, maxCycles: 5 })
startRgbCycle({ ui, chatId: 2, messageId: 1, html: 'b', buildMarkup: kb, delayMs: 700, maxCycles: 5 })
startRgbCycle({ ui, inlineMessageId: 'abc', ownerId: 3, html: 'c', buildMarkup: kb, delayMs: 700, maxCycles: 5 })
stopAllRgbForChat(1)
assert.equal(rgbActiveCount(), 2, 'animasi chat lain & inline tidak boleh ikut mati')
stopAllRgb()
assert.equal(rgbActiveCount(), 0)
console.log('✓ stop per-chat tidak mematikan animasi orang lain')

// 4) Rate limit 429 → tidak crash, tidak downgrade
let n = 0
ui.call = async (method, payload) => {
  n += 1
  if (n === 1) { const e = new Error('Too Many Requests: retry after 1'); e.response = { data: { description: e.message, parameters: { retry_after: 1 } } }; throw e }
  return { message_id: 1 }
}
startRgbCycle({ ui, chatId: 5, messageId: 5, html: 'x', buildMarkup: kb, delayMs: 10, minDelayMs: 0, maxCycles: 2 })
await sleep(2600)
assert.ok(n >= 2, 'harus lanjut setelah backoff')
stopAllRgb()
console.log('✓ rate limit ditangani (backoff, lanjut)')
// 5) recolorMarkup: semua tombol satu warna + ikon berputar, markup asli tidak berubah
const orig = { inline_keyboard: [[
  { text: 'A', callback_data: 'ih:1:h:0', style: 'primary', icon_custom_emoji_id: '111' },
  { text: 'B', callback_data: 'ih:1:h:1', style: 'danger', icon_custom_emoji_id: '222' }
], [{ text: 'C', callback_data: 'x', style: 'success' }]] }
const rc = recolorMarkup(orig, 'danger', 2, ['9001', '9002', '9003'])
assert.ok(rc.inline_keyboard.flat().every((b) => b.style === 'danger'))
assert.notEqual(rc.inline_keyboard[0][0].icon_custom_emoji_id, '111')
assert.equal(orig.inline_keyboard[0][0].style, 'primary', 'markup asli tidak boleh berubah')
assert.equal(rc.inline_keyboard[0][0].callback_data, 'ih:1:h:0')
console.log('✓ recolorMarkup (semua tombol satu warna, ikon berputar)')

// 6) Edit lewat recolorMarkup menghasilkan <tg-button style=...> berbeda tiap frame
calls = []
ui.call = async (method, payload) => { calls.push({ method, payload }); return true }
startRgbCycle({ ui, inlineMessageId: 'IIII', ownerId: 9, html: '<p>Help</p>', buildMarkup: (s, f) => recolorMarkup(orig, s, f, ['9001', '9002']), delayMs: 10, minDelayMs: 0, maxCycles: 3 })
await sleep(900)
const colors = calls.map((c) => c.payload.rich_message.html.match(/style="(\w+)"/)?.[1])
assert.ok(calls.every((c) => c.payload.inline_message_id === 'IIII'))
assert.deepEqual(colors.slice(0, 3), ['success', 'danger', 'primary'])
console.log('✓ inline: warna berubah tiap frame', colors.slice(0, 3).join(' → '))

// 7) v16: edit animasi TIDAK boleh jatuh ke inline keyboard klasik (tombol kotak terpisah)
stopAllRgb()
calls = []
ui.call = async (method, payload) => {
  calls.push({ method, payload })
  if (payload.rich_message && !payload.reply_markup) { const e = new Error('Bad Request: body rejected'); e.response = { data: { description: e.message } }; throw e }
  return true
}
await ui.editRich({ chatId: 77, messageId: 3, html: '<p>Help</p>', replyMarkup: orig, retries: 0, inPlace: true, noDowngrade: true, bodyOnly: true }).catch(() => {})
assert.ok(calls.length >= 1, 'harus mencoba edit')
assert.ok(calls.every((c) => !c.payload.reply_markup), 'bodyOnly tidak boleh kirim reply_markup (keyboard kotak)')
console.log('✓ bodyOnly: gagal body -> error, TIDAK turun ke keyboard kotak')

// 8) v16: tempo default lambat (halus, seperti video referensi): selisih antar edit >= 1,5 dtk
stopAllRgb()
calls = []
const stamps = []
ui.call = async (method, payload) => { stamps.push(Date.now()); calls.push({ method, payload }); return true }
startRgbCycle({ ui, chatId: 88, messageId: 8, html: '<p>Help</p>', buildMarkup: kb, maxCycles: 3 })  // default delay
await sleep(5200)
stopAllRgb()
assert.ok(stamps.length >= 1 && stamps.length <= 2, `default harus pelan (edit terjadi ${stamps.length}x dalam 5,2 dtk)`)
const diffs = stamps.slice(1).map((t, i) => t - stamps[i])
assert.ok(diffs.every((d) => d >= 3000), 'jarak antar warna default >= 3 dtk')
console.log('✓ tempo default pelan:', stamps.length, 'edit dalam 5,2 dtk (3,5 dtk per warna)')

// 9) v16: efek gelombang — baris atas berganti dulu, bawah menyusul, akhirnya semua warna baru
stopAllRgb()
calls = []
ui.call = async (method, payload) => { calls.push({ method, payload }); return true }
const kb4 = (style = 'primary', frame = 0) => ({ inline_keyboard: ['A', 'B', 'C', 'D'].map((t) => [ui.button(t, { callbackData: `x:${t}`, style, emoji: 'module' })]) })
const rowStyles = (c) => c.payload.rich_message.html.match(/style="(\w+)"/g).map((x) => x.slice(7, -1))
startRgbCycle({ ui, chatId: 31, messageId: 1, html: '<p>H</p>', buildMarkup: kb4, delayMs: 10, minDelayMs: 0, maxCycles: 1, waveSteps: 3, waveStepMs: 250 })
await sleep(1600)
stopAllRgb()
const wave = calls.slice(0, 3).map(rowStyles)
assert.equal(wave.length, 3, 'satu pergantian warna = 3 langkah')
assert.deepEqual(wave[0], ['success', 'success', 'primary', 'primary'], 'langkah 1: baris atas dulu')
assert.deepEqual(wave[1], ['success', 'success', 'success', 'primary'], 'langkah 2: menyusul ke bawah')
assert.deepEqual(wave[2], ['success', 'success', 'success', 'success'], 'langkah 3: semua warna baru')
console.log('✓ gelombang: atas→bawah', wave.map((w) => w.map((x) => x[0]).join('')).join(' → '))

// 10) Grup: TIDAK memakai gelombang (limit edit grup)
calls = []
startRgbCycle({ ui, chatId: -100999, messageId: 1, html: '<p>H</p>', buildMarkup: kb4, delayMs: 10, groupDelayMs: 10, minDelayMs: 0, maxCycles: 1, waveSteps: 3, waveStepMs: 250 })
await sleep(900)
stopAllRgb()
assert.ok(calls.length >= 1 && rowStyles(calls[0]).every((x) => x === rowStyles(calls[0])[0]), 'grup: 1 edit, semua baris serempak')
console.log('✓ grup: tanpa gelombang (1 edit per warna)')

// 11) Kena rate limit saat gelombang → gelombang dimatikan, animasi lanjut
calls = []
let hit = 0
ui.call = async (method, payload) => {
  calls.push({ method, payload })
  hit += 1
  if (hit === 2) { const e = new Error('Too Many Requests: retry after 1'); e.response = { data: { description: e.message, parameters: { retry_after: 1 } } }; throw e }
  return true
}
startRgbCycle({ ui, chatId: 32, messageId: 1, html: '<p>H</p>', buildMarkup: kb4, delayMs: 10, minDelayMs: 0, maxCycles: 3, waveSteps: 3, waveStepMs: 250 })
await sleep(5200)
stopAllRgb()
const after = calls.slice(2).map(rowStyles)
assert.ok(after.length >= 1, 'harus lanjut setelah backoff')
assert.ok(after.every((r) => r.every((x) => x === r[0])), 'setelah kena limit: serempak (gelombang mati)')
console.log('✓ rate limit saat gelombang → fallback serempak, animasi lanjut')

console.log('SEMUA TES RGB LULUS')
process.exit(0)
