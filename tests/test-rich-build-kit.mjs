import assert from 'node:assert/strict'
import * as K from '../PyroUbot/core/helpers/rich-build-kit.js'

// 1. inline + emoji + escape
const i = K.inline('Harga <b>**murah**</b> & `kode` 🚀 [ch](https://t.me/x) {e:5461151367559141950}')
console.log(i)
assert.ok(!i.includes('<b></b>') && i.includes('&lt;b&gt;'))
assert.ok(i.includes('<tg-emoji emoji-id="5217880283860194582">🚀</tg-emoji>'))
assert.ok(i.includes('<a href="https://t.me/x">ch</a>'))
// idempotent emojify (tidak nested)
const e2 = K.emojify(K.emojify('✨ halo'))
assert.equal((e2.match(/<tg-emoji/g) || []).length, 1)

// 2. markup lengkap
const src = `H(✨ Judul)
P(Desk **tebal**)
T(Paket|Harga)
R(Premium|Rp4.000)
(Admin)(Rp10.000)
CC(Server stabil)
CC(Fitur lengkap)
C(Segera)
L(a|b|c)
EX(Lihat detail)
isi 1
isi 2
Q(kutipan)
CP(baris1)
CP(baris2)
M
D
F(foot)
BS(Hubungi|@username)BP(Channel|t.me/channel)
BD(Hapus|https://x.com/a,b)
BC(Salin|halo dunia)`
assert.ok(K.hasMarkup(src))
const r = K.parseMarkup(src)
assert.ok(!r.error, r.error)
const out = K.blocksToRichHtml(r.blocks, { mediaHtml: '<figure><img src="tg://photo?id=zz"/></figure>' })
console.log(out.html)
console.log(JSON.stringify(out.buttonRows))
assert.equal((out.html.match(/<ul>/g) || []).length, 2, 'checklist digabung 1 ul + 1 bullet')
assert.ok(out.html.includes('<input type="checkbox" checked>Server stabil'))
assert.ok(out.html.includes('<input type="checkbox">Segera'))
assert.ok(out.html.includes('<pre>baris1\nbaris2</pre>'))
assert.ok(out.html.includes('<details><summary>'))
assert.ok(out.html.indexOf('<figure>') > out.html.indexOf('<blockquote>'), 'M menaruh media di posisinya')
assert.equal(out.buttonRows.length, 3)
assert.equal(out.buttonRows[0].length, 2)
assert.equal(out.buttonRows[1][0].url, 'https://x.com/a,b')
assert.equal(out.buttonRows[2][0].copy, 'halo dunia')
const mk = K.toReplyMarkup(out.buttonRows)
assert.ok(mk.inline_keyboard[2][0].copy_text.text === 'halo dunia' && !mk.inline_keyboard[2][0].url)

// 3. media default di atas
const o2 = K.blocksToRichHtml(K.parseMarkup('H(a)').blocks, { mediaHtml: '<video src="tg://video?id=v"></video>' })
assert.ok(o2.html.startsWith('<video'))

// 4. error & edge
assert.ok(K.parseMarkup('H()').error)
assert.ok(K.parseMarkup('BS(x|ngawur)').error)
assert.ok(K.parseMarkup('BS(x|https://a.b) teks').error)
assert.ok(K.parseMarkup('BC(x|)').error)
assert.ok(K.parseMarkup('').error)

// 5. plain
const p = K.plainToBlocks('Promo Akun\n- game A\n- game B\n[x] ready\n[ ] indent\nhubungi @celineveyra')
console.log(JSON.stringify(p.blocks.map(b => b.type + ':' + (b.style||''))))
assert.equal(p.blocks[0].type, 'heading')
assert.equal(K.plainToBlocks('Halo dunia').blocks[0].type, 'heading')

// 6. tabel colspan
const t = K.blocksToRichHtml([{type:'table', rows:[['Info'],['a','b']]}])
assert.ok(t.html.includes('<th colspan="2">Info</th>'), t.html)

// 7. AI normalisasi — bentuk Meymel & bentuk Rombakan
const ai = K.normalizeAiBlocks('```json\n{"blocks":[{"type":"heading","text":"✨ A"},{"type":"table","cells":[[{"text":"x"},{"text":"y"}],[{"text":"1"},{"text":"2"}]]},{"type":"list","items":[{"blocks":[{"text":"i1"}],"has_checkbox":true,"is_checked":true}]},{"type":"details","summary":[{"text":"S"}],"blocks":[{"text":"b"}]},{"type":"buttons","buttons":[{"text":"👉 Chat","url":"@celineveyra"},{"text":"bad","url":"javascript:alert(1)"}]}]}\n```')
const fin = K.finishAiBlocks(ai, { model: 'gpt-4o-mini', hint: 'hubungi @celineveyra' })
const rend = K.blocksToRichHtml(fin)
console.log(rend.html)
assert.ok(rend.html.includes('<small>') && rend.html.includes('gpt-4o-mini'))
assert.equal(rend.buttonRows.flat().length, 1, 'dedupe + url jahat dibuang')
assert.ok(K.aiSystemPrompt().includes('✨'))
console.log('PALETTE:', K.aiEmojiPalette())
console.log('ALL KIT TESTS OK')
