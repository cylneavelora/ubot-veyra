import assert from 'node:assert/strict'
process.env.OPENAI_API_KEY = 'sk-x'; process.env.BOT_TOKEN = '1:a'; process.env.BUILDAUTO_COOLDOWN_MS = '0'
const K = await import('../PyroUbot/core/helpers/rich-build-kit.js')
const BA = await import('../PyroUbot/modules/buildauto.js')
const plain = (h) => h.replace(/<tg-emoji[^>]*>(.*?)<\/tg-emoji>/g, '$1')

// 1. baris harga
assert.deepEqual(K.parsePriceLine('Kasus userbot premium Rp 7.000'), { label: 'Kasus userbot premium', price: 'Rp 7.000', checked: null })
assert.equal(K.parsePriceLine('✅ Role sales Rp12.000/bulan').price, 'Rp12.000/bulan')
assert.equal(K.parsePriceLine('Premium 30 hari 12.000').label, 'Premium 30 hari')
assert.equal(K.parsePriceLine('Akun game 10rb').price, '10rb')
assert.equal(K.parsePriceLine('Rp 7.000 - Userbot premium').label, 'Userbot premium')
assert.equal(K.parsePriceLine('Tahun 2024'), null)
assert.equal(K.parsePriceLine('Kunjungi https://x.com/a Rp 5.000'), null)

// 2. tabel harga (≥2 baris) di mode rapikan + 1 baris tidak jadi tabel
const TXT = `Jual Userbot Premium
Kasus userbot premium Rp 7.000
Role sales Rp 12.000

Benefit:
✅ Anti delay dan super cepat
✅ Fitur lengkap lebih dari 300 command
✅ Support 24 jam
✅ Update rutin setiap minggu
✅ Garansi aktif sampai masa sewa habis
❌ Gratis selamanya

Fungsi: bisa broadcast otomatis ke semua grup, membuat rich message, AFK otomatis, QRIS dinamis, auto reply, dan masih banyak lagi fitur lain yang bisa dipakai setiap hari untuk berjualan di Telegram dengan lebih mudah dan rapi tanpa perlu ribet sama sekali.

Catatan: Pembayaran via QRIS, aktif otomatis setelah bayar.

Hubungi @celineveyra atau https://t.me/celineveyra
WA 0812-3456-7890 / +62 812 9999 0000
Tutorial: https://youtu.be/abc123
Website: https://celine.web.id
Email: halo@toko.com`
const fin = K.finishAiBlocks(K.localFormatBlocks(TXT), { model: 'Mode Lokal', hint: TXT, aiButtons: false })
const { html, buttonRows } = K.blocksToRichHtml(fin)
const h = plain(html)
assert.ok(/^<h3>🛒 Jual Userbot Premium \S+<\/h3>/.test(h), 'judul + kombinasi emoji')
assert.ok(h.includes('<table bordered striped><tr><th>🏷 Produk</th><th>💰 Harga</th></tr><tr><td>🤖 Kasus userbot premium</td><td><b>Rp 7.000</b></td></tr><tr><td>👤 Role sales</td><td><b>Rp 12.000</b></td></tr></table>'))
assert.ok(h.includes('<h3>🎁 Benefit</h3>'))
// 3. checklist campur + lipat
assert.ok(h.includes('<input type="checkbox" checked>Support 24 jam'))
assert.ok(!h.includes('Tampilkan semua (') && h.includes('<input type="checkbox">Gratis selamanya'), 'poin tampil penuh, tidak dilipat di tengah')
assert.ok(h.includes('📖 Baca selengkapnya'), 'paragraf panjang dilipat')
assert.equal((h.match(/<details>/g) || []).length, 1, 'hanya SATU bagian lipat')
assert.ok(h.lastIndexOf('<details>') > h.lastIndexOf('<h3>'), 'Baca selengkapnya ada di AKHIR teks, setelah semua heading')
// 4. kutipan
assert.ok(h.includes('<blockquote>Catatan: Pembayaran via QRIS'))
// 5. tombol: kontak, WA, YouTube, website; email bukan @username; maks 6
const btn = K.toReplyMarkup(buttonRows).inline_keyboard.flat()
const urls = btn.map((b) => b.url || `copy:${b.copy_text.text}`)
assert.deepEqual(urls.slice(0, 5), ['https://t.me/celineveyra', 'https://wa.me/6281234567890', 'https://wa.me/6281299990000', 'https://youtu.be/abc123', 'https://celine.web.id'])
assert.ok(!urls.some((u) => /toko/.test(u)), 'email tidak jadi tombol')
assert.ok(btn.length <= 6 && btn.every((b) => b.icon_custom_emoji_id))
assert.equal(btn[0].text, 'Hubungi'); assert.equal(btn[3].text, 'Tutorial')
// isi asli tidak hilang (kata + URL)
assert.ok(K.coverageRatio(TXT, fin) > 0.95)

