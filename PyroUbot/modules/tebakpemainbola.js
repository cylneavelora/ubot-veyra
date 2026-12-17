// NewAquaFreeV2 → Meymell Telegram; tebakpemainbola. WA libraries are NOT imported.
import {playQuiz} from './_aqua_games.js'
export const meta = { title: "Tebakpemainbola", category: 'AQUA • Kuis', aliases: [], emoji: 'premium', description: "Mulai kuis tebakpemainbola, lalu jawab lewat .tebakpemainbola jawaban", usage: '{prefix}tebakpemainbola' }
export async function run(ctx) { return playQuiz(ctx,"tebakpemainbola"); }
