// Garis tabel + emoji premium untuk tampilan payment / QRIS
import { premiumEmoji } from './rich-ui.js'

const ICONS = { '💳': 'pay', '⭐': 'star', '⚡': 'rocket', '📖': 'info', '✅': 'check', '✓': 'check', '❌': 'cancel', '✗': 'cancel', '🗑️': 'cancel', '📥': 'box', '⚠️': 'status', '⏳': 'time' }

export function stylePay(html = '') {
  let out = String(html).replace(/<table(\s[^>]*)?>/gi, '<table bordered striped>')
  for (const [char, name] of Object.entries(ICONS)) out = out.replaceAll(char, premiumEmoji(name))
  return out
}

export function styleQris(html = '') {
  const e = premiumEmoji
  return stylePay(html)
    .replace(/<h2>(<b>)?QRIS/, (_, b) => `<h2>${e('pay')} ${b || ''}QRIS`)
    .replace(/<tr><td>(<b>)?(Mode|Nominal|Merchant)\b/g, (_, b, label) => `<tr><td>${e({ Mode: 'rocket', Nominal: 'star', Merchant: 'shop' }[label])} ${b || ''}${label}`)
    .replace(/<tr><td>(<b>)?(DANA|GoPay|OVO|ShopeePay|SeaBank|Bank Transfer)\b/g, (_, b, label) => `<tr><td>${e('pay')} ${b || ''}${label}`)
    .replace(/<blockquote>(?=Pembayaran)/g, `<blockquote>${e('info')} `)
    .replace(/<blockquote>(?=Sebelum)/g, `<blockquote>${e('sparkle')} `)
    .replace(/(<input type="checkbox" checked>)/g, `$1${e('check')} `)
}
