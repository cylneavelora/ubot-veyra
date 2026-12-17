export const meta = {
  title: 'CREATE VCC',
  description: 'Generate nomor kartu test sintetis (Luhn-valid) untuk testing form pembayaran.',
  usage: '{prefix}createvcc [network] [jumlah] [panjang]',
  category: 'Tools',
  emoji: 'premium',
  aliases: ['createvcc', 'generatevcc']
}

const PREMIUM = Object.freeze({
  topMedal: '6258291392116691626', topStar: '4936468614967460670', cap: '5424942942122964312',
  giftTop: '5280933624990955096', moon: '5267231541150369367', ghost: '5976451562229210124',
  glow: '5350830008665400761', mushroom: '5210694082019482951', thumbs1: '5350797680446567268',
  alphabet: '5211102980085932649', blackCat: '5211187127085198061', rice: '5188256863627535342',
  skullBottom: '5264872878255391549', puzzle: '5425077563577890102', alien: '6097933166008341599',
  grin: '5190715139699010788', starBtn: '5348425153397160578', candy: '5395471503603037530',
  thumbs2: '5463075238029848646', keyboard: '5190500356974472463', laugh: '6100521570998948264',
  mntb: '4956259055468282692', mntb1: '4972059574430335804', mntb2: '6035353718684129368',
  mntb3: '5805523262691611326', mntb4: '5474141032289441762', mntb5: '5467836213572424390',
  mntb6: '5416081784641168838', mntb7: '4956395910306202687', mntb8: '5228740817337727023'
})

const EMOJI_KEYS = Object.freeze({
  title: 'topStar', card: 'cap', number: 'mntb6', raw: 'mntb7', cvv: 'mntb', exp: 'moon', len: 'alphabet',
  luhn: 'thumbs1', note: 'puzzle', footer: 'glow', ok: 'topMedal', fail: 'skullBottom', warn: 'ghost',
  list: 'mntb3', batch: 'giftTop', seed: 'candy'
})

const FALLBACK = Object.freeze({
  title: '💳', card: '🏦', number: '🔢', raw: '🧾', cvv: '🔑', exp: '📅', len: '📏', luhn: '✅',
  note: 'ℹ️', footer: '⚡', ok: '✅', fail: '❌', warn: '⚠️', list: '📋', batch: '📦', seed: '🎲'
})

function pe(rich, name) {
  const premiumId = PREMIUM[EMOJI_KEYS[name] || EMOJI_KEYS.footer]
  try { if (rich && typeof rich.emoji === 'function') return rich.emoji(premiumId) } catch {}
  return FALLBACK[name] || '⚡'
}

const MAX_BATCH = Math.max(1, Number(process.env.VCC_MAX_BATCH || 20))
const CHUNK_SIZE = Math.max(1, Number(process.env.VCC_CHUNK_SIZE || 10))
const DEFAULT_EXPIRY_YEARS_AHEAD = Math.max(1, Number(process.env.VCC_EXPIRY_YEARS_AHEAD || 5))

const NETWORKS = Object.freeze({
  visa: { name: 'Visa', prefixes: ['4'], lengths: [16], cvvLength: 3, groups: [4, 4, 4, 4] },
  mastercard: { name: 'Mastercard', prefixes: [{ from: 51, to: 55 }, { from: 2221, to: 2720 }], lengths: [16], cvvLength: 3, groups: [4, 4, 4, 4] },
  amex: { name: 'American Express', prefixes: ['34', '37'], lengths: [15], cvvLength: 4, groups: [4, 6, 5] },
  discover: { name: 'Discover', prefixes: ['6011', '65', { from: 644, to: 649 }], lengths: [16], cvvLength: 3, groups: [4, 4, 4, 4] },
  jcb: { name: 'JCB', prefixes: [{ from: 3528, to: 3589 }], lengths: [16], cvvLength: 3, groups: [4, 4, 4, 4] },
  diners: { name: 'Diners Club', prefixes: [{ from: 300, to: 305 }, '36', '38', '39'], lengths: [14], cvvLength: 3, groups: [4, 6, 4] },
  maestro: { name: 'Maestro', prefixes: ['50', { from: 56, to: 58 }, '6304', '6759', { from: 6761, to: 6763 }], lengths: [16, 19], cvvLength: 3, groups: [4, 4, 4, 4, 3] },
  unionpay: { name: 'UnionPay', prefixes: ['62', '81'], lengths: [16, 19], cvvLength: 3, groups: [4, 4, 4, 4, 3] },
  troy: { name: 'Troy', prefixes: ['9792'], lengths: [16], cvvLength: 3, groups: [4, 4, 4, 4] }
})

