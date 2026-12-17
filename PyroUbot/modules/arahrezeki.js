// NewAquaFreeV2 → Meymell Telegram; arahrezeki. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Arahrezeki", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan arahrezeki; bukan prediksi sungguhan", usage: '{prefix}arahrezeki' }
export async function run(ctx) { return playFun(ctx,"arahrezeki"); }
