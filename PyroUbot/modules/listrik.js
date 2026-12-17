// NewAquaFreeV2 → Meymell Telegram; listrik. WA libraries are NOT imported.
import {playQuiz} from './_aqua_games.js'
export const meta = { title: "Listrik", category: 'AQUA • Kuis', aliases: [], emoji: 'premium', description: "Mulai kuis listrik, lalu jawab lewat .listrik jawaban", usage: '{prefix}listrik' }
export async function run(ctx) { return playQuiz(ctx,"listrik"); }
