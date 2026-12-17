// NewAquaFreeV2 → Meymell Telegram; tebakumur. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Tebakumur", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan tebakumur; bukan prediksi sungguhan", usage: '{prefix}tebakumur' }
export async function run(ctx) { return playFun(ctx,"tebakumur"); }
