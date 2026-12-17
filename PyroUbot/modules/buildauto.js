/**
 * BUILD AUTO — kartu Rich otomatis dengan AI (pola UBOT-ROMBAKAN .buildauto)
 *
 *   .buildauto promosi akun game 10rb, hubungi @username
 *   (reply pesan) .buildauto           → AI mengolah isi pesan yang di-reply
 *   (reply foto/video) .buildauto ...  → media ikut menyatu di kartu Rich
 *
 * Alur: prompt → AI (JSON block) → renderer tunggal (rich-build-kit) → Rich Message.
 * Hasil selalu rapi: judul + kombinasi emoji premium, tabel harga bergaya artikel, checklist biru native
 * (campur ✔ / kosong), kutipan resmi Telegram (biasa & lipat), bagian lipat "Tampilkan semua / Baca selengkapnya",
 * footer nama model, dan tombol berwarna dari link / @username / YouTube / website / nomor HP (maks 6, 2 per baris).
 *
 * API key: memakai yang sudah ada di .env (GROQ_API_KEY / OPENAI_API_KEY / GEMINI_API_KEY ...).
 * Markup manual tanpa AI → gunakan .buildrich
 */
import { config } from '../config.js'
import {
  aiGenerate, aiCooldownLeft
} from '../core/helpers/ai-client.js'
import {
  aiSystemPrompt, normalizeAiBlocks, finishAiBlocks, localAutoBlocks,
  isFormatMode, localFormatBlocks, coverageRatio,
  blocksToRichHtml, toReplyMarkup, richToPlain
} from '../core/helpers/rich-build-kit.js'
import { prepareReplyMedia } from '../core/helpers/rich-media.js'

export const meta = {
  title: 'BUILD AUTO • AI RICH',
  description: 'AI menyusun kartu Rich rapi: judul beremoji premium, tabel harga, checklist biru, kutipan, bagian lipat, tombol otomatis, media reply.',
  usage: '{prefix}buildauto <permintaan> | reply pesan/foto/video + {prefix}buildauto',
  category: 'Rich Tools',
  emoji: 'bluecheck',
  aliases: ['autobuild']
}

const MAX_PROMPT = 3000

function guideBlocks(prefix) {
  const p = prefix || '.'
  return [
    { type: 'heading', text: `✨ Cara Pakai ${p}buildauto` },
    { type: 'paragraph', text: 'Tulis ide singkat atau reply teks jadi — kartu Rich disusun otomatis: judul beremoji premium, tabel harga, checklist biru, kutipan, bagian lipat, dan tombol.' },
    { type: 'pre', text: `${p}buildauto <permintaan>` },
    { type: 'quote', text: `🎉 Contoh: \`${p}buildauto promosi akun game 10rb, hubungi @username\`` },
    { type: 'divider' },
    { type: 'heading', text: '📌 Dua mode' },
    {
      type: 'list', style: 'check',
      items: [
        { text: `**Rapikan:** reply pesan lalu \`${p}buildauto\` → isi asli dipertahankan, hanya distruktur`, checked: true },
        { text: `**Buat:** tulis ide singkat → AI menyusun kartu lengkap`, checked: true },
        { text: 'Reply foto/video → media ikut menyatu di kartu', checked: true },
        { text: `Mau tulis markup sendiri tanpa AI? Pakai \`${p}buildrich\``, checked: false }
      ]
    },
    { type: 'heading', text: '🧩 Yang otomatis' },
    {
      type: 'table', striped: true,
      rows: [
        ['Dari teks', 'Jadi'],
        ['🏷 `Role sales Rp 12.000` (≥2 baris)', 'Tabel harga'],
        ['🔗 link t.me / YouTube / website', 'Tombol berwarna'],
        ['👤 `@username`', 'Tombol Hubungi'],
        ['📞 `08xx` / `+62 8xx`', 'Tombol WhatsApp + Salin']
      ]
    },
    {
      type: 'details', title: '➕ Tampilkan semua tips',
      blocks: [{
        type: 'list', style: 'check',
        items: [
          { text: 'Poin yang bertanda ✅ jadi checklist tercentang, ❌ / ☐ jadi kotak kosong', checked: true },
          { text: 'Baris diawali `Catatan:` / `Syarat:` / `> teks` jadi kutipan Telegram', checked: true },
          { text: 'Daftar panjang & paragraf panjang otomatis dilipat (Tampilkan semua / Baca selengkapnya)', checked: true },
          { text: 'Maks tombol: 6 (atur `BUILDAUTO_MAX_BUTTONS` di .env)', checked: true }
        ]
      }]
    },
    { type: 'footer', text: `⭐ ${config.botName} Userbot` }
  ]
}

async function replyGuide(rich, prefix) {
  const { html } = blocksToRichHtml(guideBlocks(prefix))
  return rich.reply(html, { title: 'Cara Pakai .buildauto', description: 'AI menyusun kartu Rich otomatis.' })
}

