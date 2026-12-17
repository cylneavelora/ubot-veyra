// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/cek/cekbucin.js
// WhatsApp libraries intentionally not bundled.
import { runCheck } from './_hosh_cek.js'
export const meta = { title: "cekbucin", category: "Hoshino \u2022 Hiburan", description: "Indeks hiburan deterministik berdasarkan akun dan teks; bukan fakta tentang orang.", usage: '{prefix}cekbucin [nama]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runCheck(ctx, "cekbucin") }
