// NewAquaFreeV2 → Meymell Telegram; tebakff. WA libraries are NOT imported.
import {playQuiz} from './_aqua_games.js'
export const meta = { title: "Tebakff", category: 'AQUA • Kuis', aliases: [], emoji: 'premium', description: "Mulai kuis tebakff, lalu jawab lewat .tebakff jawaban", usage: '{prefix}tebakff' }
export async function run(ctx) { return playQuiz(ctx,"tebakff"); }
