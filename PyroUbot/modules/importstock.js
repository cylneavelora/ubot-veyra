// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/store/importstock.js
// WhatsApp libraries intentionally not bundled.
import { runStore } from './_hosh_store.js'
export const meta = { title: "importstock", category: "Hoshino \u2022 Toko virtual", description: "Katalog pesanan simulasi Telegram, stok persisten, tanpa transaksi pembayaran nyata.", usage: '{prefix}importstock [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runStore(ctx, "importstock") }
