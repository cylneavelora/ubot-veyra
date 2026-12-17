/**
 * .netflixprem — Generate token Netflix (API publik token-netflix)
 * Kategori: Create App Premium
 */
import { usageGuideHtml } from '../core/helpers/presentation.js'

export const meta = {
  title: 'Netflix Premium',
  description: 'Generate token Netflix premium (link browser/mobile/TV).',
  usage: '{prefix}netflixprem [1-5]',
  category: 'Create App Premium',
  emoji: 'premium',
  aliases: ['nfprem', 'netflixpremium', 'nfgen']
}

const ENDPOINT = () =>
  String(process.env.NETFLIX_TOKEN_API || 'https://token-netflix.vercel.app/api/generate').trim()

function esc(v = '') {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function buildLinks(token) {
  return {
    browser: `https://www.netflix.com/login?nftoken=${token}`,
    mobile: `https://netflix.com/unsupported?nftoken=${token}`,
    tv: `https://www.netflix.com/tv?nftoken=${token}`,
    pc: `https://www.netflix.com/browse?nftoken=${token}`
  }
}

function guide(prefix) {
  return usageGuideHtml({
    prefix,
    command: 'netflixprem',
    title: 'Netflix Premium',
    description: 'Generate token Netflix dari API publik. Hasil berisi token + link login device.',
    usage: `${prefix}netflixprem [jumlah 1-5]`,
    example: `${prefix}netflixprem 1`,
    tip: 'Maksimal 5 token per request. Stok bergantung API pihak ketiga — bisa habis sewaktu-waktu.',
    brand: process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra'
  })
}

async function generateNetflix(count) {
  const res = await fetch(ENDPOINT(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ count, stream: false }),
    signal: AbortSignal.timeout(45000)
  })
  if (!res.ok) throw new Error(`API status ${res.status}`)
  return res.json()
}

export async function execute(ctx) {
  const client = ctx.client
  const msg = ctx.msg
  const prefix = ctx.prefix || process.env.DEFAULT_PREFIX || '.'
  const raw = String(ctx.rawArgs || '').trim()
  const count = Math.min(5, Math.max(1, parseInt(raw.split(/\s+/)[0], 10) || 1))

  if (!raw && !ctx.args?.length) {
    // show guide when no args? still allow default 1 — show guide only if user types help-like
  }

  if (raw.toLowerCase() === 'help' || raw === '?') {
    const html = guide(prefix)
    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      return client.sendText(msg.chat.id, `Contoh: ${prefix}netflixprem 1 (maks 5)`, { replyTo: msg.id })
    }
  }

  const wait = await client.sendText(msg.chat.id, `⏳ Generating ${count} Netflix token…`, {
    replyTo: msg.id
  })

  try {
    const result = await generateNetflix(count)
    const tokens = Array.isArray(result?.data) ? result.data : []
    const ok = tokens.filter((t) => t && t.success && t.token)

    if (!ok.length) {
      const body = `❌ Stok habis / API error\n${JSON.stringify(result).slice(0, 400)}`
      try {
        if (wait?.id) await client.editMessage(msg.chat.id, wait.id, body)
        else await client.sendText(msg.chat.id, body, { replyTo: msg.id })
      } catch {
        await client.sendText(msg.chat.id, body, { replyTo: msg.id })
      }
      return
    }

    let html = `<h2>🎬 Netflix Premium Token</h2>
<p>Berhasil: <b>${ok.length}</b> / ${count}</p>
<table bordered striped>
<tr><th>Field</th><th>Detail</th></tr>`

    ok.forEach((item, idx) => {
      const links = buildLinks(item.token)
      const pr = item.profile || {}
      html += `
<tr><th>#${idx + 1} Token</th><td><pre>${esc(item.token)}</pre></td></tr>
<tr><th>Plan</th><td><code>${esc(pr.plan || 'Premium')}</code></td></tr>
<tr><th>Country</th><td><code>${esc(pr.country || pr.countryName || 'ID')}</code></td></tr>
<tr><th>Status</th><td><code>${esc(pr.status || 'Active')}</code></td></tr>
<tr><th>Browser</th><td><a href="${esc(links.browser)}">Buka Link</a></td></tr>
<tr><th>Mobile</th><td><a href="${esc(links.mobile)}">Buka Link</a></td></tr>
<tr><th>TV</th><td><a href="${esc(links.tv)}">Buka Link</a></td></tr>`
    })

    html += `</table>
<blockquote>⚠️ Token pihak ketiga — gunakan bijak, tidak ada jaminan stok permanen.</blockquote>
<footer>${esc(process.env.WATERMARK_TEXT || 'Userbot by @celineveyra')}</footer>`

    try {
      if (wait?.id) await client.deleteMessages(msg.chat.id, [wait.id]).catch(() => {})
    } catch {}

    try {
      if (typeof ctx.rich?.reply === 'function') return await ctx.rich.reply(html)
      return await client.sendText(msg.chat.id, html, { replyTo: msg.id, parseMode: 'html' })
    } catch {
      // plain fallback
      let plain = `Netflix Token (${ok.length})\n\n`
      ok.forEach((item, i) => {
        const links = buildLinks(item.token)
        plain += `#${i + 1}\n${item.token}\nBrowser: ${links.browser}\n\n`
      })
      return client.sendText(msg.chat.id, plain.slice(0, 3500), { replyTo: msg.id })
    }
  } catch (e) {
    const err = String(e?.message || e).slice(0, 200)
    try {
      if (wait?.id) await client.editMessage(msg.chat.id, wait.id, `❌ Gagal: ${err}`)
      else await client.sendText(msg.chat.id, `❌ Gagal: ${err}`, { replyTo: msg.id })
    } catch {
      await client.sendText(msg.chat.id, `❌ Gagal: ${err}`, { replyTo: msg.id })
    }
  }
}

export default function register({ registry }) {
  if (registry.get('netflixprem')) return
  registry.register(['netflixprem', 'nfprem', 'netflixpremium', 'nfgen'], execute, {
    primary: 'netflixprem',
    title: meta.title,
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji,
    aliases: meta.aliases
  })
}
