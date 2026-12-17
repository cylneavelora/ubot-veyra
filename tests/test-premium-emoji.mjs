import assert from 'node:assert/strict'
import { createRichUI, premiumEmoji, emojifyUnicodeToPremium, setOwnerPremium, getOwnerPremium, premiumEmojiEnabled } from '../PyroUbot/core/helpers/rich-ui.js'

const ui = createRichUI({ token: 'x' })
const sample = `<h2>${premiumEmoji('check')} Sukses</h2><table><tr><th>${premiumEmoji('user')} User</th><td>✅ ok</td></tr></table>`

// 1) Owner Premium (atau belum diketahui) → emoji premium dipertahankan di fallback Bot API
for (const state of [null, true]) {
  setOwnerPremium(state)
  assert.equal(premiumEmojiEnabled(), true)
  assert.match(premiumEmoji('check'), /<tg-emoji emoji-id="\d+">/)
  const basic = ui.toBasicHtml(sample)
  assert.match(basic, /<tg-emoji emoji-id="\d+">/, 'fallback Bot API harus menjaga <tg-emoji>')
  assert.match(emojifyUnicodeToPremium('Halo ✅'), /<tg-emoji/)
  assert.equal(ui.strictPremium, true)
}

// 2) keepEmoji=false (jalur sesi userbot) → hanya emoji biasa, tanpa tag mentah
setOwnerPremium(true)
assert.doesNotMatch(ui.toBasicHtml(sample, { keepEmoji: false }), /tg-emoji/)

// 3) Owner BUKAN Premium → semua emoji jadi Unicode biasa, tidak ada tag, strict dimatikan
setOwnerPremium(false)
assert.equal(getOwnerPremium(), false)
assert.equal(premiumEmoji('check'), '✅')
assert.doesNotMatch(emojifyUnicodeToPremium('Halo ✅ <tg-emoji emoji-id="123456789">🔥</tg-emoji>'), /tg-emoji/)
assert.doesNotMatch(ui.toBasicHtml(`<b>${'<tg-emoji emoji-id="5461151367559141950">✨</tg-emoji>'}</b>`), /tg-emoji/)
assert.equal(ui.strictPremium, false)

console.log('premium-emoji tests: OK')