export async function run(ctx) {
  const { client, msg, self, manager, rawArgs, prefix, rich } = ctx

  let prompt = String(rawArgs || '').trim()
  let replied = null
  try { replied = await client.getReplyTo(msg).catch(() => null) } catch { replied = null }
  const repliedText = String(replied?.text || replied?.caption || '').trim()
  const hasReplyMedia = Boolean(replied?.media)

  if (repliedText) {
    prompt = prompt
      ? `${prompt}\n\n--- Pesan referensi ---\n${repliedText}`
      : repliedText
  }
  prompt = prompt.slice(0, MAX_PROMPT)

  if (!prompt) {
    if (hasReplyMedia) {
      return msg.replyText(`ℹ️ Tambahkan permintaan teks, contoh: ${prefix || '.'}buildauto promosi produk ini`)
    }
    return replyGuide(rich, prefix)
  }

  const wait = aiCooldownLeft(self?.id)
  if (wait) return msg.replyText(`⏳ Tunggu ${wait} detik sebelum memakai ${prefix || '.'}buildauto lagi.`)

  // Indikator proses: edit pesan perintah sementara (dikembalikan setelah selesai)
  const originalText = String(msg.text || '')
  await msg.edit({ text: '⏳ Menyusun kartu Rich ...' }).catch(() => {})
  const restore = () => (originalText ? msg.edit({ text: originalText }).catch(() => {}) : null)

  try {
    // Media (opsional) disiapkan paralel dengan AI
    const mediaPromise = hasReplyMedia
      ? prepareReplyMedia({ client, manager, self, replied }).catch((error) => ({ error }))
      : Promise.resolve(null)

    // Mode RAPIKAN (teks jadi / reply tanpa instruksi) = isi asli dipertahankan, hanya distruktur ulang.
    // Mode BUAT (ide singkat) = AI menyusun kartu. AI gagal / melenceng → fallback lokal, tanpa error ke user.
    const formatMode = isFormatMode({ instruction: String(rawArgs || ''), repliedText })
    let blocks = null
    let modelLabel = 'Mode Lokal'
    try {
      const ai = await aiGenerate({
        system: aiSystemPrompt(formatMode ? 'format' : 'compose'),
        prompt,
        temperature: formatMode ? 0.1 : 0.5,
        maxTokens: formatMode ? 3500 : 1800
      })
      blocks = normalizeAiBlocks(ai.text)
      modelLabel = ai.label || ai.model
      if (formatMode && coverageRatio(prompt, blocks) < 0.8) {
        console.warn('[BUILDAUTO] AI mengubah isi terlalu banyak → pakai format lokal (isi asli)')
        blocks = null
        modelLabel = 'Mode Lokal'
      }
    } catch (error) {
      console.warn('[BUILDAUTO] AI tidak tersedia, pakai mode lokal:', error?.message || error)
    }
    if (!blocks) {
      try {
        blocks = formatMode ? localFormatBlocks(prompt) : localAutoBlocks(prompt)
      } catch (error) {
        await restore()
        return msg.replyText(`⚠️ Gagal menyusun kartu: ${String(error?.message || error).slice(0, 120)}`)
      }
    }
    // Tombol selalu dibuat dari link / @username / nomor HP di teks (mode Rapikan: hanya dari teks asli, bukan buatan AI)
    blocks = finishAiBlocks(blocks, {
      model: modelLabel,
      hint: prompt,
      buttons: true,
      aiButtons: !formatMode,
      ownerUrl: !formatMode && self?.username ? `https://t.me/${self.username}` : null
    })
    const ai = { model: modelLabel }

    const media = await mediaPromise
    const mediaOk = media && !media.error ? media : null
    // Percobaan 1: kartu penuh. Bila Telegram menolak (mis. list di dalam bagian lipat), percobaan 2 memakai bentuk yang lebih sederhana.
    let html = ''
    let sent = false
    for (const flatDetails of [false, true]) {
      const built = blocksToRichHtml(blocks, { mediaHtml: mediaOk?.html || '', flatDetails })
      html = built.html
      if (flatDetails && !/<details>/.test(html)) break
      const replyMarkup = toReplyMarkup(built.buttonRows)
      try {
        sent = await rich.reply(html, {
          title: 'Build Auto',
          description: `AI • ${ai.model}`,
          ...(replyMarkup ? { replyMarkup } : {}),
          ...(mediaOk ? { media: mediaOk.media } : {})
        })
      } catch (error) {
        console.warn(`[BUILDAUTO] rich.reply gagal${flatDetails ? ' (bentuk sederhana)' : ''}:`, error?.message || error)
        sent = false
      }
      if (sent !== false) break
    }
    await restore()
    if (sent === false) return msg.replyText(richToPlain(html).slice(0, 3900))
    if (media?.error) {
      return msg.replyText(`ℹ️ Kartu terkirim, tetapi media tidak bisa ikut: ${String(media.error.message || media.error).slice(0, 140)}`)
    }
    return true
  } catch (error) {
    console.error('[BUILDAUTO]', error?.stack || error)
    await restore()
    return msg.replyText(`⚠️ BuildAuto gagal: ${String(error?.message || error).slice(0, 160)}`)
  }
}

export default function register({ registry }) {
  registry.register(['buildauto', 'autobuild'], run, meta)
}
