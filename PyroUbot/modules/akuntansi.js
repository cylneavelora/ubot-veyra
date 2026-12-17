// NewAquaFreeV2 → Meymell Telegram; akuntansi. WA libraries are NOT imported.
import {playQuiz} from './_aqua_games.js'
export const meta = { title: "Akuntansi", category: 'AQUA • Kuis', aliases: [], emoji: 'premium', description: "Mulai kuis akuntansi, lalu jawab lewat .akuntansi jawaban", usage: '{prefix}akuntansi' }
export async function run(ctx) { return playQuiz(ctx,"akuntansi"); }