// 6. kartu pendek tidak dilipat; ≥2 emoji judul dibiarkan
const short = K.finishAiBlocks([{ type: 'heading', text: '🔥 Promo 🔥' }, { type: 'list', style: 'check', items: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((t) => ({ text: t, checked: true })) }], { hint: '' })
assert.ok(!K.blocksToRichHtml(short).html.includes('<details>'))
assert.equal(K.titleCombo('🔥 Promo 🔥'), '🔥 Promo 🔥')
assert.ok(/^(\S+) Promo (\S+)$/u.test(K.titleCombo('Promo', 'gratis')))

// 7. AI: checklist campur, details bersarang, quote lipat, tabel harga dari list
const ai = K.normalizeAiBlocks({ blocks: [
  { type: 'heading', text: 'Paket' },
  { type: 'list', style: 'bullet', items: [{ text: '✅ Aktif' }, { text: '❌ Belum', checked: false }, { text: 'Segera', checked: false }] },
  { type: 'list', items: [{ text: 'Userbot Rp 7.000' }, { text: 'Role sales Rp 12.000' }, { text: 'Bonus ada' }] },
  { type: 'details', title: 'Tampilkan semua', blocks: [{ type: 'list', items: [{ text: 'x' }] }, { type: 'paragraph', text: 'isi' }, { type: 'details', title: 'nested' }] },
  { type: 'quote', text: 'catatan', expandable: true }
] })
assert.deepEqual(ai[1].items.map((i) => i.checked), [true, false, false])
assert.equal(ai[3].blocks.length, 2); assert.ok(ai[4].expandable)
const aiHtml = plain(K.blocksToRichHtml(K.finishAiBlocks(ai, { hint: '' })).html)
assert.ok(aiHtml.includes('<table bordered striped>') && aiHtml.includes('<li><input type="checkbox" checked>Bonus ada</li>'))
assert.ok(aiHtml.includes('<blockquote expandable>catatan</blockquote>'))
// bentuk sederhana (cadangan) tanpa list di dalam details
const flat = K.blocksToRichHtml(ai, { flatDetails: true }).html
assert.ok(flat.includes('<details><summary>Tampilkan semua</summary><p>☑ x</p>'))

// 8. markup manual: QE, EX berisi checklist, tombol nomor HP
const pm = K.parseMarkup('H(Tes)\nQ(biasa)\nQE(lipat)\nEX(Tampilkan semua)\n- satu\n[ ] dua\nteks\nBS(WhatsApp|08123456789)BP(Web|toko.com)')
assert.ok(!pm.error, pm.error)
const pmh = K.blocksToRichHtml(pm.blocks)
assert.ok(pmh.html.includes('<blockquote>biasa</blockquote><blockquote expandable>lipat</blockquote>'))
assert.ok(pmh.html.includes('<details><summary>Tampilkan semua</summary><ul><li><input type="checkbox" checked>satu</li><li><input type="checkbox">dua</li></ul><p>teks</p></details>'))
assert.equal(pmh.buttonRows[0][0].url, 'https://wa.me/628123456789'); assert.equal(pmh.buttonRows[0][1].url, 'https://toko.com')
assert.equal(K.normalizeUrl('+62 812-3456-7890'), 'https://wa.me/6281234567890'); assert.equal(K.normalizeUrl('tel:08123456789'), 'https://wa.me/628123456789')
assert.equal(K.normalizeUrl('12345'), null)

// 9. teks biasa (.buildrich tanpa markup): nomor / youtube / @user jadi tombol berlabel, harga → tabel
const pl = K.plainToBlocks('Harga Promo\nUserbot Rp 7.000\nRole sales Rp 12.000\n@celineveyra\n08123456789\nyoutu.be/abc')
const plh = K.blocksToRichHtml(pl.blocks)
assert.ok(plh.html.includes('<table bordered striped>'))
assert.deepEqual(plh.buttonRows[0].map((b) => b.url), ['https://t.me/celineveyra', 'https://wa.me/628123456789', 'https://youtu.be/abc'])

// 10. modul end-to-end: AI melenceng → lokal; kartu terkirim dengan tombol; retry bentuk sederhana saat reply gagal
const J = (o) => ({ ok: true, status: 200, json: async () => o })
globalThis.fetch = async () => { throw new Error('off') }
const sent = []
let failFirst = true
const ctx = (text, rich) => ({ prefix: '.', rawArgs: text, self: { id: 1, username: 'owner' }, manager: {}, client: { getReplyTo: async () => null }, msg: { text: '.buildauto', replyText: async () => {}, edit: async () => {} }, rich })
await BA.run(ctx(TXT, { reply: async (html, o) => { sent.push({ html, o }); if (failFirst && html.includes('<details>')) { failFirst = false; return false } return true } }))
assert.equal(sent.length, 2, 'retry bentuk sederhana')
assert.ok(!/<details>(?:(?!<\/details>).)*<ul>/s.test(sent[1].html) && /<details>/.test(sent[1].html))
assert.ok(sent[1].o.replyMarkup.inline_keyboard.length >= 2)
console.log('UI TESTS OK')
