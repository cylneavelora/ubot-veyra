// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/game/tebakemoji.js
// WhatsApp libraries intentionally not bundled.
import { runQuiz } from './_hosh_quiz.js'
export const meta = { title: "tebakemoji", category: "Hoshino \u2022 Kuis asli Hoshino", description: "Kuis dengan soal dataset Hoshino, jawaban, petunjuk dan sesi yang dibatasi waktu.", usage: '{prefix}tebakemoji [jawaban|hint|stop]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runQuiz(ctx, "tebakemoji") }
