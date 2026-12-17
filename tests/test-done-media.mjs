import assert from 'node:assert/strict'
process.env.BOT_TOKEN = '1:a'
globalThis.fetch = async (url) => {
  const J = (o) => ({ ok: true, status: 200, json: async () => o })
  if (url.endsWith('/sendPhoto')) return J({ ok: true, result: { message_id: 9, photo: [{ file_id: 'small' }, { file_id: 'BIG_FILE_ID' }] } })
  return J({ ok: true, result: true })
}
const D = await import('../PyroUbot/modules/done.js')
const calls = []
const rich = {
  emoji: () => '✨',
  reply: async (html, opts) => { calls.push({ html, opts }); return { ok: true } }
}
const base = { rawArgs: 'Akses Ubot permanent,3000,QRIS All Payment', prefix: '.', rich, manager: { controlUI: { token: '1:a' } }, self: { id: 77 } }

// 1) reply foto + caption
let replied = { text: 'bukti transfer', media: { type: 'photo', mimeType: 'image/jpeg', fileSize: 1000 } }
await D.run({ ...base, client: { getReplyTo: async () => replied, downloadAsBuffer: async () => Buffer.from('x') }, msg: {} })
let c = calls.pop()
assert.ok(c.html.includes('<figure><img src="tg://photo?id='), 'foto dipasang via tg://photo')
assert.ok(!/<img src="https?:/.test(c.html), 'tidak ada URL eksternal')
assert.equal(c.opts.media[0].media.media, 'BIG_FILE_ID', 'payload media berisi file_id')
assert.ok(c.html.includes('1 FOTO + TEKS') && c.html.includes('bukti transfer') && c.html.includes('TRANSAKSI BERHASIL'))

// 2) reply teks saja
replied = { text: 'catatan saja' }
await D.run({ ...base, client: { getReplyTo: async () => replied }, msg: {} })
c = calls.pop()
assert.ok(c.html.includes('PESAN TEKS') && !c.opts.media)

// 3) tanpa reply
await D.run({ ...base, client: { getReplyTo: async () => null }, msg: {} })
c = calls.pop()
assert.ok(c.html.includes('TANPA LAMPIRAN'))

// 4) upload gagal → kartu tetap terkirim (tanpa foto), bukan error
globalThis.fetch = async () => ({ ok: false, status: 400, json: async () => ({ ok: false, description: 'chat not found' }) })
replied = { text: '', media: { type: 'photo', mimeType: 'image/jpeg' } }
await D.run({ ...base, client: { getReplyTo: async () => replied, downloadAsBuffer: async () => Buffer.from('x') }, msg: {} })
c = calls.pop()
assert.ok(c.html.includes('TRANSAKSI BERHASIL') && c.html.includes('MEDIA GAGAL DIUNGGAH'), 'tetap rich walau foto gagal')
console.log('DONE MEDIA TESTS OK')
