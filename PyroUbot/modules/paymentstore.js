/**
 * Store • Payment & QRIS Dinamis (pola Celine Veyra v260)
 *
 * Commands:
 *   .setnopay              → status + panduan
 *   .setdana / .setgopay / .setovo / .setshopeepay / .setseabank / .setbank
 *   .deldana / .delgopay / … 
 *   .setqris (reply foto QR / paste payload 000201…)
 *   .delqris / .myqris / .qris [nominal]
 *   .setkeyword <kata>     → keyword trigger (contoh: celine 5k)
 *   .delkeyword
 *
 * Data per-owner disimpan di varsX (JSON + Mongo sync).
 */

import { getVars, setVars } from '../core/database/__init__.js'
import {
  validateQrisStatic,
  toDynamicQris,
  formatRp,
  parseAmountToken,
  generateQrPngBuffer,
  extractMerchantName,
  readQrFromImageBuffer
} from '../core/helpers/qris-emv.js'
import {
  createQrisPending
} from '../core/helpers/qris-pending.js'
import { stylePay, styleQris } from '../core/helpers/pay-style.js'

export const meta = {
  title: 'Payment Store',
  category: 'Store',
  description: 'QRIS dinamis + nomor payment (DANA/GoPay/OVO/dll) per akun.',
  usage: '{prefix}setnopay',
  emoji: 'pay',
  aliases: ['setnopay', 'paysetting']
}

const PAY_FIELDS = [
  { key: 'dana', label: 'DANA', cmd: 'setdana', del: 'deldana' },
  { key: 'gopay', label: 'GoPay', cmd: 'setgopay', del: 'delgopay' },
  { key: 'ovo', label: 'OVO', cmd: 'setovo', del: 'delovo' },
  { key: 'shopeepay', label: 'ShopeePay', cmd: 'setshopeepay', del: 'delshopeepay' },
  { key: 'seabank', label: 'SeaBank', cmd: 'setseabank', del: 'delseabank' },
  { key: 'bank', label: 'Bank Transfer', cmd: 'setbank', del: 'delbank' }
]

const EMPTY_PAY = {
  dana: '',
  gopay: '',
  ovo: '',
  shopeepay: '',
  seabank: '',
  bank: '',
  bankName: '',
  keyword: '',
  staticQris: '',
  merchantName: '',
  qrisSetAt: null
}

function ownerIdOf(ctx) {
  return Number(
    ctx?.ownerId ||
    ctx?.self?.id ||
    ctx?.accountKey ||
    ctx?.client?.accountKey ||
    ctx?.msg?.client?.accountKey ||
    0
  )
}

function prefixOf(ctx) {
  const p = ctx?.prefix || ctx?.config?.defaultPrefix || '.'
  return String(Array.isArray(p) ? p[0] : p)
}

async function loadPay(ownerId) {
  const raw = (await getVars(ownerId, 'payment', 'store')) || {}
  return { ...EMPTY_PAY, ...raw }
}

async function savePay(ownerId, data) {
  await setVars(ownerId, 'payment', { ...EMPTY_PAY, ...data }, 'store')
  return data
}

function statusRows(data) {
  const hasQris = !!(data.staticQris && String(data.staticQris).startsWith('000201'))
  const rows = [
    { label: 'QRIS', ok: hasQris, value: hasQris ? (data.merchantName || 'OK') : '' }
  ]
  for (const f of PAY_FIELDS) {
    const v = String(data[f.key] || '').trim()
    rows.push({ label: f.label, ok: !!v, value: v })
  }
  return rows
}

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function statusTableHtml(data, botName = 'Celine') {
  const rows = statusRows(data)
  const kw = String(data.keyword || '').trim()
  let body = rows
    .map(
      (r) =>
        `<tr><td>${esc(r.label)}</td><td>${r.ok ? '✓ SUDAH DISET' : '✗ BELUM DISET'}</td></tr>`
    )
    .join('')
  return `
<h2>💳 PENGATURAN PAYMENT</h2>
<blockquote>⭐ Keyword: <b>${esc(kw || '(belum set)')}</b> • Status: <b>${kw ? 'AKTIF' : 'NONAKTIF'}</b></blockquote>
<table>
<tr><th>Metode</th><th>Status</th></tr>
${body}
</table>
<blockquote>⚡ Panggil dengan nominal, misalnya <code>${esc(kw || 'keyword')} 5k</code>, <code>${esc(kw || 'keyword')} 5000</code>, atau <code>${esc(kw || 'keyword')} 5.000</code>. QRIS otomatis menyesuaikan tanpa mengubah QRIS asli.</blockquote>
`
}

