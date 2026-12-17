// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/cek/cekgabut.js
// WhatsApp libraries intentionally not bundled.
import { runCheck } from './_hosh_cek.js'
export const meta = { title: "cekgabut", category: "Hoshino \u2022 Hiburan", description: "Indeks hiburan deterministik berdasarkan akun dan teks; bukan fakta tentang orang.", usage: '{prefix}cekgabut [nama]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runCheck(ctx, "cekgabut") }