const NETWORK_KEYS = Object.freeze(Object.keys(NETWORKS))
const NETWORK_ALIASES = new Map([
  ['amex', 'amex'], ['americanexpress', 'amex'], ['american express', 'amex'],
  ['diners', 'diners'], ['dinersclub', 'diners'], ['diners club', 'diners'],
  ['mc', 'mastercard'], ['master card', 'mastercard'], ['mastercard', 'mastercard'],
  ['cup', 'unionpay'], ['union pay', 'unionpay'], ['unionpay', 'unionpay'],
  ['visa', 'visa'], ['discover', 'discover'], ['jcb', 'jcb'], ['maestro', 'maestro'], ['troy', 'troy']
])

function clean(value = '') { return String(value ?? '').trim() }
function esc(value = '') {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}
function errText(error) {
  return String(error?.message || error || 'UNKNOWN_ERROR').replace(/https?:\/\/\S+/gi, '[PRIVATE]').replace(/\s+/g, ' ').trim().slice(0, 220)
}

const cryptoObj = typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function' ? globalThis.crypto : null
function makeRng(seed) {
  let s = (Number(seed) >>> 0) || 0x9e3779b9
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }
}
function randomInt(min, max, rng) {
  const span = max - min + 1
  if (span <= 0) return min
  if (rng) return min + Math.floor(rng() * span)
  if (!cryptoObj) return min + Math.floor(Math.random() * span)
  const limit = Math.floor(4294967296 / span) * span
  const buf = new Uint32Array(1)
  let value
  do { cryptoObj.getRandomValues(buf); value = buf[0] } while (value >= limit)
  return min + (value % span)
}
function pick(list, rng) { return list[randomInt(0, list.length - 1, rng)] }
function randomDigits(count, rng) { let out = ''; for (let i = 0; i < count; i += 1) out += String(randomInt(0, 9, rng)); return out }

function luhnSum(digits) {
  let sum = 0, double = false
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = digits.charCodeAt(i) - 48
    if (double) { d *= 2; if (d > 9) d -= 9 }
    sum += d; double = !double
  }
  return sum
}
function luhnCheckDigit(payload) {
  if (typeof payload !== 'string' || !/^\d+$/.test(payload)) throw new TypeError('luhnCheckDigit butuh string angka')
  return String((10 - (luhnSum(payload + '0') % 10)) % 10)
}
function isLuhnValid(pan) {
  if (typeof pan !== 'string') return false
  const digits = pan.replace(/[ -]/g, '')
  return /^\d+$/.test(digits) && luhnSum(digits) % 10 === 0
}