function guideHtml(prefix, botName = 'Celine') {
  return `
<h3>📖 Panduan</h3>
<blockquote>
1. Reply foto QRIS lalu <code>${prefix}setqris</code> (atau tempel payload 000201…)<br/>
2. Set nomor payment: <code>${prefix}setdana 08xxx</code>, <code>${prefix}setgopay 08xxx</code>, dst.<br/>
3. Set keyword: <code>${prefix}setkeyword namamu</code><br/>
4. Hapus nomor: <code>${prefix}deldana</code>, <code>${prefix}delgopay</code>, dst.<br/>
5. Generate: ketik <code>keyword 5k</code> atau <code>${prefix}qris 5000</code>
</blockquote>
<p><b>Contoh set nomor:</b></p>
<pre>${prefix}setdana 08123456789
${prefix}setgopay 08123456789,nama
${prefix}setovo 08123456789
${prefix}setseabank 08123456789
${prefix}setbank 1234567890,BCA
${prefix}setkeyword celine</pre>
<p><b>Hapus:</b> <code>${prefix}deldana</code> • <code>${prefix}delgopay</code> • <code>${prefix}delqris</code> • <code>${prefix}delkeyword</code></p>
`
}

async function replyHtml(ctx, html, extra = {}) {
  const chatId = ctx.msg?.chat?.id
  if (!chatId) return
  if (ctx.rich && typeof ctx.rich.reply === 'function') {
    try {
      return await ctx.rich.reply(stylePay(html), extra)
    } catch (_) {}
  }
  // strip tags for plain fallback
  const plain = String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
  return ctx.client.sendText(chatId, plain.slice(0, 3900), { replyTo: ctx.msg.id })
}

function payTable(prefix, data = {}) {
  const rows = PAY_FIELDS.map((f) =>
    `<tr><td><b>${f.label}</b></td><td><code>${esc(prefix)}${f.cmd} ${f.key === 'bank' ? '1234567890,BCA' : '08123456789'}</code></td><td>${data[f.key] ? '✓' : '✗'}</td></tr>`
  ).join('')
  return `<table bordered striped><tr><th>Metode</th><th>Perintah</th><th>Status</th></tr>${rows}</table>`
}

function setButtons(ctx, prefix) {
  const btn = (f) => ctx.rich?.button
    ? ctx.rich.button(`Set ${f.label}`, { copyText: `${prefix}${f.cmd} `, style: 'primary', emoji: 'pay' })
    : { text: `Set ${f.label}`, copy_text: { text: `${prefix}${f.cmd} ` } }
  const rows = []
  for (let i = 0; i < PAY_FIELDS.length; i += 2) rows.push(PAY_FIELDS.slice(i, i + 2).map(btn))
  return { inline_keyboard: rows }
}

function replyQrisGuide(ctx, prefix, title) {
  return replyHtml(
    ctx,
    `<h2>${title}</h2>
<table bordered striped>
<tr><th>Langkah</th><th>Caranya</th></tr>
<tr><td><b>1</b></td><td>Kirim foto QRIS kamu ke chat ini</td></tr>
<tr><td><b>2</b></td><td><b>Reply</b> foto itu dengan <code>${esc(prefix)}setqris</code></td></tr>
<tr><td><b>3</b></td><td>QR dibaca otomatis dan langsung tersimpan</td></tr>
</table>
<p>Cara lain (kalau sudah punya string-nya):</p>
<pre>${esc(prefix)}setqris 00020101...</pre>
<blockquote>Pastikan foto QR jelas, tidak blur, dan tidak terpotong.</blockquote>`,
    { title: 'Panduan QRIS' }
  )
}

async function handleSetNopay(ctx) {
  const ownerId = ownerIdOf(ctx)
  const prefix = prefixOf(ctx)
  const botName = ctx.config?.botName || 'Celine'
  const data = await loadPay(ownerId)
  const html = statusTableHtml(data, botName) + guideHtml(prefix, botName)
  return replyHtml(ctx, html)
}

async function handleSetField(ctx, field, label) {
  const ownerId = ownerIdOf(ctx)
  const prefix = prefixOf(ctx)
  const botName = ctx.config?.botName || 'Celine'
  const arg = String(ctx.args || ctx.text || '').trim()
  if (!arg) {
    const data = await loadPay(ownerId)
    return replyHtml(
      ctx,
      `<h2>💳 Set ${esc(label)}</h2>
<table bordered striped>
<tr><th>Info</th><th>Value</th></tr>
<tr><td>Format</td><td><code>${esc(prefix)}set${field} nomor,nama</code></td></tr>
<tr><td>Contoh</td><td><code>${esc(prefix)}set${field} 08123456789,Budi</code></td></tr>
<tr><td>Tersimpan</td><td>${esc(data[field] || '(belum ada)')}</td></tr>
</table>
<blockquote>Nama boleh dikosongkan.</blockquote>`,
      { title: `Set ${label}` }
    )
  }
  const parts = arg.split(',').map((s) => s.trim()).filter(Boolean)
  const val = parts[1] ? `${parts[0]} a.n. ${parts[1]}` : parts[0]
  const data = await loadPay(ownerId)
  data[field] = val
  if (field === 'bank' && parts[1]) data.bankName = parts[1]
  await savePay(ownerId, data)
  const html =
    statusTableHtml(data, botName) +
    `<blockquote>✅ <b>${esc(label)}</b> disimpan: <code>${esc(val)}</code></blockquote>` +
    guideHtml(prefix, botName)
  return replyHtml(ctx, html)
}

