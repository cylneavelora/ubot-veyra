/**
 * Cek API key Groq dari panel / terminal:   node scripts/ai-check.js    (atau: npm run ai:check)
 * Menampilkan status HTTP tiap langkah (200 = OK, 401 = key salah, 404 = model tidak ada, 429 = limit)
 * lalu menyarankan nilai GROQ_MODEL yang benar-benar bisa dipakai key kamu.
 */
import fs from 'node:fs'
import path from 'node:path'

const envFile = path.resolve(process.cwd(), '.env')
const env = { ...process.env }
try {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line)
    if (m && !line.trim().startsWith('#') && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
} catch {}

const key = String(env.GROQ_API_KEY || '').trim().replace(/\s+/g, '')
const base = 'https://api.groq.com/openai/v1'
const want = String(env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim()
if (!key) { console.log('❌ GROQ_API_KEY kosong di .env'); process.exit(1) }
console.log(`Key: ${key.slice(0, 6)}…${key.slice(-4)} (panjang ${key.length}${key.startsWith('gsk_') ? ', format gsk_ OK' : ', ⚠ bukan format gsk_'})`)
console.log(`GROQ_MODEL di .env: ${want}\n`)

const j = async (res) => res.json().catch(() => ({}))
const auth = { Authorization: `Bearer ${key}` }

const r1 = await fetch(`${base}/models`, { headers: auth })
const d1 = await j(r1)
console.log(`1) GET /models → HTTP ${r1.status}${r1.ok ? ` (${(d1.data || []).length} model tersedia)` : ` — ${d1?.error?.message || ''}`}`)
if (!r1.ok) { console.log('\n→ Key ditolak / tidak valid. Buat key baru di https://console.groq.com/keys lalu isi GROQ_API_KEY.'); process.exit(1) }
const ids = (d1.data || []).map((m) => m.id).filter((id) => !/whisper|tts|guard|embed|safeguard|orpheus/i.test(id))

const tryModel = async (model) => {
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Balas satu kata: halo' }], max_tokens: 400, ...(/gpt-oss/i.test(model) ? { reasoning_effort: 'low' } : {}) })
  })
  const d = await j(r)
  return { status: r.status, text: d?.choices?.[0]?.message?.content, err: d?.error?.message }
}

const a = await tryModel(want)
console.log(`2) Chat dengan "${want}" → HTTP ${a.status}${a.status === 200 ? ' ✅' : ` — ${a.err || ''}`}`)
let good = a.status === 200 ? want : null
if (!good) {
  for (const id of ids) {
    const b = await tryModel(id)
    console.log(`   coba "${id}" → HTTP ${b.status}`)
    if (b.status === 200) { good = id; break }
  }
}
console.log('')
if (good && good === want) console.log('✅ Semua OK. Bot memakai Groq dengan model di .env.')
else if (good) console.log(`✅ Key valid. Model di .env tidak tersedia → isi:  GROQ_MODEL=${good}`)
else console.log('❌ Tidak ada model yang bisa dipakai (cek kuota / izin model di https://console.groq.com/settings/limits).')