function prefixMatches(pan, prefix) {
  if (typeof prefix === 'string') {
    const len = Math.min(pan.length, prefix.length)
    return pan.slice(0, len) === prefix.slice(0, len)
  }
  const width = String(prefix.to).length
  const slice = pan.slice(0, width)
  if (!slice.length) return false
  const scale = 10 ** (width - slice.length)
  const from = Math.floor(prefix.from / scale), to = Math.floor(prefix.to / scale), value = Number(slice)
  return value >= from && value <= to
}
function prefixWeight(prefix) {
  const width = typeof prefix === 'string' ? prefix.length : String(prefix.to).length
  return width * 2 + (typeof prefix === 'string' ? 1 : 0)
}
function pickPrefix(prefixes, rng) {
  const prefix = pick(prefixes, rng)
  if (typeof prefix === 'string') return prefix
  return String(randomInt(prefix.from, prefix.to, rng)).padStart(String(prefix.to).length, '0')
}
function formatPan(pan, groups) {
  const parts = []; let index = 0
  for (const size of groups) { if (index >= pan.length) break; parts.push(pan.slice(index, index + size)); index += size }
  if (index < pan.length) parts.push(pan.slice(index))
  return parts.join(' ')
}

function detectBrand(pan) {
  if (typeof pan !== 'string') return null
  const digits = pan.replace(/[ -]/g, '')
  if (!/^\d+$/.test(digits)) return null
  let best = null, bestWeight = -1
  for (const [key, network] of Object.entries(NETWORKS)) {
    for (const prefix of network.prefixes) {
      if (!prefixMatches(digits, prefix)) continue
      const weight = prefixWeight(prefix)
      if (weight > bestWeight) { best = key; bestWeight = weight }
    }
  }
  return best
}

function validatePan(input) {
  const result = { valid: false, network: null, pan: '', length: 0, luhn: false, errors: [] }
  if (typeof input !== 'string') { result.errors.push('not_a_string'); return result }
  const digits = input.replace(/[ -]/g, '')
  result.pan = digits; result.length = digits.length
  if (digits.length === 0) { result.errors.push('empty'); return result }
  if (!/^\d+$/.test(digits)) { result.errors.push('non_digit'); return result }
  result.luhn = isLuhnValid(digits); result.network = detectBrand(digits)
  if (result.network) { if (!NETWORKS[result.network].lengths.includes(digits.length)) result.errors.push('bad_length') }
  else result.errors.push('unknown_network')
  if (!result.luhn) result.errors.push('luhn_failed')
  result.valid = result.errors.length === 0
  return result
}

function generateCard(networkKey, options = {}) {
  const rng = options.rng || null
  const key = !networkKey || networkKey === 'random' ? pick(NETWORK_KEYS, rng) : networkKey
  const network = NETWORKS[key]
  if (!network) throw new RangeError(`Network tidak dikenal: "${networkKey}". Pilihan: ${NETWORK_KEYS.join(', ')}`)
  const length = options.length ?? pick(network.lengths, rng)
  if (!network.lengths.includes(length)) throw new RangeError(`${network.name} tidak menerbitkan ${length} digit. Tersedia: ${network.lengths.join(', ')}`)
  const prefix = pickPrefix(network.prefixes, rng)
  const body = prefix + randomDigits(length - prefix.length - 1, rng)
  const pan = body + luhnCheckDigit(body)
  const yearsAhead = options.expiryYearsAhead ?? DEFAULT_EXPIRY_YEARS_AHEAD
  const expiryMonth = String(randomInt(1, 12, rng)).padStart(2, '0')
  const expiryYear = String(new Date().getFullYear() + randomInt(1, yearsAhead, rng))
  return {
    network: key, networkName: network.name, pan, formatted: formatPan(pan, network.groups),
    cvv: randomDigits(network.cvvLength, rng), expiryMonth, expiryYear,
    expiryShort: `${expiryMonth}/${expiryYear.slice(-2)}`, length: pan.length
  }
}

function normalizeNetwork(value) {
  const raw = clean(value).toLowerCase(); if (!raw) return null
  const spaced = raw.replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim(); const flat = spaced.replace(/\s+/g, '')
  if (spaced === 'all' || spaced === 'semua') return 'all'
  if (spaced === 'random' || spaced === 'acak') return 'random'
  if (NETWORK_ALIASES.has(spaced)) return NETWORK_ALIASES.get(spaced)
  if (NETWORK_ALIASES.has(flat)) return NETWORK_ALIASES.get(flat)
  if (NETWORKS[flat]) return flat
  return null
}