async function handleDelField(ctx, field, label) {
  const ownerId = ownerIdOf(ctx)
  const botName = ctx.config?.botName || 'Celine'
  const data = await loadPay(ownerId)
  data[field] = ''
  if (field === 'bank') data.bankName = ''
  await savePay(ownerId, data)
  return replyHtml(
    ctx,
    statusTableHtml(data, botName) +
      `<blockquote>🗑️ <b>${esc(label)}</b> dihapus.</blockquote>`
  )
}

async function handleSetKeyword(ctx) {
  const ownerId = ownerIdOf(ctx)
  const prefix = prefixOf(ctx)
  const arg = String(ctx.args || '').trim().toLowerCase()
  if (!arg || /\s/.test(arg)) {
    return replyHtml(
      ctx,
      `<p>Format: <code>${prefix}setkeyword namamu</code> (satu kata, tanpa spasi)</p><p>Contoh: <code>${prefix}setkeyword celine</code> lalu ketik <code>celine 5k</code></p>`
    )
  }
  const data = await loadPay(ownerId)
  data.keyword = arg
  await savePay(ownerId, data)
  return replyHtml(
    ctx,
    `<h2>✅ Keyword aktif</h2><p>Keyword: <b>${esc(arg)}</b></p><p>Panggil: <code>${esc(arg)} 5k</code> / <code>${esc(arg)} 10000</code></p>`
  )
}

async function handleDelKeyword(ctx) {
  const ownerId = ownerIdOf(ctx)
  const data = await loadPay(ownerId)
  data.keyword = ''
  await savePay(ownerId, data)
  return replyHtml(ctx, '<p>🗑️ Keyword payment dihapus.</p>')
}

async function handleSetQris(ctx) {
  const ownerId = ownerIdOf(ctx)
  const prefix = prefixOf(ctx)
  const client = ctx.client
  const msg = ctx.msg
  let payload = String(ctx.args || '').trim().replace(/\s+/g, '')

  // 1) Langsung dari argumen string EMV
  if (!(payload.startsWith('000201') && payload.length > 40)) {
    // 2) Coba ambil dari reply foto / foto di pesan ini (auto-detect lokal sharp+jsQR)
    let reply = null
    try {
      if (typeof ctx.getReply === 'function') reply = await ctx.getReply()
    } catch (_) {}
    if (!reply) {
      try {
        if (typeof client.getReplyTo === 'function') {
          reply = await client.getReplyTo(msg).catch(() => null)
        }
      } catch (_) {}
    }
    if (!reply) {
      try {
        const rid = msg?.replyToMessageId || msg?.raw?.replyTo?.replyToMsgId
        if (rid && client.getMessages) {
          const list = await client.getMessages(msg.chat.id, [rid])
          reply = Array.isArray(list) ? list[0] : list
        }
      } catch (_) {}
    }

    const mediaSrc = (reply?.media) ? reply : (msg?.media ? msg : null)
    if (mediaSrc?.media) {
      try {
        await replyHtml(ctx, `<p>⏳ Membaca QRIS dari foto…</p>`).catch(() => {})
        let buf = null
        if (typeof client.downloadAsBuffer === 'function') {
          buf = await client.downloadAsBuffer(mediaSrc.media)
        } else if (typeof client.downloadMedia === 'function') {
          buf = await client.downloadMedia(mediaSrc, {})
        }
        buf = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || [])
        if (buf.length < 50) throw new Error('Gagal unduh media (buffer kosong).')
        payload = await readQrFromImageBuffer(buf)
        payload = String(payload || '').trim().replace(/\s+/g, '')
      } catch (err) {
        const tip = err?.message || String(err)
        return replyHtml(
          ctx,
          `<h2>📥 Set QRIS</h2>
<p>❌ Gagal baca QR dari foto: <code>${esc(tip)}</code></p>
<p>Alternatif: tempel string payload EMV:</p>
<code>${prefix}setqris 00020101...</code>
<blockquote>Tips: pastikan foto QR jelas, tidak blur, dan penuh di frame. Atau decode manual di app scanner lalu tempel payload.</blockquote>`
        )
      }
    }
  }

  if (!(payload && payload.startsWith('000201') && payload.length > 40)) {
    return replyQrisGuide(ctx, prefix, '📥 Set QRIS')
  }

  const v = validateQrisStatic(payload)
  if (!v.ok) return replyHtml(ctx, `<p>❌ ${esc(v.error)}</p>`)

  const data = await loadPay(ownerId)
  data.staticQris = v.payload
  data.merchantName = v.merchantName || extractMerchantName(v.payload)
  data.qrisSetAt = Date.now()
  await savePay(ownerId, data)

  return replyHtml(
    ctx,
    `<h2>✅ QRIS tersimpan</h2>
<table bordered striped>
<tr><th>Info</th><th>Value</th></tr>
<tr><td>Merchant</td><td><b>${esc(data.merchantName)}</b></td></tr>
<tr><td>Tampilkan QRIS</td><td><code>${prefix}qris</code></td></tr>
<tr><td>Dengan nominal</td><td><code>${prefix}qris 15000</code></td></tr>
</table>
<p><b>String QRIS:</b></p>
<pre>${esc(v.payload)}</pre>
<h3>💳 Mau tambah nomor payment juga?</h3>
${payTable(prefix, data)}
<blockquote>Tekan tombol di bawah untuk menyalin perintahnya, tempel di chat, lalu lanjutkan nomornya.</blockquote>`,
    { title: 'QRIS tersimpan', replyMarkup: setButtons(ctx, prefix) }
  )
}

