// NewAquaFreeV2 → Meymell Telegram; tebakprofesi. WA libraries are NOT imported.
import {playQuiz} from './_aqua_games.js'
export const meta = { title: "Tebakprofesi", category: 'AQUA • Kuis', aliases: [], emoji: 'premium', description: "Mulai kuis tebakprofesi, lalu jawab lewat .tebakprofesi jawaban", usage: '{prefix}tebakprofesi' }
export async function run(ctx) { return playQuiz(ctx,"tebakprofesi"); }
