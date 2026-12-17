// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/cek/cekotaku.js
// WhatsApp libraries intentionally not bundled.
import { runCheck } from './_hosh_cek.js'
export const meta = { title: "cekotaku", category: "Hoshino \u2022 Hiburan", description: "Indeks hiburan deterministik berdasarkan akun dan teks; bukan fakta tentang orang.", usage: '{prefix}cekotaku [nama]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runCheck(ctx, "cekotaku") }