async function handleDelQris(ctx) {
  const ownerId = ownerIdOf(ctx)
  const data = await loadPay(ownerId)
  data.staticQris = ''
  data.merchantName = ''
  data.qrisSetAt = null
  await savePay(ownerId, data)
  return replyHtml(ctx, '<p>🗑️ QRIS dihapus.</p>')
}

async function handleMyQris(ctx) {
  const ownerId = ownerIdOf(ctx)
  const data = await loadPay(ownerId)
  const has = !!(data.staticQris && data.staticQris.startsWith('000201'))
  return replyHtml(
    ctx,
    `<h2>QRIS Status</h2>
<table>
<tr><th>Info</th><th>Value</th></tr>
<tr><td>Status</td><td>${has ? '✓ AKTIF' : '✗ BELUM DISET'}</td></tr>
<tr><td>Merchant</td><td>${esc(data.merchantName || '—')}</td></tr>
<tr><td>Keyword</td><td>${esc(data.keyword || '—')}</td></tr>
</table>`
  )
}

function extractCopyNumber(raw) {
  const s = String(raw || '').trim()
  const m = s.match(/(\+?\d[\d\s-]{6,}\d)/)
  if (m) return m[1].replace(/[\s-]/g, '')
  const digits = s.replace(/[^0-9+]/g, '')
  return digits.length >= 8 ? digits : s
}

function cell(text, isHeader = false) {
  return {
    align: 'left',
    valign: 'middle',
    ...(isHeader ? { is_header: true } : {}),
    text: String(text ?? '')
  }
}


function buildBodyButtonsHtml(replyMarkup) {
  const rows = replyMarkup?.inline_keyboard
  if (!Array.isArray(rows) || !rows.length) return ''
  const parts = []
  for (const row of rows) {
    if (!Array.isArray(row) || !row.length) continue
    const cells = []
    for (const b of row) {
      if (!b || typeof b.text !== 'string') continue
      const text = String(b.text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
      const style = b.style && ['primary', 'success', 'danger'].includes(String(b.style))
        ? ` style="${b.style}"`
        : ''
      const icon = b.icon_custom_emoji_id
        ? ` icon_custom_emoji_id="${String(b.icon_custom_emoji_id)}"`
        : ''
      if (b.url) {
        const url = String(b.url).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
        cells.push(`<tg-button type="url" url="${url}"${style}${icon}>${text}</tg-button>`)
      } else if (b.copy_text?.text != null || b.copyText != null) {
        const ct = String(b.copy_text?.text ?? b.copyText ?? '').slice(0, 256)
          .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
        if (ct) cells.push(`<tg-button type="copy_text" text="${ct}"${style}${icon}>${text}</tg-button>`)
      } else if (b.callback_data != null) {
        const data = String(b.callback_data).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
        cells.push(`<tg-button type="callback_data" data="${data}"${style}${icon}>${text}</tg-button>`)
      }
    }
    if (cells.length) parts.push(`<tg-button-row>${cells.join('')}</tg-button-row>`)
  }
  return parts.join('')
}

function buildPaymentKeyboard(rich, data, confirmUrl) {
  const rows = []
  let row = []
  for (const f of PAY_FIELDS) {
    const v = String(data[f.key] || '').trim()
    if (!v) continue
    const num = extractCopyNumber(v)
    const btn = rich && typeof rich.button === 'function'
      ? rich.button(`Salin ${f.label}`, { copyText: num, style: 'primary', emoji: 'pay' })
      : { text: `Salin ${f.label}`, style: 'primary', copy_text: { text: num } }
    row.push(btn)
    if (row.length >= 2) {
      rows.push(row)
      row = []
    }
  }
  if (row.length) rows.push(row)
  if (confirmUrl) {
    const conf = rich && typeof rich.button === 'function'
      ? rich.button('Konfirmasi Pembayaran', { url: confirmUrl, style: 'success', emoji: 'check' })
      : { text: 'Konfirmasi Pembayaran', style: 'success', url: confirmUrl }
    rows.push([conf])
  }
  return rows.length ? { inline_keyboard: rows } : null
}

async function botApi(method, body) {
  const token = String(process.env.BOT_TOKEN || '').trim()
  if (!token) throw new Error('BOT_TOKEN kosong')
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000)
  })
  const data = await res.json().catch(() => ({}))
  if (!data.ok) throw new Error(data.description || `BOT_API_${res.status}`)
  return data.result
}

