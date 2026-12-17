/**
 * Checklist biru native Telegram Rich Message
 * Pola dari UBOT-ROMBAKAN & Celine Veyra:
 *   <li><input type="checkbox" checked>teks</li>
 * Bukan emoji ✅ / ☑️.
 */
export function checklistHtml(items = [], { checked = true } = {}) {
  const lis = (items || [])
    .map((t) => {
      const text = String(t ?? '').trim()
      if (!text) return ''
      const box = checked
        ? '<input type="checkbox" checked>'
        : '<input type="checkbox">'
      return `<li>${box}${text}</li>`
    })
    .filter(Boolean)
    .join('')
  return lis ? `<ul>${lis}</ul>` : ''
}

export function checklistItems(items = [], { checked = true } = {}) {
  return (items || []).map((text) => ({
    blocks: [{ type: 'paragraph', text: String(text ?? '') }],
    has_checkbox: true,
    is_checked: Boolean(checked)
  }))
}
