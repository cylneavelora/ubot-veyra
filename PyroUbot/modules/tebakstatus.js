// NewAquaFreeV2 → Meymell Telegram; tebakstatus. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Tebakstatus", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan tebakstatus; bukan prediksi sungguhan", usage: '{prefix}tebakstatus' }
export async function run(ctx) { return playFun(ctx,"tebakstatus"); }
