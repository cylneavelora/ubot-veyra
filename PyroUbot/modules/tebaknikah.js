// NewAquaFreeV2 → Meymell Telegram; tebaknikah. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Tebaknikah", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan tebaknikah; bukan prediksi sungguhan", usage: '{prefix}tebaknikah' }
export async function run(ctx) { return playFun(ctx,"tebaknikah"); }