/** Upload QR → file_id di chat PRIVATE bot (bukan chat target),
 * supaya pesan sementara tidak muncul / tersisa di grup / saved messages.
 * Pola Celine: scratch ke from.id / owner, lalu delete.
 */
async function scratchPhotoFileId(preferredChatId, imgBuf) {
  const token = String(process.env.BOT_TOKEN || '').trim()
  if (!token) throw new Error('BOT_TOKEN kosong')

  const ownerId = String(process.env.OWNER_ID || '').trim()
  const candidates = []
  const add = (id) => {
    const s = String(id || '').trim()
    if (s && !candidates.includes(s)) candidates.push(s)
  }
  // Prioritas: private owner / preferred (jika private) — JANGAN target grup dulu
  add(ownerId)
  add(preferredChatId)
  // Fallback terakhir: preferred lagi (supaya tetap ada peluang dapat file_id)
  if (!candidates.length) add(preferredChatId)

  let lastErr = null
  for (const chatId of candidates) {
    try {
      const form = new FormData()
      form.append('chat_id', String(chatId))
      form.append('photo', new Blob([imgBuf], { type: 'image/png' }), 'qris.png')
      form.append('disable_notification', 'true')
      const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(30000)
      })
      const data = await res.json().catch(() => ({}))
      if (!data.ok) {
        lastErr = new Error(data.description || 'UPLOAD_FAIL')
        continue
      }
      const msg = data.result
      const photos = msg?.photo || []
      const fileId = photos[photos.length - 1]?.file_id || ''
      if (msg?.message_id) {
        // Hapus segera + retry singkat (Telegram kadang delay)
        const del = () => botApi('deleteMessage', { chat_id: chatId, message_id: msg.message_id }).catch(() => {})
        await del()
        setTimeout(() => { del() }, 400)
      }
      if (!fileId) {
        lastErr = new Error('NO_FILE_ID')
        continue
      }
      return fileId
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr || new Error('UPLOAD_FAIL')
}

/** Blocks Celine-style: photo + table + native blue checkbox. */
function buildQrisBlocks({ mode, nominalLabel, merchant, data, photoFileId, botName }) {
  const infoCells = [
    [cell('Info', true), cell('Value', true)],
    [cell('Mode'), cell(mode)],
    [cell('Nominal'), cell(nominalLabel)],
    [cell('Merchant'), cell(merchant || '—')]
  ]
  const methodCells = [[cell('Metode', true), cell('Nomor / Tujuan', true)]]
  for (const f of PAY_FIELDS) {
    const v = String(data[f.key] || '').trim()
    if (v) methodCells.push([cell(f.label), cell(v)])
  }

  const blocks = []
  // Judul di ATAS foto; nama merchant di BAWAH foto (footer = gaya teks redup)
  blocks.push({ type: 'heading', text: 'QRIS', size: 2 })
  if (photoFileId) {
    blocks.push({
      type: 'photo',
      photo: { type: 'photo', media: photoFileId }
    })
  }
  blocks.push(
    { type: 'footer', text: String(merchant || 'Merchant') },
    { type: 'table', is_bordered: true, is_striped: true, cells: infoCells }
  )
  if (methodCells.length > 1) {
    blocks.push(
      {
        type: 'blockquote',
        blocks: [{
          type: 'paragraph',
          text: 'Pembayaran bisa dikirim lewat salah satu tujuan berikut. Sentuh nomornya di tombol untuk menyalin.'
        }]
      },
      { type: 'table', is_bordered: true, is_striped: true, cells: methodCells }
    )
  }
  blocks.push(
    {
      type: 'blockquote',
      blocks: [{
        type: 'paragraph',
        text: 'Sebelum mengirim: cocokkan dulu nomor tujuannya, lalu simpan bukti transfernya — bukti itu yang dipakai saat konfirmasi.'
      }]
    },
    {
      type: 'list',
      items: [
        { blocks: [{ type: 'paragraph', text: 'Nomor tujuan sudah dicek ulang' }], has_checkbox: true, is_checked: true },
        { blocks: [{ type: 'paragraph', text: `Bayar tepat ${nominalLabel}` }], has_checkbox: true, is_checked: true },
        { blocks: [{ type: 'paragraph', text: 'Bukti transfer siap dikirim' }], has_checkbox: true, is_checked: true }
      ]
    }
  )
  return blocks
}

