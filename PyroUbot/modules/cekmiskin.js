// NewAquaFreeV2 → Meymell Telegram; cekmiskin. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Cekmiskin", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan cekmiskin; bukan prediksi sungguhan", usage: '{prefix}cekmiskin' }
export async function run(ctx) { return playFun(ctx,"cekmiskin"); }