function parseArgs(rawArgs) {
  const raw = clean(rawArgs)
  const parsed = { mode: 'generate', networks: [], count: null, length: null, seed: null, pan: '' }
  if (!raw) return parsed
  const checkMatch = raw.match(/^(?:check|validate|cek|validasi)\b\s*([\s\S]*)$/i)
  if (checkMatch) { parsed.mode = 'check'; parsed.pan = clean(checkMatch[1]); return parsed }
  const tokens = raw.split(/[\s,]+/).filter(Boolean)
  for (const token of tokens) {
    const lower = token.toLowerCase(); const keyValue = lower.match(/^([a-z_]+)=(.+)$/)
    if (keyValue) {
      const [, key, value] = keyValue; const num = Number(value)
      if (['count', 'n', 'jumlah'].includes(key) && Number.isFinite(num)) { parsed.count = num; continue }
      if (['length', 'len', 'l', 'digit', 'digits', 'panjang'].includes(key) && Number.isFinite(num)) { parsed.length = num; continue }
      if (key === 'seed') { parsed.seed = Number.isFinite(num) ? num : null; continue }
      const network = normalizeNetwork(value)
      if (network) { parsed.networks.push(network); continue }
      return { error: `Opsi tidak dikenal: ${token}` }
    }
    if (/^\d+$/.test(token)) {
      const num = Number(token)
      if (parsed.count === null) parsed.count = num
      else if (parsed.length === null) parsed.length = num
      else return { error: `Angka berlebih: ${token}` }
      continue
    }
    const network = normalizeNetwork(token)
    if (network) { parsed.networks.push(network); continue }
    return { error: `Network tidak dikenal: ${token}` }
  }
  return parsed
}

function usageHtml(rich, prefix = '.') {
  const p = esc(prefix)
  const list = NETWORK_KEYS.map((key) => `${key} (${NETWORKS[key].lengths.join('/')})`).join(', ')
  return `
<h1>${pe(rich, 'title')} CREATE VCC</h1>
<hr>
<table bordered striped compact>
<tr><th>${pe(rich, 'card')} Format 1</th><td><code>${p}createvcc</code></td></tr>
<tr><th>${pe(rich, 'number')} Format 2</th><td><code>${p}createvcc visa</code></td></tr>
<tr><th>${pe(rich, 'batch')} Format 3</th><td><code>${p}createvcc mastercard 5</code></td></tr>
<tr><th>${pe(rich, 'len')} Format 4</th><td><code>${p}createvcc maestro 3 19</code></td></tr>
<tr><th>${pe(rich, 'seed')} Format 5</th><td><code>${p}createvcc visa 3 seed=1337</code></td></tr>
<tr><th>${pe(rich, 'luhn')} Format 6</th><td><code>${p}createvcc check 4111 1111 1111 1111</code></td></tr>
</table>
<details open>
<summary>${pe(rich, 'list')} NETWORK DIDUKUNG</summary>
<ul>
<li>${pe(rich, 'mntb6')} ${esc(list)}</li>
<li>${pe(rich, 'mntb7')} Angka pertama = <b>jumlah</b>, angka kedua = <b>panjang</b>.</li>
<li>${pe(rich, 'mntb8')} Bisa banyak network: <code>visa,mastercard 5</code>.</li>
</ul>
</details>
<footer>${pe(rich, 'warn')} Test data only. Jangan pakai untuk transaksi nyata.</footer>`.trim()
}

