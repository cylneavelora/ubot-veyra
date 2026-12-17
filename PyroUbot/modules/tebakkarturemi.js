// NewAquaFreeV2 → Meymell Telegram; tebakkarturemi. WA libraries are NOT imported.
import {playQuiz} from './_aqua_games.js'
export const meta = { title: "Tebakkarturemi", category: 'AQUA • Kuis', aliases: ["kartu"], emoji: 'premium', description: "Mulai kuis tebakkarturemi, lalu jawab lewat .tebakkarturemi jawaban", usage: '{prefix}tebakkarturemi' }
export async function run(ctx) { return playQuiz(ctx,"tebakkarturemi"); }
