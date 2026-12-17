import assert from 'node:assert/strict'
process.env.BOT_TOKEN = '1:a'
process.env.AM_PREMIUM_API_BASE = 'https://am.neonode.my.id/api' // host lama harus diabaikan
const calls = []
let mode = 'ok'
globalThis.fetch = async (url, opt) => {
  const body = JSON.parse(opt.body)
  calls.push({ url, body })
  const J = (status, o) => ({ ok: status < 400, status, json: async () => o })
  if (mode === '530') return J(530, {})
  if (url.endsWith('/api/amprem/link')) return J(200, { success: true })
  if (url.endsWith('/api/amprem/claim')) return J(200, { status: 'premium', success: true })
  return J(404, {})
}
const M = await import('../PyroUbot/modules/amprem.js')
const sent = []
const mkCtx = (text, extra = {}) => ({
  self: { id: 77 }, prefix: '.', command: 'amprem', rawArgs: text,
  msg: { id: 5, text, chat: { id: -100 }, replyText: async (t) => { sent.push(t); return { id: 99, delete: async () => {} } } },
  rich: { reply: async (html) => { sent.push(html); return { ok: true, messageId: 321 } } },
  ...extra
})

// 1) kirim link
await M.execute(mkCtx('kamu@gmail.com'))
assert.equal(calls[0].url, 'https://am.zervida.my.id/api/amprem/link', 'host lama (neonode) diabaikan')
assert.deepEqual(calls[0].body, { email: 'kamu@gmail.com' })
assert.ok(sent.some((s) => s.includes('MAGIC LINK TERKIRIM')))

// 2) tempel link → klaim otomatis tanpa ampverify
const link = 'https://alight-creative.firebaseapp.com/__/auth/links?apiKey=AIza&oobCode=abc123&mode=signIn'
await M.ownTextHook(mkCtx(link, { command: undefined }))
const claim = calls.find((c) => c.url.endsWith('/claim'))
assert.ok(claim, 'claim dipanggil otomatis')
assert.deepEqual(claim.body, { email: 'kamu@gmail.com', link })
assert.ok(sent.some((s) => s.includes('ALIGHT MOTION PREMIUM AKTIF')))

// 3) tanpa sesi → diam
const before = calls.length
await M.ownTextHook(mkCtx(link, { command: undefined }))
assert.equal(calls.length, before, 'tanpa sesi tidak memanggil API')

// 4) HTTP 530 → pesan ramah, tidak crash
mode = '530'; sent.length = 0
await M.execute(mkCtx('lain@gmail.com'))
assert.ok(sent.some((s) => s.includes('tidak bisa dihubungi') && s.includes('530')), 'pesan 530 ramah')

// 5) register: hook own-text terdaftar
const reg = { cmds: [], hooks: [], get: () => null, register(n) { this.cmds.push(n) }, registerOwnText(h) { this.hooks.push(h) } }
M.default({ registry: reg })
assert.ok(reg.hooks.length === 1 && !reg.cmds.includes('ampverify') && !reg.cmds.includes('amprem-verif'))
console.log('AMPREM TESTS OK')
