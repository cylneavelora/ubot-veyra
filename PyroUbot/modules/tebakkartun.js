// NewAquaFreeV2 → Meymell Telegram; tebakkartun. WA libraries are NOT imported.
import {playQuiz} from './_aqua_games.js'
export const meta = { title: "Tebakkartun", category: 'AQUA • Kuis', aliases: [], emoji: 'premium', description: "Mulai kuis tebakkartun, lalu jawab lewat .tebakkartun jawaban", usage: '{prefix}tebakkartun' }
export async function run(ctx) { return playQuiz(ctx,"tebakkartun"); }
