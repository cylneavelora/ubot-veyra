/**
 * Klien AI tunggal untuk BuildAuto.
 * Memakai API key yang SUDAH ada di .env (tidak perlu config baru):
 *   GROQ_API_KEY → OPENAI_API_KEY → GEMINI_API_KEY → AUTOAI_API_KEY → AI_API_KEY
 * Provider diurutkan; kalau satu gagal (limit/401/saldo habis/model hilang/timeout) otomatis lanjut.
 * Terakhir: REST GPT TANPA API KEY (pola UBOT-ROMBAKAN) → jadi BuildAuto tetap jalan walau semua key bermasalah.
 *   Opsional .env:  GPT_REST_URL=...   AI_REST_DISABLE=true (matikan jalur tanpa key)
 */
import fs from 'node:fs'
import path from 'node:path'

const TIMEOUT_MS = 45_000

const clean = (v) => String(v || '').trim().replace(/^["'`]+|["'`]+$/g, '').replace(/\s+/g, '')

function providers() {
  const env = process.env
  const list = []
  const groq = clean(env.GROQ_API_KEY)
  const openai = clean(env.OPENAI_API_KEY)
  const gemini = clean(env.GEMINI_API_KEY)
  const generic = clean(env.AUTOAI_API_KEY || env.AI_API_KEY || env.API_KEY)

  if (groq) {
    list.push({
      id: 'groq', key: groq, json: true,
      url: 'https://api.groq.com/openai/v1/chat/completions',
      model: String(env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim()
    })
  }
  if (openai) {
    list.push({
      id: 'openai', key: openai, json: true,
      url: `${String(env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '')}/chat/completions`,
      model: String(env.OPENAI_MODEL || 'gpt-4o-mini').trim()
    })
  }
  if (gemini) {
    list.push({
      id: 'gemini', key: gemini,
      model: String(env.GEMINI_MODEL || 'gemini-2.0-flash').trim()
    })
  }
  // Key generik: tebak provider dari prefix, jangan duplikat key yang sudah dipakai.
  if (generic && ![groq, openai, gemini].includes(generic)) {
    if (generic.startsWith('gsk_')) {
      list.push({ id: 'groq', key: generic, json: true, url: 'https://api.groq.com/openai/v1/chat/completions', model: String(env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim() })
    } else {
      list.push({ id: 'openai', key: generic, json: true, url: 'https://api.openai.com/v1/chat/completions', model: String(env.model_autoai || env.OPENAI_MODEL || 'gpt-4o-mini').trim() })
    }
  }
  return list
}

// Selalu true: jalur REST tanpa key (kecuali dimatikan) + fallback lokal di modul.
export const hasAiKey = () => true

const PROVIDER_NAME = { groq: 'Groq', openai: 'OpenAI', gemini: 'Gemini', rest: 'REST' }
/** Label rapi untuk footer: "gpt-oss-120b • Groq" (provider selalu jelas, tidak tampak seperti GPT/OpenAI biasa). */
export function modelLabel(provider, model) {
  const short = String(model || '').replace(/^[a-z0-9-]+\//i, '')
  return `${short || model} • ${PROVIDER_NAME[provider] || provider}`
}

// Provider yang mati permanen-sementara (saldo habis / key salah) dilewati 30 menit agar tidak spam error.
const dead = new Map()
const DEAD_MS = 30 * 60 * 1000
const isDead = (id) => (dead.get(id) || 0) > Date.now()
const markDead = (id) => dead.set(id, Date.now() + DEAD_MS)

// Model yang TERBUKTI jalan per provider (mis. model Groq di .env sudah dihapus Groq).
// Disimpan ke disk supaya setelah restart tidak mencoba model lama (yang menghasilkan 404) lagi.
const CACHE_FILE = path.resolve(process.cwd(), 'data', 'ai-model-cache.json')
const modelCache = new Map()
try {
  const saved = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'))
  for (const [id, row] of Object.entries(saved || {})) {
    // cache hanya berlaku bila model di .env tidak diubah user sejak itu
    if (row?.model && row?.from) modelCache.set(id, row)
  }
} catch {}
function saveCache() {
  try {
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true })
    fs.writeFileSync(CACHE_FILE, JSON.stringify(Object.fromEntries(modelCache), null, 2))
  } catch {}
}
const cachedModel = (p) => {
  const row = modelCache.get(p.id)
  return row && row.from === p.model ? row.model : null
}

const PREFER = {
  groq: [/llama-3\.3-70b/, /gpt-oss-120b/, /llama-3\.1-70b/, /gpt-oss-20b/, /qwen.*(32|3)/, /llama-4/, /llama-3\.1-8b-instant/, /llama/, /qwen/],
  openai: [/^gpt-4o-mini/, /^gpt-4\.1-mini/, /^gpt-4o$/, /^gpt-5-mini/, /^gpt-/]
}
const NOT_CHAT = /whisper|tts|guard|embed|moderation|audio|image|vision-preview|transcribe|realtime|dall|sora|safeguard|orpheus/i

/** Daftar model chat yang benar-benar tersedia untuk key ini, urut dari yang paling cocok. */
export async function listModels(p) {
  const base = p.url.replace(/\/chat\/completions$/, '')
  const res = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${p.key}` }, signal: AbortSignal.timeout(15000) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(String(data?.error?.message || `HTTP_${res.status}`)), { status: res.status })
  const ids = (data?.data || []).filter((m) => m?.active !== false).map((m) => String(m.id)).filter((id) => !NOT_CHAT.test(id))
  const ordered = []
  for (const rx of PREFER[p.id] || []) for (const id of ids) if (rx.test(id) && !ordered.includes(id)) ordered.push(id)
  for (const id of ids) if (!ordered.includes(id)) ordered.push(id)
  return ordered
}

export function missingKeyHelp() {
  return 'Belum ada API key AI di .env. Isi salah satu: GROQ_API_KEY, OPENAI_API_KEY atau GEMINI_API_KEY, lalu restart.'
}

const isReasoningModel = (m) => /gpt-oss|o\d|qwen3|deepseek-r1/i.test(m)

async function requestOnce(p, model, { system, prompt, temperature, maxTokens }, { extras = true } = {}) {
  const body = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: prompt }
    ],
    temperature,
    // model "berpikir" (gpt-oss) memakai sebagian token untuk reasoning → beri ruang lebih agar jawaban tidak kosong
    max_tokens: isReasoningModel(model) ? maxTokens + 1500 : maxTokens
  }
  if (extras) {
    if (p.json) body.response_format = { type: 'json_object' }
    if (p.id === 'groq' && /gpt-oss/i.test(model)) body.reasoning_effort = 'low'
  }
  const res = await fetch(p.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${p.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = String(data?.error?.message || `HTTP_${res.status}`)
    const err = new Error(msg)
    err.status = res.status
    err.code = String(data?.error?.code || data?.error?.type || '')
    throw err
  }
  const text = String(data?.choices?.[0]?.message?.content || '').trim()
  if (!text) throw new Error('AI_EMPTY')
  return { text, model: String(data?.model || model) }
}

const isModelProblem = (e) => [400, 403, 404].includes(e?.status)
  && /model|not.?found|decommission|deprecat|no longer|permission|access/i.test(`${e?.message} ${e?.code}`)
const isParamProblem = (e) => e?.status === 400 && /response_format|reasoning|json_object|unsupported|parameter/i.test(String(e?.message))

async function callOpenAiCompat(p, req) {
  const tried = new Set()
  let model = cachedModel(p) || p.model
  let candidates = null
  let lastError = null
  for (let step = 0; step < 6 && model; step++) {
    tried.add(model)
    try {
      let out
      try {
        out = await requestOnce(p, model, req)
      } catch (e) {
        // parameter tambahan (json mode / reasoning) tidak didukung model ini → ulang tanpa parameter tambahan
        if (!isParamProblem(e) || /model_not_found|model_decommissioned/i.test(String(e.code))) throw e
        out = await requestOnce(p, model, req, { extras: false })
      }
      if (model !== p.model) {
        modelCache.set(p.id, { model, from: p.model })
        saveCache()
      }
      return out
    } catch (e) {
      lastError = e
      if (!isModelProblem(e)) throw e
      console.warn(`[BUILDAUTO AI] ${p.id}: model "${model}" ditolak (HTTP ${e.status}: ${String(e.message).slice(0, 120)})`)
      if (!candidates) candidates = await listModels(p).catch((le) => {
        console.warn(`[BUILDAUTO AI] ${p.id}: gagal ambil daftar model (HTTP ${le?.status || '-'}: ${le?.message || le})`)
        return []
      })
      model = candidates.find((m) => !tried.has(m))
      if (model) console.warn(`[BUILDAUTO AI] ${p.id}: mencoba model "${model}"`)
    }
  }
  throw lastError || new Error('AI_MODEL_TIDAK_ADA')
}

async function callGemini(p, { system, prompt, temperature, maxTokens }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${p.model}:generateContent?key=${p.key}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature, maxOutputTokens: maxTokens, responseMimeType: 'application/json' }
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(String(data?.error?.message || `HTTP_${res.status}`))
    err.status = res.status
    throw err
  }
  const text = String(data?.candidates?.[0]?.content?.parts?.map((x) => x.text || '').join('') || '').trim()
  if (!text) throw new Error('AI_EMPTY')
  return { text, model: p.model }
}

// ── REST GPT tanpa API key (sama dengan UBOT-ROMBAKAN llm.js) ──
const restUrl = () => String(process.env.GPT_REST_URL || 'https://apiii-xrina.my.id/ai/chatgpt').trim().replace(/[?&]+$/, '')
const restEnabled = () => !/^(1|true|yes|on)$/i.test(String(process.env.AI_REST_DISABLE || ''))
let restModel = 'gpt-4o-mini'

function pickAnswer(body) {
  if (body == null) return ''
  if (typeof body === 'string') return body
  if (typeof body !== 'object') return String(body)
  if (body.status === false || body.success === false || body.ok === false) {
    throw new Error(String(body.message || body.error || body.msg || 'REST AI status gagal').slice(0, 160))
  }
  const d = body.data !== undefined ? body.data : body
  if (typeof d === 'string') return d
  if (d && typeof d === 'object') {
    if (typeof d.model === 'string') restModel = d.model
    for (const k of ['response', 'answer', 'result', 'text', 'message', 'content', 'reply', 'output']) {
      if (typeof d[k] === 'string' && d[k].trim()) return d[k]
      if (d[k] && typeof d[k] === 'object') { const inner = pickAnswer(d[k]); if (inner) return inner }
    }
  }
  for (const k of ['result', 'response', 'answer', 'text', 'message']) if (typeof body[k] === 'string' && body[k].trim()) return body[k]
  return ''
}

async function callRest({ system, prompt }) {
  const text = `${system}\n\n=== PERMINTAAN PENGGUNA ===\n${prompt}`.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')
  const headers = { 'User-Agent': 'Mozilla/5.0 ubot', Accept: 'application/json' }
  const order = encodeURIComponent(text).length > 7000 ? ['POST', 'GET'] : ['GET', 'POST']
  let last = null
  for (const method of order) {
    try {
      const base = restUrl()
      const res = method === 'GET'
        ? await fetch(`${base}${base.includes('?') ? '&' : '?'}text=${encodeURIComponent(text)}`, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
        : await fetch(base, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, prompt: text, message: text, q: text }), signal: AbortSignal.timeout(TIMEOUT_MS) })
      const raw = await res.text()
      let body = raw
      try { body = JSON.parse(raw) } catch {}
      if (!res.ok) throw Object.assign(new Error(`REST AI HTTP ${res.status}`), { status: res.status })
      const out = String(pickAnswer(body) || '').trim()
      if (!out) throw new Error('REST AI kosong')
      return { text: out, model: restModel }
    } catch (error) {
      last = error
    }
  }
  throw last || new Error('REST AI gagal')
}

/** @returns {Promise<{text:string, model:string, provider:string, label:string}>} */
export async function aiGenerate({ system, prompt, temperature = 0.5, maxTokens = 1800 }) {
  const list = providers().filter((p) => !isDead(p.id))
  let lastError = null
  for (const p of list) {
    try {
      const out = p.id === 'gemini'
        ? await callGemini(p, { system, prompt, temperature, maxTokens })
        : await callOpenAiCompat(p, { system, prompt, temperature, maxTokens })
      return { ...out, provider: p.id, label: modelLabel(p.id, out.model) }
    } catch (error) {
      lastError = error
      const m = String(error?.message || '')
      // saldo habis / key ditolak → jangan dicoba lagi 30 menit
      if (error?.status === 401 || error?.status === 402 || /credit|quota|billing|insufficient|invalid.*key/i.test(m + ' ' + (error?.code || ''))) markDead(p.id)
      console.warn(`[BUILDAUTO AI] ${p.id} gagal (HTTP ${error?.status || '-'}): ${m.slice(0, 200)}`)
    }
  }
  if (restEnabled() && !isDead('rest')) {
    try {
      const out = await callRest({ system, prompt })
      return { ...out, provider: 'rest', label: modelLabel('rest', out.model) }
    } catch (error) {
      lastError = error
      markDead('rest-short')
      console.warn(`[BUILDAUTO AI] rest (tanpa key) gagal: ${error?.message || error}`)
    }
  }
  throw lastError || new Error('AI_GAGAL')
}

export function explainAiError(error) {
  const msg = String(error?.message || error || '')
  if (/AI_KEY_KOSONG/.test(msg)) return missingKeyHelp()
  if (error?.status === 401) return 'API key AI ditolak (401). Cek key di .env.'
  if (/credit|quota|billing|insufficient/i.test(msg)) return 'Saldo/kuota API AI habis. Isi kredit di dashboard provider atau pakai key lain.'
  if (error?.status === 429) return 'Limit API AI tercapai (429). Coba lagi sebentar.'
  if (/timeout|aborted/i.test(msg)) return 'AI terlalu lama merespons. Coba lagi.'
  return msg.slice(0, 160) || 'AI gagal.'
}

// Cooldown ringan per user supaya key tidak terkuras.
const lastUse = new Map()
export function aiCooldownLeft(userId, cooldownMs = Number(process.env.BUILDAUTO_COOLDOWN_MS || 8000)) {
  const now = Date.now()
  const prev = lastUse.get(String(userId)) || 0
  const left = cooldownMs - (now - prev)
  if (left > 0) return Math.ceil(left / 1000)
  lastUse.set(String(userId), now)
  return 0
}