function singleCardHtml(rich, card) {
  return `
<h1>${pe(rich, 'title')} CREATE VCC</h1>
<hr>
<table bordered striped compact>
<tr><th>${pe(rich, 'card')} Network</th><td><b>${esc(card.networkName)}</b></td></tr>
<tr><th>${pe(rich, 'number')} Nomor</th><td><code>${esc(card.formatted)}</code></td></tr>
<tr><th>${pe(rich, 'cvv')} CVV</th><td><code>${esc(card.cvv)}</code></td></tr>
<tr><th>${pe(rich, 'exp')} Exp</th><td><code>${esc(card.expiryShort)}</code> <i>(${esc(card.expiryMonth)}/${esc(card.expiryYear)})</i></td></tr>
<tr><th>${pe(rich, 'len')} Panjang</th><td><b>${esc(card.length)} digit</b></td></tr>
<tr><th>${pe(rich, 'luhn')} Luhn</th><td><b>VALID</b></td></tr>
</table>
<footer>${pe(rich, 'glow')} CREATEVCC  MEYMELL</footer>`.trim()
}

function batchCardsHtml(rich, cards, info = {}) {
  const rows = cards.map((card, index) => `<tr><td>${index + 1}</td><td>${esc(card.networkName)}</td><td><code>${esc(card.formatted)}</code></td><td><code>${esc(card.cvv)}</code></td><td><code>${esc(card.expiryShort)}</code></td></tr>`).join('\n')
  const seedLine = info.seed != null ? `\n<tr><th>${pe(rich, 'seed')} Seed</th><td><code>${esc(info.seed)}</code></td></tr>` : ''
  return `
<h1>${pe(rich, 'title')} CREATE VCC</h1>
<hr>
<table bordered striped compact>
<tr><th>#</th><th>Network</th><th>Nomor</th><th>CVV</th><th>Exp</th></tr>
${rows}
</table>
<table bordered striped compact>
<tr><th>${pe(rich, 'len')} Total</th><td><b>${cards.length} kartu</b></td></tr>${seedLine}
</table>
<footer>${pe(rich, 'glow')} CREATEVCC  MEYMELL</footer>`.trim()
}

function checkHtml(rich, result, input) {
  const ok = result.valid
  const errorList = result.errors.length ? result.errors.map((code) => `<li><code>${esc(code)}</code></li>`).join('') : `<li>${pe(rich, 'ok')} Tidak ada error.</li>`
  return `
<h1>${ok ? pe(rich, 'ok') : pe(rich, 'fail')} VALIDASI VCC</h1>
<p>${ok ? 'Nomor lolos semua pemeriksaan struktural.' : 'Nomor gagal pada satu atau lebih pemeriksaan.'}</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(rich, 'number')} Input</th><td><code>${esc(input || '-')}</code></td></tr>
<tr><th>${pe(rich, 'card')} Network</th><td><b>${esc(result.network ? NETWORKS[result.network].name : 'Tidak dikenal')}</b></td></tr>
<tr><th>${pe(rich, 'len')} Panjang</th><td><b>${esc(result.length)} digit</b></td></tr>
<tr><th>${pe(rich, 'luhn')} Luhn</th><td><b>${result.luhn ? 'VALID' : 'GAGAL'}</b></td></tr>
<tr><th>${pe(rich, 'ok')} Status</th><td><b>${ok ? 'VALID' : 'TIDAK VALID'}</b></td></tr>
</table>
<details open><summary>${pe(rich, 'list')} ERROR</summary><ul>${errorList}</ul></details>
<footer>${pe(rich, 'warn')} Pemeriksaan struktural saja — bukan konfirmasi kartu nyata.</footer>`.trim()
}

function errorHtml(rich, prefix = '.', message = '') {
  return `
<h1>${pe(rich, 'fail')} CREATE VCC</h1>
<p>${pe(rich, 'warn')} Permintaan tidak bisa diproses.</p>
<hr>
<table bordered striped compact>
<tr><th>${pe(rich, 'note')} Alasan</th><td><b>${esc(message || 'Input tidak valid.')}</b></td></tr>
<tr><th>${pe(rich, 'keyboard')} Contoh</th><td><code>${esc(prefix)}createvcc visa 5</code></td></tr>
</table>
<footer>${pe(rich, 'thumbs2')} Cek lagi nama network, jumlah, dan panjangnya.</footer>`.trim()
}

