// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/fun/bagaimana.js
// WhatsApp libraries intentionally not bundled.
import { runFun } from './_hosh_fun.js'
export const meta = { title: "bagaimana", category: "Hoshino \u2022 Fun", description: "Interaksi hiburan, prediksi fiksi atau draf pesan yang tidak otomatis dikirim.", usage: '{prefix}bagaimana [pertanyaan]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runFun(ctx, "bagaimana") }
