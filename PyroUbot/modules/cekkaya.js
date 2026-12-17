// NewAquaFreeV2 → Meymell Telegram; cekkaya. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Cekkaya", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan cekkaya; bukan prediksi sungguhan", usage: '{prefix}cekkaya' }
export async function run(ctx) { return playFun(ctx,"cekkaya"); }