function htmlToPlain(html) {
  return String(html).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:h1|p|li|tr|summary|details|footer|blockquote)>/gi, '\n').replace(/<\/t[dh]>/gi, '   ').replace(/<hr\s*\/?>/gi, '\n────────────\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

async function replyPlain(client, msg, text) {
  try { return await msg.replyText(text) } catch {
    try { return await client.sendText(msg.chat.id, text, { replyTo: msg.id }) } catch { return null }
  }
}
async function replyRich({ client, msg, rich, html, title, description }) {
  if (rich && typeof rich.reply === 'function') {
    try { return await rich.reply(html, { title, description }) }
    catch (error) { console.error('[CREATEVCC RICH FALLBACK]', errText(error)) }
  }
  return replyPlain(client, msg, htmlToPlain(html))
}

export async function run({ client, msg, rich, prefix, rawArgs }) {
  const parsed = parseArgs(rawArgs)
  if (parsed.error) return replyRich({ client, msg, rich, html: errorHtml(rich, prefix, parsed.error), title: 'CREATE VCC — Gagal', description: parsed.error })

  if (parsed.mode === 'check') {
    if (!parsed.pan) return replyRich({ client, msg, rich, html: usageHtml(rich, prefix), title: 'CREATE VCC', description: 'Masukkan nomor untuk divalidasi.' })
    const result = validatePan(parsed.pan)
    return replyRich({ client, msg, rich, html: checkHtml(rich, result, parsed.pan), title: result.valid ? 'VCC VALID' : 'VCC TIDAK VALID', description: result.errors.join(', ') || 'lolos semua pemeriksaan' })
  }

  try {
    let keys = parsed.networks.filter((key) => key !== 'all' && key !== 'random')
    if (parsed.networks.includes('all')) keys = [...NETWORK_KEYS]
    if (!keys.length) keys = ['random']

    if (parsed.length != null) {
      const length = Number(parsed.length)
      const filtered = keys.filter((key) => key === 'random' ? NETWORK_KEYS.some((k) => NETWORKS[k].lengths.includes(length)) : NETWORKS[key]?.lengths.includes(length))
      if (!filtered.length) throw new RangeError(`Tidak ada network yang menerbitkan ${parsed.length} digit.`)
      keys = filtered
    }

    let count = Number.isFinite(parsed.count) ? Math.floor(parsed.count) : 1
    if (count < 1) count = 1
    if (count > MAX_BATCH) count = MAX_BATCH

    const rng = parsed.seed != null ? makeRng(parsed.seed) : null
    const options = { rng }
    if (parsed.length != null) options.length = Number(parsed.length)

    const cards = []
    for (let i = 0; i < count; i += 1) cards.push(generateCard(pick(keys, rng), options))

    if (cards.length === 1) return await replyRich({ client, msg, rich, html: singleCardHtml(rich, cards[0]), title: 'CREATE VCC', description: `${cards[0].networkName} • ${cards[0].expiryShort}` })

    let last = null
    for (let i = 0; i < cards.length; i += CHUNK_SIZE) {
      const chunk = cards.slice(i, i + CHUNK_SIZE)
      last = await replyRich({ client, msg, rich, html: batchCardsHtml(rich, chunk, { seed: parsed.seed }), title: 'CREATE VCC', description: `${cards.length} kartu` })
    }
    return last
  } catch (error) {
    console.error('[CREATEVCC ERROR]', errText(error))
    return replyRich({ client, msg, rich, html: errorHtml(rich, prefix, errText(error)), title: 'CREATE VCC — Gagal', description: 'Belum bisa generate kartu.' })
  }
}

export default function register({ registry }) {
  registry.register(['createvcc', 'generatevcc'], run, {
    primary: 'createvcc', title: meta.title, description: meta.description, usage: meta.usage,
    category: meta.category, emoji: meta.emoji, aliases: meta.aliases
  })
}
