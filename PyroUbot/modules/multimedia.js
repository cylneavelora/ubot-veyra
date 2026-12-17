// NewAquaFreeV2 → Meymell Telegram; multimedia. WA libraries are NOT imported.
import {playQuiz} from './_aqua_games.js'
export const meta = { title: "Multimedia", category: 'AQUA • Kuis', aliases: [], emoji: 'premium', description: "Mulai kuis multimedia, lalu jawab lewat .multimedia jawaban", usage: '{prefix}multimedia' }
export async function run(ctx) { return playQuiz(ctx,"multimedia"); }