async function sendQrisCard(ctx, { payload, mode, nominal, merchant, data }) {
  const client = ctx.client
  const chatId = ctx.msg?.chat?.id
  const botName = ctx.config?.botName || process.env.USERBOT_NAME || 'Celine'
  const nominalLabel = nominal != null ? formatRp(nominal) : '—'
  const rich = ctx.rich
  const manager = ctx.manager

  let ownerUsername = ''
  let ownerTgId = ownerIdOf(ctx)
  try {
    const me = await client.getMe()
    ownerUsername = me?.username ? String(me.username) : ''
    ownerTgId = me?.id != null ? Number(me.id) : ownerTgId
  } catch (_) {}

  const confirmUrl = ownerUsername
    ? `https://t.me/${ownerUsername}`
    : ownerTgId
      ? `https://t.me/user?id=${ownerTgId}`
      : ''
  const replyMarkup = buildPaymentKeyboard(rich, data, confirmUrl)

  // 1) Generate QR PNG
  let imgBuf = null
  try {
    imgBuf = await generateQrPngBuffer(payload, Number(process.env.QRIS_SIZE) || Number(process.env.QR_SIZE) || 240)
  } catch (e) {
    console.warn('[QRIS] generateQr:', e?.message || e)
    return replyHtml(ctx, `<p>❌ Gagal generate gambar QRIS: ${esc(e?.message || e)}</p>`)
  }

  // 2) Jalur UTAMA = Inline via control bot (pola Celine Richmessage)
  //    .qris → createQrisPending(buffer) → messages.getInlineBotResults "qris:TOKEN"
  //    → control bot jawab article rich_message { photo block + tabel }
  //    → SATU pesan di chat ini, foto menyatu, TANPA kirim ke owner dulu.
  if (manager && typeof manager._sendInlineBotResult === 'function' && imgBuf) {
    try {
      const token = createQrisPending(imgBuf, {
        mode,
        nominal,
        merchant,
        data,
        replyMarkup,
        botName
      })
      await manager._sendInlineBotResult(client, ctx.msg, `qris:${token}`, {
        replyToMessageId: Number(ctx.msg?.id || 0) || 0
      })
      return true
    } catch (err) {
      console.warn('[QRIS] inline qris: gagal, fallback lokal:', err?.message || err)
    }
  }

  // 3) Fallback: rich.reply HTML (guest/inline ubrich) — tanpa media terpisah
  const methodsLines = PAY_FIELDS.map((f) => {
    const v = String(data[f.key] || '').trim()
    return v ? `<tr><td><b>${esc(f.label)}</b></td><td><code>${esc(v)}</code></td></tr>` : ''
  }).filter(Boolean).join('\n')

  const html = `
<h2><b>QRIS</b></h2>
<p><b>QRIS · ${esc(merchant || 'Merchant')}</b></p>
<table bordered striped>
<tr><th>Info</th><th>Value</th></tr>
<tr><td><b>Mode</b></td><td><b>${esc(mode)}</b></td></tr>
<tr><td><b>Nominal</b></td><td><b>${esc(nominalLabel)}</b></td></tr>
<tr><td><b>Merchant</b></td><td><b>${esc(merchant || '—')}</b></td></tr>
</table>
${methodsLines ? `<blockquote>Pembayaran bisa dikirim lewat salah satu tujuan berikut.</blockquote>
<table bordered striped>
<tr><th>Metode</th><th>Nomor / Tujuan</th></tr>
${methodsLines}
</table>` : ''}
<blockquote>⚠️ Sebelum mengirim: cocokkan nomor tujuan, simpan bukti transfer.</blockquote>
<ul>
<li><input type="checkbox" checked>Nomor tujuan sudah dicek ulang</li>
<li><input type="checkbox" checked>Bayar tepat ${esc(nominalLabel)}</li>
<li><input type="checkbox" checked>Bukti transfer siap dikirim</li>
</ul>
`.trim()

  if (rich && typeof rich.reply === 'function') {
    try {
      let finalHtml = styleQris(html)
      try {
        const ui = manager?.controlUI
        if (ui?.embedBodyButtons && replyMarkup) {
          const embedded = ui.embedBodyButtons(finalHtml, replyMarkup)
          if (embedded?.html) finalHtml = embedded.html
        }
      } catch (_) {}
      if (replyMarkup && !/<tg-button-row\b/i.test(finalHtml)) {
        finalHtml = `${finalHtml}${buildBodyButtonsHtml(replyMarkup)}`
      }

      // Upload QR ke bot → file_id supaya foto MENYATU di rich message
      let media
      try {
        if (imgBuf && typeof scratchPhotoFileId === 'function') {
          const fid = await scratchPhotoFileId(ownerTgId || chatId, imgBuf)
          if (fid) {
            media = [{ id: 'qris', media: { type: 'photo', media: fid } }]
            finalHtml = finalHtml.replace('</h2>', '</h2>\n<figure><img src="tg://photo?id=qris"/></figure>')
          }
        }
      } catch (upE) {
        console.warn('[QRIS] scratch photo:', upE?.message || upE)
      }

      const ok = await rich.reply(finalHtml, {
        title: `QRIS · ${merchant || 'Merchant'}`,
        description: `${mode} · ${nominalLabel}`,
        ...(replyMarkup ? { replyMarkup } : {}),
        ...(media ? { media } : {}),
        forceInline: true
      })
      if (ok !== false) return ok
    } catch (err) {
      console.warn('[QRIS] rich.reply fallback:', err?.message || err)
    }
  }

  // 4) Last resort: satu pesan foto + caption ringkas (BUKAN raw HTML)
  try {
    const core = await import('@mtcute/core')
    const InputMedia = core.InputMedia || core.default?.InputMedia
    if (InputMedia?.photo && imgBuf) {
      const cap =
        `QRIS · ${merchant || 'Merchant'}\n` +
        `Mode: ${mode}\n` +
        `Nominal: ${nominalLabel}\n` +
        `Merchant: ${merchant || '—'}`
      await client.sendMedia(
        chatId,
        InputMedia.photo(imgBuf, { fileName: 'qris.png', caption: cap }),
        { replyTo: ctx.msg?.id }
      )
      return true
    }
  } catch (e) {
    console.warn('[QRIS] sendMedia last:', e?.message || e)
  }

  return replyHtml(ctx, `<p>❌ Gagal kirim QRIS. Coba lagi.</p>`)
}


