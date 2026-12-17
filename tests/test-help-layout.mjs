// Tes formasi tombol help MELINGKAR (1-2-2-2-2-1, 10 item / halaman).
// Fungsi asli diekstrak dari control-bot.js (tanpa dependensi jaringan).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../PyroUbot/core/control-bot.js', import.meta.url), 'utf8')
const a = src.indexOf('const RING_PROFILES')
const b = src.indexOf('function normalizeCategoryName')
assert.ok(a >= 0 && b > a, 'blok RING tidak ditemukan')
const { ringRows } = new Function('process', `${src.slice(a, b).replace(/const /g, 'var ')}\nreturn { ringRows }`)(process)

const names = ['Account (1)', 'Activity Fake (1)', 'AI (4)', 'AI Audio (1)', 'AI Image (3)',
  'Angka & Waktu (22)', 'Animasi (5)', 'Anime (70)', 'Anime Reaction (44)', 'Anime Reaksi (26)']
const sizes = (n) => ringRows(names.slice(0, n), (x) => x, (x, i, l) => l).map((r) => r.length)
assert.deepEqual(sizes(10), [1, 2, 2, 2, 2, 1])
assert.deepEqual(sizes(9), [1, 2, 3, 2, 1])
assert.deepEqual(sizes(8), [1, 2, 2, 2, 1])
assert.deepEqual(sizes(4), [1, 2, 1])
for (let n = 1; n <= 10; n++) assert.equal(sizes(n).reduce((x, y) => x + y, 0), n, `item hilang di n=${n}`)
// baris ujung = label terpendek
const rows = ringRows(names, (x) => x, (x, i, l) => l)
assert.equal(rows[0][0].trim(), 'Account (1)')
assert.ok(rows.flat().every((l, i) => names.includes(l.trim())), 'label tidak boleh berubah')
console.log('TES LAYOUT HELP MELINGKAR LULUS')
