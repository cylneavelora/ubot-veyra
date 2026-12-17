// NewAquaFreeV2 → Meymell Telegram; cerdascermat. WA libraries are NOT imported.
import {playQuiz} from './_aqua_games.js'
export const meta = { title: "Cerdascermat", category: 'AQUA • Kuis', aliases: [], emoji: 'premium', description: "Mulai kuis cerdascermat, lalu jawab lewat .cerdascermat jawaban", usage: '{prefix}cerdascermat' }
export async function run(ctx) { return playQuiz(ctx,"cerdascermat"); }
