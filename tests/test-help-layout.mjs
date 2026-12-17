// Tes susunan tombol beranda help: 6 kategori / halaman, 1 tombol per baris.
// Fungsi asli diekstrak dari control-bot.js (tanpa dependensi jaringan).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../PyroUbot/core/control-bot.js', import.meta.url), 'utf8')
const grab = (name) => {
  const start = src.indexOf(`function ${name}(`)
  assert.ok(start >= 0, `${name} tidak ditemukan`)
  let i = src.indexOf('{', src.indexOf(')', start)), depth = 0
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}' && --depth === 0) break
  }
  return src.slice(start, i + 1)
}
const sizeMatch = src.match(/const HELP_CAT_PAGE_SIZE = (\d+)/)
assert.equal(Number(sizeMatch?.[1]), 6, 'HELP_CAT_PAGE_SIZE harus 6')

const cats = Array.from({ length: 14 }, (_, i) => ({ name: `Kategori ${i + 1}`, count: i + 1, modules: [] }))
const ui = { button: (text, o) => ({ text, callback_data: o.callbackData, style: o.style }) }
const factory = new Function('groupModulesByCategory', 'helpButtonEmoji', 'rgbIcon', 'HELP_CAT_PAGE_SIZE', 'config', 'categoryHelpPage',
  `${grab('inlineHelpKeyboard')}\n${grab('categoryHelpKeyboard')}\nreturn { inlineHelpKeyboard, categoryHelpKeyboard }`)
const categoryHelpPage = (reg, page) => {
  const total = Math.ceil(cats.length / 6), p = Math.max(0, Math.min(page, total - 1))
  return { page: p, totalPages: total, start: p * 6, current: cats.slice(p * 6, p * 6 + 6) }
}
const { inlineHelpKeyboard, categoryHelpKeyboard } = factory(() => cats, () => 'module', (b) => b, 6, {}, categoryHelpPage)

for (const [label, build] of [
  ['inline (ih:)', (p) => inlineHelpKeyboard(ui, {}, 1, p)],
  ['chat bot (ui:)', (p) => categoryHelpKeyboard(ui, {}, p)]
]) {
  for (const page of [0, 1, 2]) {
    const rows = build(page).inline_keyboard
    const catRows = rows.slice(0, rows.length - 2)           // sisanya: baris navigasi + "Kembali"
    const expect = page < 2 ? 6 : 2                           // 14 kategori -> 6 + 6 + 2
    assert.equal(catRows.length, expect, `${label} hal ${page + 1}: harus ${expect} baris kategori`)
    assert.ok(catRows.every((r) => r.length === 1), `${label}: 1 tombol per baris`)
    assert.equal(rows.at(-2).length, 3, 'baris navigasi ‹ n/N ›')
    assert.match(rows.at(-2)[1].text, new RegExp(`^${page + 1}/3$`))
    assert.equal(rows.at(-1)[0].text, 'Kembali Ke Page Awal')
  }
  console.log(`✓ ${label}: 6 kategori/halaman, 1 per baris, 3 halaman untuk 14 kategori`)
}
console.log('TES LAYOUT HELP LULUS')