async function handleQris(ctx) {
  const ownerId = ownerIdOf(ctx)
  const prefix = prefixOf(ctx)
  const data = await loadPay(ownerId)
  if (!data.staticQris) {
    // .qris sambil reply foto → langsung dibaca dan disimpan
    if (ctx.msg?.replyToMessage?.id) return handleSetQris(ctx)
    return replyQrisGuide(ctx, prefix, '❌ QRIS belum diset')
  }

  const arg = String(ctx.args || '').trim()
  let payload = data.staticQris
  let mode = 'QRIS All Payment'
  let nominal = null

  if (arg) {
    const n = parseAmountToken(arg) || parseInt(arg.replace(/[^\d]/g, ''), 10)
    if (!Number.isFinite(n) || n < 1) {
      return replyHtml(ctx, `<p>❌ Nominal tidak valid. Contoh: <code>${prefix}qris 15000</code></p>`)
    }
    try {
      payload = toDynamicQris(data.staticQris, n)
    } catch (e) {
      return replyHtml(ctx, `<p>❌ ${esc(e.message)}</p>`)
    }
    mode = 'QRIS Dinamis'
    nominal = n
  }

  return sendQrisCard(ctx, {
    payload,
    mode,
    nominal,
    merchant: data.merchantName || 'Merchant',
    data
  })
}

