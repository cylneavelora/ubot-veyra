/**
 * Teks pending singkat: balas "Memproses…", hapus HANYA pesan pending
 * saat hasil siap. Command user TIDAK dihapus.
 */
export async function sendPending(msg, client, text = 'Memproses…') {
  try {
    const sent = await msg.replyText(String(text || 'Memproses…'))
    return {
      id: Number(sent?.id || sent?.messageId || 0),
      chatId: Number(msg?.chat?.id || 0),
      raw: sent
    }
  } catch (e) {
    console.warn('[PENDING]', e?.message || e)
    return null
  }
}

export async function clearPending(client, pending) {
  if (!pending?.id || !pending?.chatId || !client) return false
  const id = Number(pending.id)
  const chatId = Number(pending.chatId)
  try {
    if (typeof client.deleteMessagesById === 'function') {
      await client.deleteMessagesById(chatId, [id], { revoke: true })
      return true
    }
  } catch {}
  try {
    if (typeof client.deleteMessages === 'function') {
      await client.deleteMessages(chatId, [id], { revoke: true })
      return true
    }
  } catch {}
  try {
    if (pending.raw && typeof pending.raw.delete === 'function') {
      await pending.raw.delete({ revoke: true })
      return true
    }
  } catch {}
  return false
}

/**
 * Jalankan kerja async dengan teks pending otomatis.
 * work(pending) boleh mengembalikan hasil fitur.
 */
export async function withPending(msg, client, text, work) {
  const pending = await sendPending(msg, client, text)
  try {
    return await work(pending)
  } finally {
    await clearPending(client, pending)
  }
}
