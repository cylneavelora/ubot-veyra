// NewAquaFreeV2 → Meymell Telegram; badut. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Badut", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan badut; bukan prediksi sungguhan", usage: '{prefix}badut' }
export async function run(ctx) { return playFun(ctx,"badut"); }