/** Keyword trigger: "celine 5k" */
async function handleKeywordIncoming(ctx) {
  try {
    const text = String(ctx.msg?.text || ctx.text || '').trim()
    if (!text || text.startsWith('.') || text.startsWith('/') || text.startsWith('!')) return false

    const ownerId = ownerIdOf(ctx)
    if (!ownerId) return false
    const data = await loadPay(ownerId)
    const kw = String(data.keyword || '').trim().toLowerCase()
    if (!kw) return false

    // match: keyword <amount>
    const re = new RegExp(`^${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+(.+)$`, 'i')
    const m = text.match(re)
    if (!m) return false

    const amount = parseAmountToken(m[1])
    if (!amount) return false
    if (!data.staticQris) {
      await replyHtml(ctx, '<p>❌ Keyword aktif tapi QRIS belum di-set. Pakai setqris dulu.</p>')
      return true
    }

    let payload
    try {
      payload = toDynamicQris(data.staticQris, amount)
    } catch (e) {
      await replyHtml(ctx, `<p>❌ ${esc(e.message)}</p>`)
      return true
    }

    await sendQrisCard(ctx, {
      payload,
      mode: 'QRIS Dinamis',
      nominal: amount,
      merchant: data.merchantName || 'Merchant',
      data
    })
    return true
  } catch (e) {
    console.warn('[PAYMENT KEYWORD]', e?.message || e)
    return false
  }
}

function argFromCtx(ctx, cmd) {
  // ctx.args usually already stripped; also try from raw text
  if (ctx.rawArgs != null) return String(ctx.rawArgs).trim()
  if (ctx.args != null && String(ctx.args).length) return String(ctx.args).trim()
  const text = String(ctx.msg?.text || ctx.text || '').trim()
  const prefix = prefixOf(ctx)
  const re = new RegExp(`^(?:${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})?${cmd}\\s*`, 'i')
  return text.replace(re, '').trim()
}

export async function register(moduleContext) {
  const { registry, config } = moduleContext
  const botName = config?.botName || 'Celine'

  const wrap = (fn) => async (ctx) => {
    try {
      ctx.args = argFromCtx(ctx, ctx.command || '')
      ctx.config = ctx.config || config
      return await fn(ctx)
    } catch (e) {
      console.error('[PAYMENTSTORE]', e)
      try {
        await ctx.client.sendText(
          ctx.msg.chat.id,
          `❌ ${String(e?.message || e).slice(0, 200)}`,
          { replyTo: ctx.msg.id }
        )
      } catch (_) {}
    }
  }

  registry.register(['setnopay', 'paysetting', 'payment'], wrap(handleSetNopay), {
    primary: 'setnopay',
    description: 'Status & panduan nomor payment + QRIS',
    usage: '{prefix}setnopay',
    category: 'Store',
    emoji: 'pay'
  })

  for (const f of PAY_FIELDS) {
    registry.register([f.cmd], wrap((ctx) => handleSetField(ctx, f.key, f.label)), {
      primary: f.cmd,
      description: `Set nomor ${f.label}`,
      usage: `{prefix}${f.cmd} <nomor>[,nama]`,
      category: 'Store',
      emoji: 'pay'
    })
    registry.register([f.del], wrap((ctx) => handleDelField(ctx, f.key, f.label)), {
      primary: f.del,
      description: `Hapus nomor ${f.label}`,
      usage: `{prefix}${f.del}`,
      category: 'Store',
      emoji: 'pay'
    })
  }

  registry.register(['setkeyword'], wrap(handleSetKeyword), {
    primary: 'setkeyword',
    description: 'Set keyword trigger QRIS dinamis',
    usage: '{prefix}setkeyword <kata>',
    category: 'Store',
    emoji: 'pay'
  })
  registry.register(['delkeyword'], wrap(handleDelKeyword), {
    primary: 'delkeyword',
    description: 'Hapus keyword payment',
    usage: '{prefix}delkeyword',
    category: 'Store',
    emoji: 'pay'
  })

  registry.register(['setqris'], wrap(handleSetQris), {
    primary: 'setqris',
    description: 'Simpan QRIS statis (payload EMV)',
    usage: '{prefix}setqris 000201...',
    category: 'Store',
    emoji: 'pay'
  })
  registry.register(['delqris'], wrap(handleDelQris), {
    primary: 'delqris',
    description: 'Hapus QRIS',
    usage: '{prefix}delqris',
    category: 'Store',
    emoji: 'pay'
  })
  registry.register(['myqris'], wrap(handleMyQris), {
    primary: 'myqris',
    description: 'Status QRIS',
    usage: '{prefix}myqris',
    category: 'Store',
    emoji: 'pay'
  })
  registry.register(['qris'], wrap(handleQris), {
    primary: 'qris',
    description: 'Tampil QRIS (opsional nominal dinamis)',
    usage: '{prefix}qris [nominal]',
    category: 'Store',
    emoji: 'pay'
  })

  // Keyword listener
  if (typeof registry.onIncoming === 'function') {
    registry.onIncoming(async (ctx) => {
      ctx.config = ctx.config || config
      return handleKeywordIncoming(ctx)
    }, { module: 'paymentstore' })
  }
}

export async function run(ctx) {
  return handleSetNopay(ctx)
}
